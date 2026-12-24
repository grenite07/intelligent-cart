export interface SupabaseUser {
  id: string;
  email?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  };
}

export interface SupabaseSession {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  user: SupabaseUser;
}

type AuthChangeEvent = "SIGNED_IN" | "SIGNED_OUT" | "INITIAL_SESSION";
type AuthChangeCallback = (event: AuthChangeEvent, session: SupabaseSession | null) => void;

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
const STORAGE_KEY = "ic_supabase_session";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const listeners = new Set<AuthChangeCallback>();

function readStoredSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed?.access_token) return null;
    if (parsed.expires_at && parsed.expires_at * 1000 < Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(session: SupabaseSession | null, event: AuthChangeEvent) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  listeners.forEach((cb) => cb(event, session));
}

async function fetchSupabaseUser(accessToken: string): Promise<SupabaseUser | null> {
  if (!isSupabaseConfigured) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
    },
  });
  if (!res.ok) return null;
  return res.json();
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase Auth is not configured (set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).",
    );
  }
}

export const supabase = {
  auth: {
    async getSession(): Promise<{ data: { session: SupabaseSession | null }; error: Error | null }> {
      if (typeof window !== "undefined") {
        const hashParams = window.location.hash.startsWith("#")
          ? new URLSearchParams(window.location.hash.slice(1))
          : new URLSearchParams();
        const searchParams = new URLSearchParams(window.location.search);

        const authError =
          hashParams.get("error_description") ||
          searchParams.get("error_description") ||
          hashParams.get("error") ||
          searchParams.get("error");
        if (authError) {
          window.history.replaceState({}, "", window.location.pathname);
          return { data: { session: null }, error: new Error(authError) };
        }

        const tokenHash = searchParams.get("token_hash");
        const verifyType = searchParams.get("type");
        if (tokenHash && verifyType && isSupabaseConfigured) {
          window.history.replaceState({}, "", window.location.pathname);
          const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ token_hash: tokenHash, type: verifyType }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok || !body.access_token) {
            return {
              data: { session: null },
              error: new Error(body.error_description || body.msg || body.message || "Magic link verification failed."),
            };
          }
          const user = body.user || (await fetchSupabaseUser(body.access_token));
          if (user) {
            const session: SupabaseSession = {
              access_token: body.access_token,
              refresh_token: body.refresh_token,
              expires_at: body.expires_at || Math.floor(Date.now() / 1000) + Number(body.expires_in || 3600),
              user,
            };
            saveSession(session, "SIGNED_IN");
            return { data: { session }, error: null };
          }
        }

        if (hashParams.has("access_token")) {
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token") || undefined;
          const expiresIn = Number(hashParams.get("expires_in") || "3600");
          window.history.replaceState({}, "", window.location.pathname + window.location.search);

          if (accessToken) {
            const user = await fetchSupabaseUser(accessToken);
            if (user) {
              const session: SupabaseSession = {
                access_token: accessToken,
                refresh_token: refreshToken,
                expires_at: Math.floor(Date.now() / 1000) + expiresIn,
                user,
              };
              saveSession(session, "SIGNED_IN");
              return { data: { session }, error: null };
            }
          }
        }
      }

      const existing = readStoredSession();
      return { data: { session: existing }, error: null };
    },

    onAuthStateChange(callback: AuthChangeCallback) {
      listeners.add(callback);
      Promise.resolve().then(() => {
        if (listeners.has(callback)) callback("INITIAL_SESSION", readStoredSession());
      });
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              listeners.delete(callback);
            },
          },
        },
      };
    },

    async signInWithPassword(params: {
      email: string;
      password: string;
    }): Promise<{ data: { session: SupabaseSession | null }; error: Error | null }> {
      try {
        assertConfigured();
        const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            email: params.email.trim(),
            password: params.password,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || !body.access_token) {
          throw new Error(body.error_description || body.msg || body.message || "Invalid email or password.");
        }
        const session: SupabaseSession = {
          access_token: body.access_token,
          refresh_token: body.refresh_token,
          expires_at: body.expires_at || Math.floor(Date.now() / 1000) + Number(body.expires_in || 3600),
          user: body.user,
        };
        saveSession(session, "SIGNED_IN");
        return { data: { session }, error: null };
      } catch (err) {
        return {
          data: { session: null },
          error: err instanceof Error ? err : new Error("Sign in failed."),
        };
      }
    },

    async signUp(params: {
      email: string;
      password: string;
      emailRedirectTo?: string;
    }): Promise<{ data: { session: SupabaseSession | null }; error: Error | null }> {
      try {
        assertConfigured();
        const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            email: params.email.trim(),
            password: params.password,
            options: params.emailRedirectTo ? { emailRedirectTo: params.emailRedirectTo } : undefined,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error_description || body.msg || body.message || "Sign up failed.");
        }
        if (body.access_token && body.user) {
          const session: SupabaseSession = {
            access_token: body.access_token,
            refresh_token: body.refresh_token,
            expires_at: body.expires_at || Math.floor(Date.now() / 1000) + Number(body.expires_in || 3600),
            user: body.user,
          };
          saveSession(session, "SIGNED_IN");
          return { data: { session }, error: null };
        }
        return { data: { session: null }, error: null };
      } catch (err) {
        return {
          data: { session: null },
          error: err instanceof Error ? err : new Error("Sign up failed."),
        };
      }
    },

    async signInWithOAuth(params: {
      provider: "google";
      options?: { redirectTo?: string };
    }): Promise<{ error: Error | null }> {
      try {
        assertConfigured();
        const redirectTo = params.options?.redirectTo || window.location.origin;
        const url = new URL(`${SUPABASE_URL}/auth/v1/authorize`);
        url.searchParams.set("provider", params.provider);
        url.searchParams.set("redirect_to", redirectTo);
        window.location.assign(url.toString());
        return { error: null };
      } catch (err) {
        return {
          error: err instanceof Error ? err : new Error("Could not start Google sign-in."),
        };
      }
    },

    async signInWithOtp(params: {
      email: string;
      options?: { emailRedirectTo?: string };
    }): Promise<{ error: Error | null }> {
      try {
        assertConfigured();
        const url = new URL(`${SUPABASE_URL}/auth/v1/otp`);
        if (params.options?.emailRedirectTo) {
          url.searchParams.set("redirect_to", params.options.emailRedirectTo);
        }
        const res = await fetch(url.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            email: params.email.trim(),
            create_user: true,
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error_description || body.msg || body.message || "Could not send magic link.");
        }
        return { error: null };
      } catch (err) {
        return {
          error: err instanceof Error ? err : new Error("Could not send magic link."),
        };
      }
    },

    async signOut(): Promise<{ error: Error | null }> {
      const current = readStoredSession();
      if (isSupabaseConfigured && current?.access_token) {
        try {
          await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${current.access_token}`,
              apikey: SUPABASE_ANON_KEY,
            },
          });
        } catch {
          // ignore network errors during sign out
        }
      }
      saveSession(null, "SIGNED_OUT");
      return { error: null };
    },
  },
};
