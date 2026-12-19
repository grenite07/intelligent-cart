import React from "react";
import { ArrowRight, Mail } from "lucide-react";

interface CoverPageProps {
  onSignIn: () => void;
  onEnterWorkspace: () => void;
  userEmail?: string | null;
}

export const CoverPage: React.FC<CoverPageProps> = ({
  onSignIn,
  onEnterWorkspace,
  userEmail,
}) => {
  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-black text-white">
      {/* Split-screen stage */}
      <div className="relative grid flex-1 grid-cols-1 lg:grid-cols-2">
        {/* Left Panel: Iridescent cyan-to-violet/magenta visual stage */}
        <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden p-8 sm:p-12">
          {/* Layered iridescent backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 90% 80% at 15% 15%, rgba(56, 189, 248, 0.85) 0%, rgba(124, 58, 237, 0.55) 45%, rgba(192, 38, 211, 0.42) 72%, rgba(0, 0, 0, 0.96) 100%)",
            }}
          />

          {/* Organic / AI Wing-Mesh SVG Graphic (self-contained, no external URLs) */}
          <svg
            viewBox="0 0 600 600"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-85"
          >
            <defs>
              <linearGradient id="wingA" x1="80" y1="90" x2="480" y2="490" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#E879F9" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="bodyCore" x1="320" y1="120" x2="430" y2="520" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F0ABFC" />
                <stop offset="50%" stopColor="#9333EA" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>

            {/* Upper Left Wing */}
            <path
              d="M320 190 C220 90, 90 60, 40 95 C25 140, 120 215, 290 235 Z"
              fill="url(#wingA)"
              fillOpacity="0.22"
              stroke="url(#wingA)"
              strokeWidth="1.5"
            />
            {/* Wing Mesh Veins */}
            <path
              d="M300 205 C210 140, 130 115, 65 110 M295 215 C210 170, 135 155, 85 155 M285 225 C215 200, 155 190, 120 195"
              stroke="#E0F2FE"
              strokeOpacity="0.45"
              strokeWidth="1"
            />

            {/* Lower Left Wing */}
            <path
              d="M310 245 C200 240, 95 290, 75 360 C115 395, 225 340, 315 270 Z"
              fill="url(#wingA)"
              fillOpacity="0.18"
              stroke="url(#wingA)"
              strokeWidth="1.4"
            />
            <path
              d="M305 255 C215 275, 145 315, 105 348 M308 265 C240 305, 185 335, 155 352"
              stroke="#F0ABFC"
              strokeOpacity="0.45"
              strokeWidth="1"
            />

            {/* Right Wing */}
            <path
              d="M365 205 C450 110, 560 95, 585 140 C570 195, 470 235, 375 238 Z"
              fill="url(#wingA)"
              fillOpacity="0.22"
              stroke="url(#wingA)"
              strokeWidth="1.4"
            />
            <path
              d="M375 215 C455 155, 520 140, 568 148 M378 228 C450 185, 510 180, 545 186"
              stroke="#38BDF8"
              strokeOpacity="0.45"
              strokeWidth="1"
            />

            {/* Central Core / Thorax & Tail */}
            <ellipse cx="332" cy="175" rx="34" ry="26" fill="url(#bodyCore)" fillOpacity="0.85" />
            <ellipse cx="322" cy="166" rx="14" ry="12" fill="#E0F2FE" fillOpacity="0.5" />
            <path
              d="M342 200 C365 280, 395 395, 435 520"
              stroke="url(#bodyCore)"
              strokeWidth="18"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />
            <path
              d="M342 200 C365 280, 395 395, 435 520"
              stroke="#F0ABFC"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeOpacity="0.8"
            />
          </svg>

          {/* Top Left Brand Pill */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-cyan-300" />
              Intelligent Cart · AI Commerce
            </span>
          </div>

          {/* Left Panel Action Triggers */}
          <div className="relative z-10 mb-20 mt-16 max-w-md space-y-5 lg:mb-28">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200/90">
              Grounded Agentic Shopping
            </p>
            <h2 className="text-2xl font-semibold leading-snug tracking-tight text-white sm:text-3xl">
              Search verified catalogs, isolate untrusted reviews, and approve
              every cart mutation.
            </h2>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {userEmail ? (
                <button
                  onClick={onEnterWorkspace}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-semibold text-black shadow-xl transition hover:bg-cyan-100"
                >
                  Continue as {userEmail}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    onClick={onSignIn}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-semibold text-black shadow-xl transition hover:bg-cyan-100"
                  >
                    <Mail className="h-4 w-4 text-violet-700" />
                    Sign in
                  </button>
                  <button
                    onClick={onEnterWorkspace}
                    className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-black/35 px-5 py-3 text-xs font-semibold text-white backdrop-blur-md transition hover:border-cyan-300 hover:bg-black/60"
                  >
                    Enter Workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Pure black (#000000) with hairline guide columns & micro-labels */}
        <div className="relative hidden min-h-[420px] bg-black p-12 lg:block">
          {/* Hairline vertical guide columns */}
          <div className="relative mx-auto grid h-full max-w-xl grid-cols-3">
            {/* Guide 1 */}
            <div className="relative border-l border-white/15">
              <div className="absolute left-0 top-[20%] flex -translate-x-[4px] items-center gap-3">
                <span className="h-2 w-2 bg-white" />
                <span className="font-mono text-xs tracking-wider text-slate-200">
                  Agentic AI
                </span>
              </div>

              <div className="absolute left-0 top-[62%] flex -translate-x-[4px] items-start gap-3">
                <span className="mt-1 h-2 w-2 bg-white" />
                <span className="font-mono text-xs leading-relaxed tracking-wider text-slate-200">
                  Smart
                  <br />
                  Cart
                </span>
              </div>
            </div>

            {/* Guide 2 */}
            <div className="relative border-l border-white/15">
              <div className="absolute left-0 top-[42%] flex -translate-x-[4px] items-center gap-3">
                <span className="h-2 w-2 bg-white" />
                <span className="font-mono text-xs tracking-wider text-slate-200">
                  Verified Reviews
                </span>
              </div>
            </div>

            {/* Guide 3 */}
            <div className="relative border-l border-white/10">
              <div className="absolute right-0 top-[14%] text-right font-mono text-[11px] text-slate-500">
                v1.1 · Supabase Auth
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Anchor: Oversized tight-tracked white display wordmark across both panels */}
      <div className="pointer-events-none relative z-20 -mt-8 select-none overflow-hidden px-3 pb-2 sm:-mt-14 sm:px-6">
        <div className="w-full text-center font-black uppercase leading-[0.82] tracking-[-0.055em] text-white text-[clamp(2.5rem,9.2vw,8.75rem)]">
          INTELLIGENT CART
        </div>
      </div>
    </div>
  );
};
