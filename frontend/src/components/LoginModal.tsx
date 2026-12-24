import React, { useState } from "react";
import { ArrowRight, Loader2, MailCheck, ShieldCheck, Sparkles, X } from "lucide-react";
import { supabase } from "../lib/supabaseClient";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
  onContinueAsGuest: () => void;
  externalError?: string | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  onContinueAsGuest,
  externalError = null,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const handlePasswordSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) throw authError;
      if (!data.session) throw new Error("Supabase did not return an authenticated session.");
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (authError) throw authError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Google sign-in.");
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (authError) throw authError;
      setNotice("Check your email for a sign-in link.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send a sign-in link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#0B0B10] p-7 text-white shadow-2xl shadow-violet-950/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-cyan-400/70 via-violet-500/80 to-fuchsia-500/70"
        />
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
            Intelligent Cart Auth
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close login"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="mt-5 text-2xl font-bold tracking-tight text-white">
          Sign in to Intelligent Cart
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Sign in to sync your cart and confirm shopping actions. Guests can
          browse the catalog and use read-only chat.
        </p>

        {(error || externalError) && (
          <div className="mt-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error || externalError}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        <form onSubmit={handlePasswordSignIn} className="mt-6 space-y-3">
          <label className="block text-xs font-medium text-slate-300">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/60"
            />
          </label>
          <label className="block text-xs font-medium text-slate-300">
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/60"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-black shadow-lg transition hover:bg-cyan-50 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-violet-700" />
            )}
            <span>Sign in with Password</span>
          </button>
        </form>

        <div className="mt-3 space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-3 text-xs font-semibold text-white transition hover:border-cyan-400/40 hover:bg-white/[0.12] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4 text-cyan-300" />}
            Continue with Google (Gmail)
          </button>
          <button
            type="button"
            disabled={loading || !email.trim()}
            onClick={handleMagicLink}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-5 py-3 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/20 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
            Send a Magic Link
          </button>
          <button
            disabled={loading}
            onClick={onContinueAsGuest}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.03] px-5 py-3 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/40 hover:bg-white/[0.07] hover:text-white"
          >
            <span>Continue as Guest (Read-Only)</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-6 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-500">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Authenticated requests use Supabase access tokens. Guest sessions
            are read-only.
          </span>
        </div>
      </div>
    </div>
  );
};
