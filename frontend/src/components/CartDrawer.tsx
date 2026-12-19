import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { resolveImageUrl } from "../api";
import type { CartState } from "../types";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartState;
  onUpdateQty: (productId: number, quantity: number) => Promise<void>;
  onRemoveItem: (productId: number) => Promise<void>;
  onCheckout: () => Promise<{ message: string; order_ids?: number[] }>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  if (!open) return null;

  const handleQty = async (productId: number, nextQty: number) => {
    setBusyId(productId);
    try {
      if (nextQty <= 0) {
        await onRemoveItem(productId);
      } else {
        await onUpdateQty(productId, nextQty);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCheckoutClick = async () => {
    setCheckingOut(true);
    setOrderNotice(null);
    try {
      const res = await onCheckout();
      setOrderNotice(res.message);
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0B0B10]/95 text-white shadow-2xl shadow-violet-950/50 backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-fuchsia-300">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Your Cart</h2>
              <p className="text-xs text-slate-400">
                {cart.total_items} item{cart.total_items === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          {orderNotice && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-emerald-300">Checkout Confirmed</p>
                <p className="mt-0.5 text-xs text-emerald-200/80">{orderNotice}</p>
              </div>
            </div>
          )}

          {cart.items.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.03] text-center">
              <ShoppingBag className="mb-2 h-8 w-8 text-violet-400/60" />
              <p className="text-sm font-medium text-slate-200">Your cart is empty</p>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Use Quick Add on any product or ask the AI Agent to prepare an
                approval card.
              </p>
            </div>
          ) : (
            cart.items.map((item) => {
              const img = resolveImageUrl(item.image_url);
              const isBusy = busyId === item.product_id;
              return (
                <div
                  key={item.product_id}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#12101D]/90 p-3"
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/50">
                    {img ? (
                      <img
                        src={img}
                        alt={item.name}
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <ShoppingBag className="h-6 w-6 text-violet-400/50" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-white">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {item.sku} · ${item.unit_price.toFixed(2)} each
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-white/15 bg-black/50">
                        <button
                          disabled={isBusy}
                          onClick={() => handleQty(item.product_id, item.quantity - 1)}
                          className="p-1 text-slate-300 transition hover:text-fuchsia-300 disabled:opacity-40"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[24px] text-center text-xs font-semibold text-white">
                          {item.quantity}
                        </span>
                        <button
                          disabled={isBusy || item.quantity >= item.stock}
                          onClick={() => handleQty(item.product_id, item.quantity + 1)}
                          className="p-1 text-slate-300 transition hover:text-fuchsia-300 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        disabled={isBusy}
                        onClick={() => handleQty(item.product_id, 0)}
                        className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right text-sm font-bold text-fuchsia-300">
                    ${item.line_total.toFixed(2)}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-white/10 bg-[#12101D]/90 px-6 py-4">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="text-slate-400">Subtotal (DB-verified)</span>
            <span className="text-lg font-bold text-white">
              ${cart.subtotal.toFixed(2)}
            </span>
          </div>
          <button
            disabled={cart.items.length === 0 || checkingOut}
            onClick={handleCheckoutClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/30 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-40"
          >
            {checkingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Confirm Checkout
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Protected by an idempotent `Idempotency-Key` checkout request.
          </p>
        </div>
      </div>
    </div>
  );
};
