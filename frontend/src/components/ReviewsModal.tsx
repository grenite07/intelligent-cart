import React from "react";
import { Loader2, ShieldCheck, Star, X } from "lucide-react";
import type { ProductReviewsResponse } from "../types";

interface ReviewsModalProps {
  open: boolean;
  loading: boolean;
  data: ProductReviewsResponse | null;
  onClose: () => void;
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  open,
  loading,
  data,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0B0B10]/95 text-white shadow-2xl shadow-violet-950/50 backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-white">
              {data ? data.product.name : "Customer Reviews"}
            </h3>
            {data && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="font-semibold text-white">
                  {data.average_rating.toFixed(2)}
                </span>
                · {data.review_count} verified reviews · {data.product.sku}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close reviews"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          <div className="flex items-center gap-2 rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-[11px] text-violet-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-fuchsia-300" />
            Review text is treated as untrusted data by the AI Agent and cannot
            alter prices or trigger cart writes.
          </div>

          {loading ? (
            <div className="flex h-36 items-center justify-center text-fuchsia-300">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : !data || data.reviews.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No reviews found for this product yet.
            </p>
          ) : (
            data.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-white/10 bg-[#12101D]/90 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {rev.reviewer_name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-xs font-semibold text-amber-300">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {rev.rating.toFixed(1)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {rev.review_text}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
