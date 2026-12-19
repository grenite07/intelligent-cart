import type {
  CartConfirmPayload,
  CartConfirmResponse,
  CartState,
  ChatResponse,
  Product,
  ProductReviewsResponse,
} from "./types";

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").trim();
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");

const SESSION_KEY = "intelligent_cart_session_id";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = `sess_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return "default";
  }
}

export function createIdempotencyKey(prefix = "act"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function resolveImageUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
    return imageUrl;
  }
  return `${API_BASE_URL}${imageUrl.startsWith("/") ? imageUrl : `/${imageUrl}`}`;
}

function authHeaders(accessToken?: string | null): Record<string, string> {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export async function fetchProducts(params?: {
  q?: string;
  category?: string;
  organic?: boolean | null;
}): Promise<Product[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.category && params.category !== "all") qs.set("category", params.category);
  if (params?.organic === true) qs.set("organic", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`${API_BASE_URL}/api/products${suffix}`);
  if (!res.ok) throw new ApiError("Failed to load catalog", res.status);
  const data = await res.json();
  return data.products ?? [];
}

export async function fetchProductReviews(productId: number): Promise<ProductReviewsResponse> {
  const res = await fetch(`${API_BASE_URL}/api/products/${productId}/reviews`);
  if (!res.ok) throw new ApiError("Failed to load reviews", res.status);
  return res.json();
}

export async function fetchCart(sessionId: string, accessToken?: string | null): Promise<CartState> {
  const res = await fetch(`${API_BASE_URL}/api/cart?session_id=${encodeURIComponent(sessionId)}`, {
    headers: {
      "X-Session-Id": sessionId,
      ...authHeaders(accessToken),
    },
  });
  if (!res.ok) throw new ApiError("Failed to load cart", res.status);
  return res.json();
}

export async function confirmCartAction(
  payload: CartConfirmPayload,
  accessToken?: string | null,
  idempotencyKey?: string,
): Promise<CartConfirmResponse> {
  const key = idempotencyKey || payload.idempotency_key || createIdempotencyKey(payload.action);
  const res = await fetch(`${API_BASE_URL}/api/cart/confirm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      "X-Session-Id": payload.session_id,
      ...authHeaders(accessToken),
    },
    body: JSON.stringify({ ...payload, idempotency_key: key }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new ApiError(err.detail || "Cart action failed", res.status);
  }
  return res.json();
}

export async function sendChatMessage(params: {
  message: string;
  sessionId: string;
  history: { role: "user" | "assistant"; content: string }[];
  accessToken?: string | null;
}): Promise<ChatResponse> {
  const res = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Session-Id": params.sessionId,
      ...authHeaders(params.accessToken),
    },
    body: JSON.stringify({
      message: params.message,
      session_id: params.sessionId,
      history: params.history,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Agent request failed" }));
    throw new ApiError(err.detail || "Failed to reach AI Assistant", res.status);
  }
  return res.json();
}
