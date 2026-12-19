import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Leaf,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import {
  API_BASE_URL,
  ApiError,
  confirmCartAction,
  fetchCart,
  fetchProductReviews,
  fetchProducts,
  getSessionId,
  resolveImageUrl,
  sendChatMessage,
} from "./api";
import { CartDrawer } from "./components/CartDrawer";
import { CoverPage } from "./components/CoverPage";
import { LoginModal } from "./components/LoginModal";
import { ReviewsModal } from "./components/ReviewsModal";
import { supabase } from "./lib/supabaseClient";
import type {
  AuthUser,
  CartState,
  ChatEntry,
  PendingAction,
  Product,
  ProductReviewsResponse,
} from "./types";

const QUICK_ACTION_CHIPS = [
  { label: "Compare Honey & Oats", prompt: "Compare Organic Raw Honey and Rolled Oats prices and ratings" },
  { label: "Check Reviews", prompt: "Check reviews for Organic Raw Honey" },
  { label: "Optimize Cart", prompt: "Suggest the best value organic items under $15 with 4.5+ rating" },
  { label: "Under Budget", prompt: "Organic honey under $20 with 4.5+ rating" },
];

const SIDEBAR_GROUPS = [
  {
    id: "today",
    title: "Today",
    items: [
      { id: "t1", label: "Organic honey under $20", prompt: "Organic honey under $20 with 4.5+ rating" },
      { id: "t2", label: "Add Organic Raw Honey", prompt: "Add Organic Raw Honey to cart" },
    ],
  },
  {
    id: "previous",
    title: "Previous",
    items: [
      { id: "p1", label: "Rolled Oats review check", prompt: "Check reviews for Rolled Oats" },
      { id: "p2", label: "Best organic oils", prompt: "Show organic oils with 4.5+ rating" },
    ],
  },
  {
    id: "saved",
    title: "Saved Queries",
    items: [
      { id: "s1", label: "Compare Honey & Oats", prompt: "Compare Organic Raw Honey and Rolled Oats" },
      { id: "s2", label: "Pantry staples under $10", prompt: "Show pantry items under $10" },
    ],
  },
];

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "honey", label: "Honey" },
  { id: "oil", label: "Oils" },
  { id: "nuts", label: "Nuts" },
  { id: "grains", label: "Grains" },
  { id: "tea", label: "Tea" },
  { id: "coffee", label: "Coffee" },
  { id: "snacks", label: "Snacks" },
  { id: "dairy-alt", label: "Dairy-Alt" },
];

const IridescentRibbonEmblem: React.FC<{ className?: string }> = ({ className = "h-16 w-28" }) => (
  <svg
    viewBox="0 0 180 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`emblem-glow animate-ribbon-float ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="ribbonGradA" x1="12" y1="16" x2="168" y2="80" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="45%" stopColor="#7C3AED" />
        <stop offset="78%" stopColor="#C026D3" />
        <stop offset="100%" stopColor="#E879F9" />
      </linearGradient>
      <linearGradient id="ribbonGradB" x1="168" y1="14" x2="16" y2="84" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E879F9" />
        <stop offset="50%" stopColor="#A855F7" />
        <stop offset="100%" stopColor="#38BDF8" />
      </linearGradient>
    </defs>
    <path
      d="M22 48C22 25 48 16 70 32C88 45 92 51 110 64C132 80 158 71 158 48C158 25 132 16 110 32C92 45 88 51 70 64C48 80 22 71 22 48Z"
      stroke="url(#ribbonGradA)"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M28 48C28 30 50 23 68 36C85 48 95 48 112 60C130 73 152 66 152 48"
      stroke="url(#ribbonGradB)"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeOpacity="0.85"
    />
  </svg>
);

export function App() {
  const sessionId = useMemo(() => getSessionId(), []);
  const initialPath = typeof window !== "undefined" ? window.location.pathname : "/";
  const [viewMode, setViewMode] = useState<"cover" | "workspace">(
    initialPath === "/workspace" ? "workspace" : "cover",
  );
  const [loginOpen, setLoginOpen] = useState(initialPath === "/login");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [category, setCategory] = useState("all");
  const [organicOnly, setOrganicOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const [promptInput, setPromptInput] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const [cart, setCart] = useState<CartState>({
    session_id: sessionId,
    items: [],
    total_items: 0,
    subtotal: 0,
  });
  const [cartOpen, setCartOpen] = useState(false);

  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsData, setReviewsData] = useState<ProductReviewsResponse | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3200);
  }, []);

  const loadCart = useCallback(async () => {
    if (!accessToken) {
      setCart({
        session_id: "guest",
        items: [],
        total_items: 0,
        subtotal: 0,
      });
      return;
    }
    try {
      const state = await fetchCart(sessionId, accessToken);
      setCart(state);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load cart.");
    }
  }, [sessionId, accessToken, showToast]);

  useEffect(() => {
    let active = true;
    const applySession = (session: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]) => {
      setAccessToken(session?.access_token ?? null);
      const user = session?.user;
      setAuthUser(
        user
          ? {
              id: user.id,
              email: user.email ?? "User",
              name:
                user.user_metadata?.full_name ||
                user.user_metadata?.name ||
                user.email?.split("@")[0] ||
                "User",
              picture: user.user_metadata?.avatar_url || user.user_metadata?.picture,
            }
          : null,
      );
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      applySession(session);
      if (event === "SIGNED_IN" && session) {
        setLoginOpen(false);
        setViewMode("workspace");
      }
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setAuthError(error.message);
        applySession(data.session);
      })
      .catch((err: unknown) => {
        if (active) {
          setAuthError(err instanceof Error ? err.message : "Could not restore Supabase session.");
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setApiError(null);
    try {
      const data = await fetchProducts({
        q: searchTerm || undefined,
        category,
        organic: organicOnly ? true : null,
      });
      setProducts(data);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? `${err.message} (check backend at ${API_BASE_URL})`
          : "Unable to reach backend API",
      );
    } finally {
      setLoadingProducts(false);
    }
  }, [searchTerm, category, organicOnly]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleSignOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast(error.message);
      return;
    }
    setCart({
      session_id: "guest",
      items: [],
      total_items: 0,
      subtotal: 0,
    });
    showToast("Signed out");
  }, [showToast]);

  const handleSendChat = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || chatLoading) return;

      const userEntry: ChatEntry = {
        id: `u_${Date.now()}`,
        role: "user",
        content: clean,
      };
      setMessages((prev) => [...prev, userEntry]);
      setChatLoading(true);

      try {
        const history = messages.slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const res = await sendChatMessage({
          message: clean,
          sessionId,
          history,
          accessToken,
        });
        setCart(res.cart_state);
        const assistantEntry: ChatEntry = {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: res.reply,
          tool_steps: res.tool_steps,
          products: res.products,
          pending_action: res.pending_action,
          action_status: res.pending_action ? "pending" : undefined,
        };
        setMessages((prev) => [...prev, assistantEntry]);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setAuthError("Sign in again to continue chatting.");
          setLoginOpen(true);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: "assistant",
            content:
              err instanceof Error
                ? err.message
                : "Sorry, something went wrong.",
          },
        ]);
      } finally {
        setChatLoading(false);
      }
    },
    [messages, sessionId, chatLoading, accessToken],
  );

  const handleQuickAdd = useCallback(
    async (product: Product) => {
      if (!accessToken) {
        setAuthError("Sign in to add items to your cart.");
        setLoginOpen(true);
        return;
      }
      try {
        const res = await confirmCartAction({
          session_id: sessionId,
          action: "add",
          product_id: product.id,
          quantity: 1,
        }, accessToken);
        setCart(res.cart_state);
        showToast(`Added ${product.name} to cart`);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setAuthError("Your session expired. Sign in again to add items to your cart.");
          setLoginOpen(true);
          return;
        }
        showToast(err instanceof Error ? err.message : "Could not add item");
      }
    },
    [sessionId, showToast, accessToken],
  );

  const handleConfirmPendingAction = useCallback(
    async (entryId: string, action: PendingAction) => {
      if (!accessToken) {
        setAuthError("Sign in to confirm cart actions.");
        setLoginOpen(true);
        return;
      }
      setBusyActionId(entryId);
      try {
        const res = await confirmCartAction({
          session_id: sessionId,
          action: action.action,
          product_id: action.product_id,
          quantity: action.quantity,
        }, accessToken);
        setCart(res.cart_state);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === entryId ? { ...m, action_status: "confirmed" } : m,
          ),
        );
        showToast(res.message);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setAuthError("Your session expired. Sign in again to confirm this action.");
          setLoginOpen(true);
          return;
        }
        showToast(err instanceof Error ? err.message : "Confirmation failed");
      } finally {
        setBusyActionId(null);
      }
    },
    [sessionId, showToast, accessToken],
  );

  const handleCancelPendingAction = useCallback((entryId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === entryId ? { ...m, action_status: "cancelled" } : m,
      ),
    );
  }, []);

  const handleOpenReviews = useCallback(async (productId: number) => {
    setReviewsOpen(true);
    setReviewsLoading(true);
    try {
      const data = await fetchProductReviews(productId);
      setReviewsData(data);
    } catch {
      setReviewsData(null);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  const handleUpdateQty = useCallback(
    async (productId: number, quantity: number) => {
      if (!accessToken) {
        setAuthError("Sign in to update your cart.");
        setLoginOpen(true);
        return;
      }
      const res = await confirmCartAction({
        session_id: sessionId,
        action: "update",
        product_id: productId,
        quantity,
      }, accessToken);
      setCart(res.cart_state);
    },
    [sessionId, accessToken],
  );

  const handleRemoveItem = useCallback(
    async (productId: number) => {
      if (!accessToken) {
        setAuthError("Sign in to change your cart.");
        setLoginOpen(true);
        return;
      }
      const res = await confirmCartAction({
        session_id: sessionId,
        action: "remove",
        product_id: productId,
      }, accessToken);
      setCart(res.cart_state);
    },
    [sessionId, accessToken],
  );

  const handleCheckout = useCallback(async () => {
    if (!accessToken) {
      setAuthError("Sign in to confirm checkout.");
      setLoginOpen(true);
      return { message: "Sign in to confirm checkout." };
    }
    const res = await confirmCartAction({
      session_id: sessionId,
      action: "checkout",
    }, accessToken);
    setCart(res.cart_state);
    showToast(res.message);
    return { message: res.message, order_ids: res.order_ids };
  }, [sessionId, showToast, accessToken]);

  const handleStageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim()) return;
    handleSendChat(promptInput);
    setPromptInput("");
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredSidebarGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return SIDEBAR_GROUPS;
    return SIDEBAR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (it) => it.label.toLowerCase().includes(q) || it.prompt.toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarSearch]);

  if (viewMode === "cover") {
    return (
      <>
        <CoverPage
          userEmail={authUser?.email ?? null}
          onSignIn={() => {
            setAuthError(null);
            setLoginOpen(true);
          }}
          onEnterWorkspace={() => setViewMode("workspace")}
        />
        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          onAuthenticated={() => {
            setAuthError(null);
            setLoginOpen(false);
            setViewMode("workspace");
            showToast("Signed in successfully");
          }}
          onContinueAsGuest={() => {
            setLoginOpen(false);
            setViewMode("workspace");
          }}
          externalError={authError}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* 1. Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
          <button
            onClick={() => setViewMode("cover")}
            className="flex items-center gap-2.5 text-left"
            title="Back to Cover Page"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-gradient-to-br from-violet-600/30 via-fuchsia-600/20 to-cyan-500/20">
              <Sparkles className="h-4 w-4 text-fuchsia-300" />
            </span>
            <span className="text-base font-semibold tracking-tight text-white">
              Intelligent <span className="text-fuchsia-300">Cart</span>
            </span>
          </button>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
            <a href="#workspace" className="transition hover:text-white">
              Shop
            </a>
            <a href="#catalog" className="transition hover:text-white">
              Catalog
            </a>
            <button
              onClick={() => handleOpenReviews(products[0]?.id ?? 1)}
              className="transition hover:text-white"
            >
              Reviews
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="transition hover:text-white"
            >
              Cart
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            {authUser ? (
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] py-1 pl-1.5 pr-3">
                {authUser.picture ? (
                  <img
                    src={authUser.picture}
                    alt={authUser.name}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-[11px] font-bold">
                    {authUser.email[0].toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[140px] truncate text-xs text-slate-200 sm:inline">
                  {authUser.email}
                </span>
                <button
                  onClick={handleSignOut}
                  className="ml-1 rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setAuthError(null);
                  setLoginOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
              >
                <Mail className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign in</span>
                <span className="sm:hidden">Sign in</span>
              </button>
            )}

            <button
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-4 py-1.5 text-xs font-semibold text-white transition hover:border-fuchsia-400/50 hover:bg-violet-500/15"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-fuchsia-300" />
              <span className="hidden sm:inline">Open Cart</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-1.5 text-[11px] font-bold text-white">
                {cart.total_items}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section + Framed Workspace */}
      <main id="top" className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            {authUser
              ? `Verified Supabase Session · ${authUser.email}`
              : "Guest Read-Only Mode · Sign in to confirm cart actions"}
          </div>
          <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl">
            AI Shopping Agent for Smart Carts
            <span className="mt-1 block bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent">
              Search Faster, Compare Smarter, Checkout Better
            </span>
          </h1>
        </div>

        {/* 3. Framed Workspace Container with Signature Radial Aura */}
        <section id="workspace" className="relative mt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 -top-10 bottom-8 rounded-[36px] workspace-aura animate-aura-breathe"
          />

          <div className="obsidian-frame relative flex min-h-[540px] flex-col overflow-hidden rounded-3xl lg:flex-row">
            {/* Left Sidebar */}
            {sidebarOpen && (
              <aside className="flex w-full shrink-0 flex-col border-b border-white/[0.08] bg-[#0B0B10]/90 p-4 lg:w-72 lg:border-b-0 lg:border-r">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setMessages([]);
                      setActiveHistoryId(null);
                    }}
                    className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-violet-400/40 hover:bg-violet-500/15 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5 text-fuchsia-300" />
                    New Session
                  </button>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-400 transition hover:text-white"
                    aria-label="Collapse sidebar"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </button>
                </div>

                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={sidebarSearch}
                    onChange={(e) => setSidebarSearch(e.target.value)}
                    placeholder="Search history..."
                    className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 outline-none transition focus:border-violet-400/50"
                  />
                </div>

                <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
                  {filteredSidebarGroups.map((group) => {
                    const isCollapsed = !!collapsedGroups[group.id];
                    return (
                      <div key={group.id}>
                        <button
                          onClick={() => toggleGroup(group.id)}
                          className="flex w-full items-center justify-between px-1 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 transition hover:text-slate-200"
                        >
                          <span>{group.title}</span>
                          {isCollapsed ? (
                            <ChevronRight className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {!isCollapsed && (
                          <div className="mt-1 space-y-1">
                            {group.items.map((item) => {
                              const active = activeHistoryId === item.id;
                              return (
                                <button
                                  key={item.id}
                                  onClick={() => {
                                    setActiveHistoryId(item.id);
                                    handleSendChat(item.prompt);
                                  }}
                                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                                    active
                                      ? "border border-violet-400/40 bg-violet-500/15 text-white shadow-sm shadow-violet-600/20"
                                      : "border border-transparent text-slate-300 hover:border-white/10 hover:bg-white/[0.04] hover:text-white"
                                  }`}
                                >
                                  <Clock className="h-3.5 w-3.5 shrink-0 text-violet-400/70" />
                                  <span className="truncate">{item.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </aside>
            )}

            {/* Main Stage */}
            <div className="flex flex-1 flex-col justify-between bg-[#12101D]/60 p-5 sm:p-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {!sidebarOpen && (
                    <button
                      onClick={() => setSidebarOpen(true)}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-violet-400/40 hover:text-white"
                      aria-label="Open sidebar"
                    >
                      <PanelLeftOpen className="h-4 w-4" />
                    </button>
                  )}
                  <span className="text-xs font-medium text-slate-400">
                    {authUser ? authUser.email : "Guest Session (Read-Only)"}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  DB Grounded
                </span>
              </div>

              <div className="my-6 flex-1 space-y-4 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <div className="flex h-full min-h-[270px] flex-col items-center justify-center text-center">
                    <IridescentRibbonEmblem />
                    <h2 className="mt-4 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                      How can I optimize your cart today?
                    </h2>
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">
                      Search verified products, compare untrusted-safe customer
                      reviews, or generate an explicit Confirm / Cancel cart
                      approval card.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col gap-2.5 ${
                        msg.role === "user" ? "items-end" : "items-start"
                      }`}
                    >
                      {msg.role === "assistant" &&
                        msg.tool_steps &&
                        msg.tool_steps.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.tool_steps.map((step, idx) => (
                              <span
                                key={`${msg.id}-step-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                                {step.label}
                              </span>
                            ))}
                          </div>
                        )}

                      <div
                        className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-900/40"
                            : "border border-white/10 bg-[#0B0B10]/90 text-slate-100"
                        }`}
                      >
                        {msg.content.replace(/\*\*/g, "")}
                      </div>

                      {msg.role === "assistant" &&
                        msg.products &&
                        msg.products.length > 0 && (
                          <div className="grid w-full gap-2.5 sm:grid-cols-2">
                            {msg.products.slice(0, 4).map((prod) => {
                              const img = resolveImageUrl(prod.image_url);
                              return (
                                <div
                                  key={`${msg.id}-prod-${prod.id}`}
                                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0B0B10]/85 p-3 transition hover:border-fuchsia-400/35"
                                >
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/60">
                                    {img ? (
                                      <img
                                        src={img}
                                        alt={prod.name}
                                        className="h-full w-full object-contain p-1"
                                      />
                                    ) : (
                                      <Sparkles className="h-5 w-5 text-violet-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-xs font-semibold text-white">
                                      {prod.name}
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                                      <span className="font-semibold text-fuchsia-300">
                                        ${prod.price.toFixed(2)}
                                      </span>
                                      <button
                                        onClick={() => handleOpenReviews(prod.id)}
                                        className="inline-flex items-center gap-0.5 text-amber-300 hover:underline"
                                      >
                                        <Star className="h-3 w-3 fill-amber-300" />
                                        {prod.average_rating.toFixed(1)}
                                      </button>
                                      <span className="truncate">{prod.sku}</span>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => handleQuickAdd(prod)}
                                    className="shrink-0 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-fuchsia-600"
                                  >
                                    Add
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      {msg.role === "assistant" && msg.pending_action && (
                        <div className="w-full max-w-md rounded-2xl border border-fuchsia-400/35 bg-gradient-to-br from-[#1A132D] to-[#0B0B10] p-4 shadow-xl shadow-violet-950/50">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Action Approval Required
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                              {msg.pending_action.sku}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-white">
                            {msg.pending_action.name}
                          </p>
                          <div className="mt-1 flex items-center justify-between text-xs text-slate-300">
                            <span>Qty: {msg.pending_action.quantity}</span>
                            <span className="text-sm font-bold text-cyan-300">
                              ${msg.pending_action.subtotal.toFixed(2)}
                            </span>
                          </div>

                          {msg.action_status === "confirmed" ? (
                            <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300">
                              <CheckCircle2 className="h-4 w-4" />
                              Confirmed and synced to cart.
                            </div>
                          ) : msg.action_status === "cancelled" ? (
                            <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300">
                              <XCircle className="h-4 w-4" />
                              Cancelled — no changes made.
                            </div>
                          ) : (
                            <div className="mt-3 flex gap-2">
                              <button
                                disabled={busyActionId === msg.id}
                                onClick={() =>
                                  handleConfirmPendingAction(msg.id, msg.pending_action!)
                                }
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-2 text-xs font-semibold text-white transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-60"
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
                                onClick={() => handleCancelPendingAction(msg.id)}
                                className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {chatLoading && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs text-violet-200">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Searching catalog...
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/25 bg-fuchsia-500/10 px-3 py-1 text-xs text-fuchsia-200/80">
                      Checking reviews...
                    </span>
                  </div>
                )}
              </div>

              {/* Quick-action Chips + Prompt Input */}
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {QUICK_ACTION_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      onClick={() => handleSendChat(chip.prompt)}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-fuchsia-400/45 hover:bg-violet-500/15 hover:text-white"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={handleStageSubmit}
                  className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#0B0B10]/90 p-2 transition focus-within:border-fuchsia-400/50"
                >
                  <Sparkles className="ml-2 h-4 w-4 shrink-0 text-fuchsia-300" />
                  <input
                    type="text"
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="Ask anything — e.g. 'Organic honey under $20 with 4.5+ rating'..."
                    className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder-slate-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !promptInput.trim()}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/30 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-40"
                    aria-label="Send prompt"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* Catalog & Cart Integration */}
        <section id="catalog" className="mt-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">
                DB-Verified Catalog
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Curated Pantry & Essentials
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter catalog..."
                  className="rounded-xl border border-white/10 bg-[#0B0B10] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-violet-400/50"
                />
              </div>
              <button
                onClick={() => setOrganicOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  organicOnly
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-[#0B0B10] text-slate-300 hover:border-white/25"
                }`}
              >
                <Leaf className="h-3.5 w-3.5" />
                Organic Only
              </button>
            </div>
          </div>

          <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  category === cat.id
                    ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/25"
                    : "border border-white/10 bg-[#0B0B10] text-slate-300 hover:border-white/25"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {apiError && (
            <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              {apiError}
            </div>
          )}

          {loadingProducts ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#0B0B10]"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-white/15 bg-[#0B0B10] py-14 text-center">
              <p className="text-sm font-medium text-slate-300">
                No products match your filters.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((prod) => {
                const img = resolveImageUrl(prod.image_url);
                return (
                  <article
                    key={prod.id}
                    className="obsidian-card group flex flex-col overflow-hidden rounded-2xl"
                  >
                    <div className="relative flex h-44 items-center justify-center bg-gradient-to-b from-[#161327] to-[#0B0B10] p-4">
                      {img ? (
                        <img
                          src={img}
                          alt={prod.name}
                          className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
                          <ShoppingBag className="h-8 w-8" />
                        </div>
                      )}

                      {prod.is_organic && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <Leaf className="h-2.5 w-2.5" />
                          Organic
                        </span>
                      )}

                      <button
                        onClick={() => handleOpenReviews(prod.id)}
                        className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm transition hover:border-amber-400/40"
                        title="View customer reviews"
                      >
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {prod.average_rating.toFixed(1)}
                        <span className="text-slate-400">
                          ({prod.review_count})
                        </span>
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          {prod.name}
                        </h3>
                        <span className="shrink-0 text-sm font-bold text-cyan-300">
                          ${prod.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-400">
                        {prod.description}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-slate-500">
                        <span>{prod.sku}</span>
                        <span>{prod.stock} in stock</span>
                      </div>

                      <div className="mt-3.5 flex gap-2">
                        <button
                          onClick={() => handleQuickAdd(prod)}
                          className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-2 text-xs font-semibold text-white transition hover:from-violet-500 hover:to-fuchsia-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Quick Add
                        </button>
                        <button
                          onClick={() => {
                            document
                              .getElementById("workspace")
                              ?.scrollIntoView({ behavior: "smooth" });
                            handleSendChat(
                              `Tell me about ${prod.name} (ID:${prod.id}) and check its reviews`,
                            );
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-violet-400/40 hover:bg-violet-500/15 hover:text-white"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Ask AI
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-6 text-center text-xs text-slate-500">
        Intelligent Cart · Obsidian Aura Edition · Supabase Auth
      </footer>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-fuchsia-400/35 bg-[#12101D]/95 px-5 py-2.5 text-xs font-semibold text-white shadow-xl shadow-violet-950/60 backdrop-blur-md">
          {toast}
        </div>
      )}

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onAuthenticated={() => {
          setAuthError(null);
          setLoginOpen(false);
          setViewMode("workspace");
          showToast("Signed in successfully");
        }}
        onContinueAsGuest={() => {
          setLoginOpen(false);
          setViewMode("workspace");
        }}
        externalError={authError}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={handleCheckout}
      />

      <ReviewsModal
        open={reviewsOpen}
        loading={reviewsLoading}
        data={reviewsData}
        onClose={() => setReviewsOpen(false)}
      />
    </div>
  );
}

export default App;
