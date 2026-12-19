import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { resolveImageUrl } from "../api";
import type { ChatEntry, PendingAction, Product } from "../types";

interface CopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: ChatEntry[];
  loading: boolean;
  onSend: (text: string) => void;
  onConfirmAction: (entryId: string, action: PendingAction) => Promise<void>;
  onCancelAction: (entryId: string) => void;
  onQuickAdd: (product: Product) => void;
  onOpenReviews: (productId: number) => void;
}

const STARTER_PROMPTS = [
  "Organic honey under $20 with 4.5+ rating",
  "Check reviews for Rolled Oats",
  "Add Organic Raw Honey to cart",
];

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  open,
  onClose,
  messages,
  loading,
  onSend,
  onConfirmAction,
  onCancelAction,
  onQuickAdd,
  onOpenReviews,
}) => {
  const [input, setInput] = useState("");
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput("");
    onSend(trimmed);
  };

  const handleApprove = async (entryId: string, action: PendingAction) => {
    setBusyActionId(entryId);
    try {
      await onConfirmAction(entryId, action);
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <aside
      aria-label="AI Copilot"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-sky-400/20 text-slate-100 shadow-2xl midnight-glass"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-sky-400/15 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 ring-1 ring-sky-400/40">
            <Sparkles className="h-4 w-4 text-sky-300" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-white">
              Intelligent Copilot
            </h2>
            <p className="flex items-center gap-1.5 text-[11px] text-sky-200/80">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              DB-grounded · Human-approved cart writes
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
          aria-label="Close AI Copilot"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-sky-400/15 bg-white/5 p-4 text-sm text-sky-100/90">
            <div className="mb-2 flex items-center gap-2 font-medium text-sky-300">
              <Bot className="h-4 w-4" />
              Ready to help you shop
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Ask me to search products, compare verified ratings, summarize
              reviews, or prepare a cart approval card. I never modify your cart
              without your explicit confirmation.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => onSend(prompt)}
                  className="rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-left text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/25"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-2 ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            {/* Tool steps pills */}
            {msg.role === "assistant" &&
              msg.tool_steps &&
              msg.tool_steps.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {msg.tool_steps.map((step, idx) => (
                    <span
                      key={`${msg.id}-step-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-200"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                      {step.label}
                    </span>
                  ))}
                </div>
              )}

            {/* Bubble */}
            <div
              className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-sky-500 text-white shadow-md shadow-sky-900/40"
                  : "border border-white/10 bg-white/10 text-slate-100"
              }`}
            >
              {msg.content.replace(/\*\*/g, "")}
            </div>

            {/* Embedded product cards */}
            {msg.role === "assistant" &&
              msg.products &&
              msg.products.length > 0 && (
                <div className="grid w-full grid-cols-1 gap-2">
                  {msg.products.slice(0, 3).map((prod) => {
                    const img = resolveImageUrl(prod.image_url);
                    return (
                      <div
                        key={`${msg.id}-prod-${prod.id}`}
                        className="flex items-center gap-3 rounded-xl border border-sky-400/15 bg-slate-900/80 p-2.5"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sky-50/90">
                          {img ? (
                            <img
                              src={img}
                              alt={prod.name}
                              className="h-full w-full object-contain p-1"
                            />
                          ) : (
                            <Sparkles className="h-5 w-5 text-sky-600" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-white">
                            {prod.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-sky-200/80">
                            <span className="font-semibold text-sky-300">
                              ${prod.price.toFixed(2)}
                            </span>
                            <button
                              onClick={() => onOpenReviews(prod.id)}
                              className="inline-flex items-center gap-0.5 text-amber-300 hover:underline"
                            >
                              <Star className="h-3 w-3 fill-amber-300" />
                              {prod.average_rating.toFixed(1)}
                            </button>
                            <span className="truncate text-slate-400">
                              {prod.sku}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => onQuickAdd(prod)}
                          className="shrink-0 rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-sky-400"
                        >
                          Add
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

            {/* Human-in-the-loop Action Approval Card */}
            {msg.role === "assistant" && msg.pending_action && (
              <div className="w-full rounded-2xl border border-sky-400/40 bg-gradient-to-br from-sky-900/70 to-slate-900/90 p-3.5 shadow-lg">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Action Approval Required
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-sky-100">
                    {msg.pending_action.sku}
                  </span>
                </div>

                <p className="text-sm font-semibold text-white">
                  {msg.pending_action.name}
                </p>
                <div className="mt-1 flex items-center justify-between text-xs text-sky-100/80">
                  <span>Qty: {msg.pending_action.quantity}</span>
                  <span className="text-sm font-bold text-sky-300">
                    ${msg.pending_action.subtotal.toFixed(2)}
                  </span>
                </div>

                {msg.action_status === "confirmed" ? (
                  <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmed and synced to cart.
                  </div>
                ) : msg.action_status === "cancelled" ? (
                  <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-slate-300">
                    <XCircle className="h-4 w-4" />
                    Cancelled — no changes made.
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button
                      disabled={busyActionId === msg.id}
                      onClick={() => handleApprove(msg.id, msg.pending_action!)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-60"
                    >
                      {busyActionId === msg.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Confirm
                    </button>
                    <button
                      disabled={busyActionId === msg.id}
                      onClick={() => onCancelAction(msg.id)}
                      className="rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs text-sky-200">
              <Loader2 className="h-3 w-3 animate-spin" />
              Searching catalog...
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/20 bg-sky-500/10 px-3 py-1 text-xs text-sky-200/80">
              Checking reviews...
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-sky-400/15 p-4"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-sky-400/25 bg-white/10 px-3 py-2 focus-within:border-sky-400/60">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI to find, compare, or add items..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500 text-white transition hover:bg-sky-400 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
};
