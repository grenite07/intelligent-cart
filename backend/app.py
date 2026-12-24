"""
Intelligent Cart — FastAPI backend service.
Serves catalog, reviews, Supabase Auth Bearer token verification,
human-in-the-loop cart mutations (idempotent), static product images under /resources,
and the grounded AI shopping agent.
"""

import json
import os
import sqlite3
from typing import Any, Literal, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from reviews_api import get_product_reviews, get_ratings_for_products
from setup_db import ensure_schema
from intelligent_cart import get_product_by_id_db, run_shopping_agent

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

DB_PATH = os.getenv("STORE_DB_PATH") or os.path.join(BASE_DIR, "store.db")
RESOURCES_DIR = os.path.join(BASE_DIR, "resources")

# Ensure schema is initialized idempotently without wiping existing rows
ensure_schema(DB_PATH)

app = FastAPI(
    title="Intelligent Cart API",
    version="1.2.0",
    description="Agentic shopping backend with Supabase Auth verification, DB-grounded recommendations, and human-in-the-loop cart confirmations.",
)

# CORS is restricted to an explicit comma-separated allow-list.
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [origin.strip().rstrip("/") for origin in _raw_origins.split(",") if origin.strip()]
if not ALLOWED_ORIGINS or "*" in ALLOWED_ORIGINS:
    raise RuntimeError("Set ALLOWED_ORIGINS to an explicit list of allowed frontend origins.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Idempotency-Key", "X-Session-Id", "Authorization"],
)

if os.path.isdir(RESOURCES_DIR):
    app.mount("/resources", StaticFiles(directory=RESOURCES_DIR), name="resources")


# ---------------------------------------------------------------------------
# Helpers & Supabase Auth Verification
# ---------------------------------------------------------------------------

def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _sanitize_guest_session(session_id: Optional[str]) -> str:
    sid = (session_id or "default").strip()
    clean = "".join(ch for ch in sid if ch.isalnum() or ch in ("_", "-"))[:48]
    return f"guest:{clean or 'default'}"


def _verify_supabase_bearer(request: Request) -> Optional[dict[str, Any]]:
    """
    Verify `Authorization: Bearer <access_token>` server-side against Supabase Auth (/auth/v1/user).
    Never trusts unverified client-decoded JWT claims.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None

    supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    supabase_anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if not supabase_url or not supabase_anon_key:
        raise HTTPException(
            status_code=503,
            detail="Supabase Auth is not configured on the server (missing SUPABASE_URL / SUPABASE_ANON_KEY).",
        )

    try:
        resp = httpx.get(
            f"{supabase_url}/auth/v1/user",
            headers={
                "Authorization": f"Bearer {token}",
                "apikey": supabase_anon_key,
            },
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Supabase auth verification failed: {exc}")

    if resp.status_code in (401, 403):
        return None
    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Supabase auth verification returned status {resp.status_code}.",
        )

    try:
        data = resp.json()
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="Supabase auth returned an invalid response.") from exc
    if not isinstance(data, dict):
        raise HTTPException(status_code=502, detail="Supabase auth returned an invalid response.")

    uid = str(data.get("id", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    if not uid:
        return None

    meta = data.get("user_metadata") or {}
    return {
        "id": uid,
        "email": email,
        "name": meta.get("full_name") or meta.get("name") or email.split("@")[0],
        "picture": meta.get("avatar_url") or meta.get("picture"),
    }


def _require_supabase_user(request: Request) -> dict[str, Any]:
    user = _verify_supabase_bearer(request)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in with Supabase Auth.",
        )
    return user


def _user_cart_session_id(user: dict[str, Any]) -> str:
    return f"sb:{user['id']}"[:64]


def _fetch_cart_state(session_id: str) -> dict[str, Any]:
    conn = _get_conn()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT c.product_id, c.quantity, p.name, p.category, p.price, p.sku, p.stock, p.image_filename, p.is_organic
        FROM cart_items c
        JOIN products p ON p.id = c.product_id
        WHERE c.session_id = ?
        ORDER BY c.id ASC
        """,
        (session_id,),
    )
    rows = cursor.fetchall()
    conn.close()

    items: list[dict[str, Any]] = []
    subtotal = 0.0
    total_items = 0
    for r in rows:
        unit_price = round(float(r["price"] or 0.0), 2)
        qty = int(r["quantity"])
        line_total = round(unit_price * qty, 2)
        subtotal += line_total
        total_items += qty
        items.append({
            "product_id": r["product_id"],
            "name": r["name"],
            "category": r["category"],
            "sku": r["sku"] or f"IC-PRD-{r['product_id']:03d}",
            "unit_price": unit_price,
            "quantity": qty,
            "line_total": line_total,
            "stock": int(r["stock"] or 0),
            "is_organic": bool(r["is_organic"]),
            "image_url": f"/resources/{r['image_filename']}" if r["image_filename"] else None,
        })

    return {
        "session_id": session_id,
        "items": items,
        "total_items": total_items,
        "subtotal": round(subtotal, 2),
    }


def _get_cached_idempotency(key: str, session_id: str) -> Optional[dict[str, Any]]:
    conn = _get_conn()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT response_json FROM idempotency_keys WHERE key = ? AND session_id = ?",
        (key, session_id),
    )
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    data = json.loads(row["response_json"])
    data["idempotent_replay"] = True
    return data


def _save_idempotency(conn: sqlite3.Connection, key: str, session_id: str, payload: dict[str, Any]) -> None:
    conn.execute(
        "INSERT OR REPLACE INTO idempotency_keys (key, session_id, response_json) VALUES (?, ?, ?)",
        (key, session_id, json.dumps(payload)),
    )


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    session_id: Optional[str] = None
    history: list[ChatMessage] = Field(default_factory=list)


class CartConfirmRequest(BaseModel):
    session_id: Optional[str] = "default"
    action: Literal["add", "update", "remove", "clear", "checkout"] = "add"
    product_id: Optional[int] = None
    quantity: Optional[int] = Field(default=1, ge=1, le=50)
    idempotency_key: Optional[str] = Field(default=None, max_length=128)


# ---------------------------------------------------------------------------
# Public Catalog & Health Routes
# ---------------------------------------------------------------------------

@app.get("/health")
def health_check() -> dict[str, Any]:
    conn = _get_conn()
    count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    conn.close()
    return {
        "status": "ok",
        "db": "connected",
        "products_count": count,
        "llm_configured": bool(os.getenv("GROQ_API_KEY")),
        "supabase_configured": bool(
            os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_ANON_KEY")
        ),
    }


@app.get("/api/products")
def list_products(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=64),
    organic: Optional[bool] = Query(default=None),
    max_price: Optional[float] = Query(default=None, ge=0),
) -> dict[str, Any]:
    conn = _get_conn()
    sql = (
        "SELECT id, name, category, price, description, is_organic, sku, stock, image_filename "
        "FROM products WHERE 1=1"
    )
    params: list[Any] = []

    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        sql += " AND (LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(category) LIKE ?)"
        params.extend([like, like, like])
    if category and category.strip() and category.lower() != "all":
        sql += " AND LOWER(category) = ?"
        params.append(category.strip().lower())
    if organic is not None:
        sql += " AND is_organic = ?"
        params.append(1 if organic else 0)
    if max_price is not None:
        sql += " AND price <= ?"
        params.append(max_price)

    sql += " ORDER BY CASE WHEN image_filename IS NOT NULL THEN 0 ELSE 1 END, id ASC"
    rows = conn.execute(sql, params).fetchall()
    conn.close()

    pids = [r["id"] for r in rows]
    ratings = {item["product_id"]: item for item in get_ratings_for_products(pids)}

    products = []
    for r in rows:
        rating_info = ratings.get(r["id"], {"average_rating": 0.0, "review_count": 0})
        products.append({
            "id": r["id"],
            "name": r["name"],
            "category": r["category"],
            "price": round(float(r["price"] or 0.0), 2),
            "description": r["description"] or "",
            "is_organic": bool(r["is_organic"]),
            "sku": r["sku"] or f"IC-PRD-{r['id']:03d}",
            "stock": int(r["stock"] or 0),
            "image_filename": r["image_filename"],
            "image_url": f"/resources/{r['image_filename']}" if r["image_filename"] else None,
            "average_rating": rating_info["average_rating"],
            "review_count": rating_info["review_count"],
        })

    return {"products": products, "count": len(products)}


@app.get("/api/products/{product_id}/reviews")
def product_reviews(product_id: int) -> dict[str, Any]:
    product = get_product_by_id_db(product_id)
    if not product:
        raise HTTPException(status_code=404, detail=f"Product {product_id} not found.")
    data = get_product_reviews(product_id, limit=30)
    return {
        "product": {
            "id": product["id"],
            "name": product["name"],
            "sku": product["sku"],
            "price": product["price"],
            "image_url": product["image_url"],
        },
        **data,
    }


# ---------------------------------------------------------------------------
# Cart & Agent Routes
# ---------------------------------------------------------------------------

@app.get("/api/cart")
def get_cart(request: Request) -> dict[str, Any]:
    user = _verify_supabase_bearer(request)
    if not user:
        return {
            "session_id": "guest",
            "items": [],
            "total_items": 0,
            "subtotal": 0.0,
        }
    return _fetch_cart_state(_user_cart_session_id(user))


@app.post("/api/cart/confirm")
def confirm_cart_action(
    request: Request,
    payload: CartConfirmRequest,
    idempotency_key_header: Optional[str] = Header(default=None, alias="Idempotency-Key"),
) -> dict[str, Any]:
    """
    Explicit human-in-the-loop mutation endpoint.
    Requires a verified Supabase Bearer token (returns 401 when missing/invalid).
    """
    user = _require_supabase_user(request)
    sid = _user_cart_session_id(user)
    idem_key = (idempotency_key_header or payload.idempotency_key or "").strip()
    if not idem_key:
        raise HTTPException(
            status_code=400,
            detail="Idempotency-Key header is required.",
        )

    cached = _get_cached_idempotency(idem_key, sid)
    if cached is not None:
        return cached

    conn = _get_conn()
    try:
        cursor = conn.cursor()

        if payload.action == "clear":
            cursor.execute("DELETE FROM cart_items WHERE session_id = ?", (sid,))
            conn.commit()
            result: dict[str, Any] = {
                "status": "ok",
                "action": "clear",
                "message": "Cart cleared.",
                "cart_state": _fetch_cart_state(sid),
            }
            if idem_key:
                _save_idempotency(conn, idem_key, sid, result)
                conn.commit()
            return result

        if payload.action == "checkout":
            cart_rows = cursor.execute(
                """
                SELECT c.product_id, c.quantity, p.name, p.price, p.stock
                FROM cart_items c
                JOIN products p ON p.id = c.product_id
                WHERE c.session_id = ?
                """,
                (sid,),
            ).fetchall()
            if not cart_rows:
                raise HTTPException(status_code=400, detail="Cart is empty.")

            order_ids: list[int] = []
            total = 0.0
            for idx, r in enumerate(cart_rows):
                unit_price = round(float(r["price"]), 2)
                qty = int(r["quantity"])
                line_total = round(unit_price * qty, 2)
                total += line_total
                order_idem = f"{idem_key}:{idx}" if idem_key else None
                cursor.execute(
                    """
                    INSERT INTO orders (product_id, product_name, price, quantity, session_id, idempotency_key)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (r["product_id"], r["name"], unit_price, qty, sid, order_idem),
                )
                order_ids.append(int(cursor.lastrowid))

            cursor.execute("DELETE FROM cart_items WHERE session_id = ?", (sid,))
            result = {
                "status": "confirmed",
                "action": "checkout",
                "order_ids": order_ids,
                "total": round(total, 2),
                "message": f"Order confirmed for {user['email']}! {len(order_ids)} line item(s) totaling ${round(total, 2):.2f}.",
                "cart_state": {
                    "session_id": sid,
                    "items": [],
                    "total_items": 0,
                    "subtotal": 0.0,
                },
            }
            if idem_key:
                _save_idempotency(conn, idem_key, sid, result)
            conn.commit()
            return result

        if payload.product_id is None:
            raise HTTPException(status_code=400, detail="product_id is required for this action.")

        prod = cursor.execute(
            "SELECT id, name, price, stock, sku FROM products WHERE id = ?",
            (payload.product_id,),
        ).fetchone()
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product {payload.product_id} not found.")

        if payload.action == "remove":
            cursor.execute(
                "DELETE FROM cart_items WHERE session_id = ? AND product_id = ?",
                (sid, payload.product_id),
            )
            msg = f"Removed {prod['name']} from cart."
        elif payload.action == "update":
            qty = int(payload.quantity or 1)
            if qty > int(prod["stock"] or 0):
                raise HTTPException(
                    status_code=400,
                    detail=f"Only {prod['stock']} unit(s) of {prod['name']} in stock.",
                )
            cursor.execute(
                """
                INSERT INTO cart_items (session_id, product_id, quantity)
                VALUES (?, ?, ?)
                ON CONFLICT(session_id, product_id) DO UPDATE SET quantity = excluded.quantity
                """,
                (sid, payload.product_id, qty),
            )
            msg = f"Updated {prod['name']} quantity to {qty}."
        else:  # add
            qty = int(payload.quantity or 1)
            existing = cursor.execute(
                "SELECT quantity FROM cart_items WHERE session_id = ? AND product_id = ?",
                (sid, payload.product_id),
            ).fetchone()
            new_qty = (int(existing["quantity"]) if existing else 0) + qty
            if new_qty > int(prod["stock"] or 0):
                raise HTTPException(
                    status_code=400,
                    detail=f"Only {prod['stock']} unit(s) of {prod['name']} available in stock.",
                )
            cursor.execute(
                """
                INSERT INTO cart_items (session_id, product_id, quantity)
                VALUES (?, ?, ?)
                ON CONFLICT(session_id, product_id) DO UPDATE SET quantity = excluded.quantity
                """,
                (sid, payload.product_id, new_qty),
            )
            msg = f"Added {qty}x {prod['name']} ({prod['sku']}) to cart."

        conn.commit()
        cart_state = _fetch_cart_state(sid)
        result = {
            "status": "confirmed",
            "action": payload.action,
            "message": msg,
            "cart_state": cart_state,
        }
        if idem_key:
            _save_idempotency(conn, idem_key, sid, result)
            conn.commit()
        return result
    finally:
        conn.close()


@app.post("/api/chat")
def chat(
    request: Request,
    payload: ChatRequest,
    x_session_id: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    """
    Allow signed-in Supabase users OR explicit guest read-only sessions.
    Agent tools are strictly read-only; cart writes require POST /api/cart/confirm.
    """
    user = _verify_supabase_bearer(request)
    if user:
        sid = _user_cart_session_id(user)
        cart_state = _fetch_cart_state(sid)
    else:
        guest_id = (payload.session_id or x_session_id or "").strip()
        if not guest_id:
            raise HTTPException(
                status_code=401,
                detail="Authentication or explicit guest session ID is required.",
            )
        sid = _sanitize_guest_session(guest_id)
        cart_state = {
            "session_id": sid,
            "items": [],
            "total_items": 0,
            "subtotal": 0.0,
        }

    history = [{"role": m.role, "content": m.content} for m in payload.history[-8:]]

    agent_result = run_shopping_agent(
        message=payload.message,
        session_id=sid,
        cart_state=cart_state,
        history=history,
    )

    return {
        "reply": agent_result["reply"],
        "tool_steps": agent_result["tool_steps"],
        "products": agent_result["products"],
        "cart_state": cart_state,
        "pending_action": agent_result["pending_action"],
        "mode": agent_result.get("mode", "grounded-local"),
    }


@app.get("/api/orders")
def list_orders(request: Request) -> dict[str, Any]:
    user = _require_supabase_user(request)
    sid = _user_cart_session_id(user)
    conn = _get_conn()
    rows = conn.execute(
        """
        SELECT id, product_id, product_name, price, quantity, ordered_at
        FROM orders
        WHERE session_id = ?
        ORDER BY id DESC
        LIMIT 25
        """,
        (sid,),
    ).fetchall()
    conn.close()
    return {
        "orders": [dict(r) for r in rows],
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=True)
