"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowClockwise,
  Bell,
  CashRegister,
  ChartBar,
  CheckCircle,
  GearSix,
  House,
  List,
  ListChecks,
  MagnifyingGlass,
  Moon,
  Package,
  Receipt,
  ShieldCheck,
  SignIn,
  SignOut,
  Sun,
  Tag,
  Users,
  X,
} from "@phosphor-icons/react";
import {
  getInitials,
  isOverdue,
  ORDER_STATUS_META,
} from "@/lib/format";
import {
  INITIAL_EXPENSES,
  INITIAL_ORDERS,
  INITIAL_SERVICES,
  INITIAL_SETTINGS,
} from "@/lib/seed";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  dbAddExpense,
  dbClearOrdersAndExpenses,
  dbCreateOrder,
  dbDeleteCustomerOrders,
  dbDeleteExpense,
  dbDeleteOrder,
  dbDeleteService,
  dbSaveSettings,
  dbUpdateCustomerOrders,
  dbUpdateOrder,
  dbUpsertService,
  fetchCloudSnapshot,
} from "@/lib/supabase/db";
import {
  ExpenseItem,
  NavSection,
  Order,
  ServiceItem,
  ShopSettings,
  UserProfile,
} from "@/lib/types";
import { OrderDetailModal } from "./ui/OrderDetailModal";
import { ReceiptModal } from "./ui/ReceiptModal";

const ViewLoadingFallback = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Memuat halaman">
    <div className="h-8 w-48 rounded-lg bg-[var(--surface)] opacity-70" />
    <div className="h-64 rounded-lg bg-[var(--surface)] opacity-70" />
  </div>
);

const viewLoaders: Record<NavSection, () => Promise<unknown>> = {
  dashboard: () => import("./views/DashboardView"),
  pos: () => import("./views/PosView"),
  orders: () => import("./views/OrdersView"),
  pickup: () => import("./views/PickupView"),
  services: () => import("./views/ServicesView"),
  customers: () => import("./views/CustomersView"),
  expenses: () => import("./views/ExpensesView"),
  reports: () => import("./views/ReportsView"),
  users: () => import("./views/UsersView"),
  settings: () => import("./views/SettingsView"),
};

const DashboardView = dynamic(
  () => import("./views/DashboardView").then((m) => m.DashboardView),
  { loading: ViewLoadingFallback }
);
const PosView = dynamic(
  () => import("./views/PosView").then((m) => m.PosView),
  { loading: ViewLoadingFallback }
);
const OrdersView = dynamic(
  () => import("./views/OrdersView").then((m) => m.OrdersView),
  { loading: ViewLoadingFallback }
);
const PickupView = dynamic(
  () => import("./views/PickupView").then((m) => m.PickupView),
  { loading: ViewLoadingFallback }
);
const ServicesView = dynamic(
  () => import("./views/ServicesView").then((m) => m.ServicesView),
  { loading: ViewLoadingFallback }
);
const CustomersView = dynamic(
  () => import("./views/CustomersView").then((m) => m.CustomersView),
  { loading: ViewLoadingFallback }
);
const ExpensesView = dynamic(
  () => import("./views/ExpensesView").then((m) => m.ExpensesView),
  { loading: ViewLoadingFallback }
);
const ReportsView = dynamic(
  () => import("./views/ReportsView").then((m) => m.ReportsView),
  { loading: ViewLoadingFallback }
);
const SettingsView = dynamic(
  () => import("./views/SettingsView").then((m) => m.SettingsView),
  { loading: ViewLoadingFallback }
);
const UsersView = dynamic(
  () => import("./views/UsersView").then((m) => m.UsersView),
  { loading: ViewLoadingFallback }
);

const VALID_NAV_SECTIONS: NavSection[] = [
  "dashboard",
  "pos",
  "orders",
  "pickup",
  "services",
  "customers",
  "expenses",
  "reports",
  "users",
  "settings",
];

const STORAGE_KEYS = {
  orders: "solbersih-orders-v1",
  services: "solbersih-services-v1",
  expenses: "solbersih-expenses-v1",
  settings: "solbersih-settings-v1",
  cloudCache: "sosa-cloud-cache-v1",
  theme: "solbersih-theme",
  bannerDismissed: "solbersih-banner-dismissed",
};

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: typeof House;
}

const NAV_GROUPS: { title: string; items: NavItemConfig[] }[] = [
  {
    title: "OPERASIONAL",
    items: [
      { id: "dashboard", label: "Dashboard", icon: House },
      { id: "pos", label: "Transaksi Baru", icon: CashRegister },
      { id: "orders", label: "Antrean Order", icon: ListChecks },
      { id: "pickup", label: "Pengambilan", icon: Package },
    ],
  },
  {
    title: "MANAJEMEN",
    items: [
      { id: "services", label: "Layanan & Harga", icon: Tag },
      { id: "customers", label: "Pelanggan", icon: Users },
      { id: "expenses", label: "Pengeluaran", icon: Receipt },
      { id: "reports", label: "Laporan", icon: ChartBar },
    ],
  },
  {
    title: "SISTEM",
    items: [
      { id: "users", label: "Manajemen User", icon: ShieldCheck },
      { id: "settings", label: "Pengaturan", icon: GearSix },
    ],
  },
];

interface PosAppShellProps {
  initialUser?: UserProfile | null;
}

export function PosAppShell({ initialUser = null }: PosAppShellProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(initialUser);
  const lastSyncRef = useRef<number>(0);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [isDark, setIsDark] = useState(true);
  const [activeNav, setActiveNav] = useState<NavSection>("dashboard");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(INITIAL_SETTINGS);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);

  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  }, []);

  const syncFromCloud = useCallback(async (showFeedback = false) => {
    setSyncing(true);
    setStorageError("");
    try {
      const snap = await fetchCloudSnapshot();
      setOrders(snap.orders);
      if (snap.services.length > 0) setServices(snap.services);
      setExpenses(snap.expenses);
      if (snap.settings) {
        setSettings((prev) => ({ ...prev, ...snap.settings }));
      }
      setCloudSynced(true);
      lastSyncRef.current = Date.now();
      try {
        localStorage.setItem(
          STORAGE_KEYS.cloudCache,
          JSON.stringify({
            orders: snap.orders,
            services: snap.services,
            expenses: snap.expenses,
            settings: snap.settings,
          })
        );
      } catch {
        // Ignore cache write quota errors (e.g. large inline photos).
      }
      if (showFeedback) showToast("Data tersinkron dengan server.");
    } catch (err) {
      setStorageError(
        err instanceof Error
          ? `Gagal sinkronisasi Supabase: ${err.message}`
          : "Gagal memuat data dari Supabase."
      );
    } finally {
      setSyncing(false);
      setHydrated(true);
    }
  }, [showToast]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      const dismissed = localStorage.getItem(STORAGE_KEYS.bannerDismissed);

      const urlMenu = new URLSearchParams(window.location.search).get("menu");
      if (urlMenu && VALID_NAV_SECTIONS.includes(urlMenu as NavSection)) {
        setActiveNav(urlMenu as NavSection);
      }

      if (dismissed === "true") setBannerVisible(false);

      const darkActive = savedTheme !== "light";
      setIsDark(darkActive);
      document.documentElement.classList.toggle("dark", darkActive);
    } catch {
      // Ignore storage failures.
    }
  }, []);

  useEffect(() => {
    const applyUserAndSync = (profile: UserProfile) => {
      setCurrentUser(profile);
      setSettings((prev) => ({
        ...prev,
        cashierName: profile.fullName,
        cashierRole: profile.role.toUpperCase(),
      }));
      const urlMenu = new URLSearchParams(window.location.search).get(
        "menu"
      ) as NavSection | null;
      if (profile.role === "teknisi") {
        setActiveNav("orders");
        window.history.replaceState(null, "", "/?menu=orders");
      } else if (
        profile.role === "kasir" &&
        urlMenu &&
        !["dashboard", "pos", "orders", "pickup", "customers"].includes(urlMenu)
      ) {
        setActiveNav("dashboard");
        window.history.replaceState(null, "", "/");
      }

      // Paint cached cloud data instantly while fetching fresh data in background.
      try {
        const cachedRaw = localStorage.getItem(STORAGE_KEYS.cloudCache);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as {
            orders?: Order[];
            services?: ServiceItem[];
            expenses?: ExpenseItem[];
            settings?: Partial<ShopSettings> | null;
          };
          if (Array.isArray(cached.orders)) setOrders(cached.orders);
          if (Array.isArray(cached.services) && cached.services.length > 0) {
            setServices(cached.services);
          }
          if (Array.isArray(cached.expenses)) setExpenses(cached.expenses);
          if (cached.settings) {
            setSettings((prev) => ({ ...prev, ...cached.settings }));
          }
          setCloudSynced(true);
          setHydrated(true);
        }
      } catch {
        // Proceed with fresh cloud fetch.
      }
      void syncFromCloud(false);
    };

    if (initialUser) {
      applyUserAndSync(initialUser);
      return;
    }

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; profile?: UserProfile | null }) => {
        if (data.authenticated && data.profile) {
          applyUserAndSync(data.profile);
        } else {
          try {
            const savedOrders = localStorage.getItem(STORAGE_KEYS.orders);
            const savedServices = localStorage.getItem(STORAGE_KEYS.services);
            const savedExpenses = localStorage.getItem(STORAGE_KEYS.expenses);
            const savedSettings = localStorage.getItem(STORAGE_KEYS.settings);
            setOrders(savedOrders ? (JSON.parse(savedOrders) as Order[]) : INITIAL_ORDERS);
            if (savedServices) setServices(JSON.parse(savedServices) as ServiceItem[]);
            setExpenses(
              savedExpenses ? (JSON.parse(savedExpenses) as ExpenseItem[]) : INITIAL_EXPENSES
            );
            if (savedSettings) {
              const parsed = JSON.parse(savedSettings) as ShopSettings;
              if (parsed.shopName === "SolBersih") parsed.shopName = "SOSA";
              setSettings(parsed);
            }
          } catch {
            setOrders(INITIAL_ORDERS);
            setExpenses(INITIAL_EXPENSES);
          } finally {
            setHydrated(true);
          }
        }
      })
      .catch(() => {
        setOrders(INITIAL_ORDERS);
        setExpenses(INITIAL_EXPENSES);
        setHydrated(true);
      });
  }, [initialUser, syncFromCloud]);

  useEffect(() => {
    if (!cloudSynced) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSyncRef.current > 30_000) {
        void syncFromCloud(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [cloudSynced, syncFromCloud]);

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
    setActiveNav("dashboard");
    showToast("Berhasil keluar dari akun.");
    router.push("/login");
    router.refresh();
  };

  const allowedNavIds = useMemo<Set<NavSection>>(() => {
    if (!currentUser || currentUser.role === "owner") {
      return new Set<NavSection>([
        "dashboard",
        "pos",
        "orders",
        "pickup",
        "services",
        "customers",
        "expenses",
        "reports",
        "users",
        "settings",
      ]);
    }
    if (currentUser.role === "kasir") {
      return new Set<NavSection>(["dashboard", "pos", "orders", "pickup", "customers"]);
    }
    return new Set<NavSection>(["orders"]);
  }, [currentUser]);

  const visibleNavGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => allowedNavIds.has(item.id)),
      })).filter((group) => group.items.length > 0),
    [allowedNavIds]
  );

  const canDeleteOrder = !currentUser || currentUser.role === "owner";

  const prefetchedRef = useRef(false);

  const preloadView = useCallback((section: NavSection) => {
    const loader = viewLoaders[section];
    if (loader) {
      void loader();
    }
  }, []);

  // Silently preload all allowed screen chunks after initial paint so menu clicks feel instant.
  useEffect(() => {
    if (!hydrated || prefetchedRef.current) return;
    prefetchedRef.current = true;
    const warm = () => {
      allowedNavIds.forEach((section) => {
        if (section !== activeNav) {
          void viewLoaders[section]();
        }
      });
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(warm, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warm, 300);
    return () => window.clearTimeout(timer);
  }, [hydrated, allowedNavIds, activeNav]);

  // Keep instant cloud cache in sync on every optimistic edit so refresh renders in 0ms.
  useEffect(() => {
    if (!hydrated || !cloudSynced) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEYS.cloudCache,
          JSON.stringify({ orders, services, expenses, settings })
        );
      } catch {
        // Ignore quota errors on large inline photos.
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [hydrated, cloudSynced, orders, services, expenses, settings]);

  useEffect(() => {
    if (!hydrated || cloudSynced || currentUser) return;
    try {
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
      localStorage.setItem(STORAGE_KEYS.services, JSON.stringify(services));
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      setStorageError("Gagal menyimpan perubahan ke penyimpanan lokal browser.");
    }
  }, [hydrated, cloudSynced, currentUser, orders, services, expenses, settings]);

  useEffect(() => {
    if (!drawerOpen && !notifOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
          menuTriggerRef.current?.focus();
        }
        if (notifOpen) setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, notifOpen]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next ? "dark" : "light");
    } catch {
      // ignore storage failure for theme preference
    }
  };

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setDrawerOpen(false);
    setNotifOpen(false);
    if (typeof window !== "undefined") {
      const nextUrl = section === "dashboard" ? "/" : `/?menu=${section}`;
      window.history.replaceState(null, "", nextUrl);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const handleCreateOrder = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setReceiptOrderId(order.id);
    handleNavigate("orders");
    if (cloudSynced) {
      dbCreateOrder(order, currentUser?.id)
        .then(() => showToast(`Order ${order.invoiceNo} tersimpan di server.`))
        .catch((err) => {
          showToast(
            err instanceof Error ? err.message : "Gagal menyimpan order ke server."
          );
          void syncFromCloud(false);
        });
    } else {
      showToast(`Order ${order.invoiceNo} berhasil disimpan.`);
    }
  };

  const handleUpdateOrder = (orderId: string, patch: Partial<Order>) => {
    setOrders((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, ...patch } : order))
    );
    if (cloudSynced) {
      dbUpdateOrder(orderId, patch)
        .then(() => showToast("Perubahan order tersimpan di server."))
        .catch((err) => {
          showToast(err instanceof Error ? err.message : "Gagal update order.");
          void syncFromCloud(false);
        });
    } else {
      showToast("Perubahan order disimpan.");
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((order) => order.id !== orderId));
    if (cloudSynced) {
      dbDeleteOrder(orderId)
        .then(() => showToast("Order dihapus dari server."))
        .catch((err) => {
          showToast(err instanceof Error ? err.message : "Gagal menghapus order.");
          void syncFromCloud(false);
        });
    } else {
      showToast("Order dihapus.");
    }
  };

  const handleAdvanceStatus = (order: Order) => {
    const nextStatus = ORDER_STATUS_META[order.status].next;
    if (!nextStatus) return;
    const patch: Partial<Order> = { status: nextStatus };
    if (nextStatus === "selesai") {
      patch.completedAt = new Date().toISOString();
    }
    handleUpdateOrder(order.id, patch);
    showToast(
      `${order.invoiceNo} dipindahkan ke ${ORDER_STATUS_META[nextStatus].label}.`
    );
  };

  const handleSettleAndComplete = (order: Order) => {
    handleUpdateOrder(order.id, {
      paidAmount: order.totalAmount,
      paymentStatus: "lunas",
      status: "selesai",
      completedAt: new Date().toISOString(),
    });
    showToast(`${order.invoiceNo} lunas & diserahkan.`);
  };

  const notifications = useMemo(() => {
    const list: { id: string; order: Order; type: "late" | "ready"; text: string }[] = [];
    orders.forEach((order) => {
      if (isOverdue(order)) {
        list.push({
          id: `late-${order.id}`,
          order,
          type: "late",
          text: `${order.customerName} (${order.invoiceNo}) melewati deadline.`,
        });
      } else if (order.status === "siap_diambil") {
        list.push({
          id: `ready-${order.id}`,
          order,
          type: "ready",
          text: `${order.customerName} (${order.invoiceNo}) siap diambil.`,
        });
      }
    });
    return list;
  }, [orders]);

  const activeOrderCount = useMemo(
    () => orders.filter((order) => order.status !== "selesai").length,
    [orders]
  );
  const readyCount = useMemo(
    () => orders.filter((order) => order.status === "siap_diambil").length,
    [orders]
  );

  const selectedOrder =
    orders.find((order) => order.id === selectedOrderId) ?? null;
  const receiptOrder =
    orders.find((order) => order.id === receiptOrderId) ?? null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[var(--surface)]">
      <div className="flex h-[96px] items-center justify-between border-b border-[var(--line-subtle)] px-5">
        <button
          type="button"
          onClick={() => handleNavigate("dashboard")}
          aria-label="Ke Dashboard SOSA"
          className="flex flex-1 items-center justify-center rounded-lg py-1 focus-visible:outline-offset-4 lg:justify-start"
        >
          <img
            src="/sosa-logo.png"
            alt="Logo SOSA Spa too clean"
            width={72}
            height={77}
            className="h-[74px] w-auto object-contain dark:brightness-150 dark:saturate-125"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            menuTriggerRef.current?.focus();
          }}
          aria-label="Tutup navigasi"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] lg:hidden"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4">
        {visibleNavGroups.map((group, groupIdx) => (
          <div
            key={group.title}
            className={
              groupIdx > 0 ? "mt-5 border-t border-[var(--line-subtle)] pt-5" : ""
            }
          >
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                const badgeCount =
                  item.id === "orders"
                    ? activeOrderCount
                    : item.id === "pickup"
                    ? readyCount
                    : 0;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      onMouseEnter={() => preloadView(item.id)}
                      onFocus={() => preloadView(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 text-sm ${
                        isActive
                          ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/90 dark:text-blue-400"
                          : "font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-strong)]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          size={19}
                          weight={isActive ? "fill" : "regular"}
                          aria-hidden="true"
                        />
                        {item.label}
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.id === "pickup"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--canvas)] lg:grid lg:grid-cols-[16rem_1fr]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden border-r border-[var(--line-subtle)] lg:sticky lg:top-0 lg:block lg:h-dvh">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over navigation drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi aplikasi"
        >
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => {
              setDrawerOpen(false);
              menuTriggerRef.current?.focus();
            }}
          />
          <div className="relative h-full w-64 max-w-[82vw] border-r border-[var(--line-subtle)] shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        {/* Sticky Topbar matching HumDash */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b border-[var(--line-subtle)] bg-[var(--canvas)]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--line-subtle)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] lg:hidden"
            >
              <List size={20} aria-hidden="true" />
            </button>

            <div className="relative hidden w-full max-w-md md:block">
              <MagnifyingGlass
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <label htmlFor="global-search" className="sr-only">
                Cari nota, pelanggan, atau merek sepatu
              </label>
              <input
                id="global-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Cari nota, pelanggan, atau sepatu..."
                className="h-11 w-full rounded-full border border-[var(--line-subtle)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {cloudSynced && (
            <button
              type="button"
              onClick={() => void syncFromCloud(true)}
              disabled={syncing}
              aria-label="Sinkronkan data dari server"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
            >
              <ArrowClockwise
                size={20}
                className={syncing ? "animate-spin" : ""}
                aria-hidden="true"
              />
            </button>
          )}

          <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={`Notifikasi (${notifications.length})`}
                aria-expanded={notifOpen}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <Bell size={20} aria-hidden="true" />
                {notifications.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-lg border border-[var(--line-subtle)] bg-[var(--surface)] shadow-xl">
                  <div className="border-b border-[var(--line-subtle)] px-4 py-3">
                    <p className="text-sm font-bold text-[var(--text-strong)]">
                      Perlu Perhatian ({notifications.length})
                    </p>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                      Tidak ada order terlambat atau menunggu diambil.
                    </p>
                  ) : (
                    <ul className="max-h-72 divide-y divide-[var(--line-subtle)] overflow-y-auto">
                      {notifications.map((note) => (
                        <li key={note.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(note.order.id);
                              setNotifOpen(false);
                            }}
                            className="w-full px-4 py-3 text-left text-xs hover:bg-[var(--surface-hover)]"
                          >
                            <span
                              className={`font-semibold ${
                                note.type === "late"
                                  ? "text-red-700 dark:text-red-400"
                                  : "text-emerald-700 dark:text-emerald-400"
                              }`}
                            >
                              {note.type === "late" ? "Terlambat" : "Siap Diambil"}
                            </span>
                            <p className="mt-0.5 text-[var(--text-primary)]">
                              {note.text}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            >
              {isDark ? (
                <Sun size={20} aria-hidden="true" />
              ) : (
                <Moon size={20} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                currentUser ? handleNavigate("settings") : router.push("/login")
              }
              className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2 hover:bg-[var(--surface-hover)]"
              aria-label={currentUser ? "Profil pengguna" : "Masuk ke akun"}
            >
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-purple-600 text-xs font-bold text-white"
              >
                {getInitials(currentUser?.fullName ?? settings.cashierName)}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-sm font-semibold leading-tight text-[var(--text-strong)]">
                  {currentUser?.fullName ?? settings.cashierName}
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  {currentUser
                    ? currentUser.role.toUpperCase()
                    : settings.cashierRole}
                </span>
              </span>
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-red-600 dark:hover:text-red-400"
              >
                <SignOut size={20} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--line-subtle)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <SignIn size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Masuk</span>
              </button>
            )}
          </div>
        </header>

        <main
          id="main-content"
          className="flex-1 px-4 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8"
        >
          {/* Mobile search input */}
          <div className="relative mb-4 md:hidden">
            <MagnifyingGlass
              size={18}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <label htmlFor="mobile-search" className="sr-only">
              Cari nota, pelanggan, atau merek sepatu
            </label>
            <input
              id="mobile-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari nota, pelanggan, atau sepatu..."
              className="h-11 w-full rounded-full border border-[var(--line-subtle)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          {bannerVisible && !cloudSynced && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-900 dark:border-blue-900/70 dark:bg-blue-950/50 dark:text-blue-200">
              <p>
                Data awal adalah <strong>data contoh</strong> untuk simulasi preview.
                Perubahan order, layanan, dan pengaturan tersimpan lokal di browser ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBannerVisible(false);
                  try {
                    localStorage.setItem(STORAGE_KEYS.bannerDismissed, "true");
                  } catch {
                    // ignore
                  }
                }}
                aria-label="Tutup pemberitahuan data contoh"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/60"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {storageError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
            >
              {storageError}
            </div>
          )}

          {!hydrated ? (
            <div className="space-y-4" aria-busy="true" aria-label="Memuat data kasir">
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-lg bg-[var(--surface)] opacity-70"
                  />
                ))}
              </div>
              <div className="h-72 rounded-lg bg-[var(--surface)] opacity-70" />
            </div>
          ) : activeNav === "dashboard" ? (
            <DashboardView
              orders={orders}
              services={services}
              expenses={expenses}
              searchQuery={searchQuery}
              isDark={isDark}
              onNewOrder={() => handleNavigate("pos")}
              onOpenOrder={(order) => setSelectedOrderId(order.id)}
              onAdvanceStatus={handleAdvanceStatus}
              onNavigate={(target) => handleNavigate(target)}
            />
          ) : activeNav === "pos" ? (
            <PosView
              existingOrders={orders}
              services={services}
              onCreateOrder={handleCreateOrder}
            />
          ) : activeNav === "orders" ? (
            <OrdersView
              orders={orders}
              searchQuery={searchQuery}
              onOpenOrder={(order) => setSelectedOrderId(order.id)}
              onAdvanceStatus={handleAdvanceStatus}
              onOpenReceipt={(order) => setReceiptOrderId(order.id)}
              onDeleteOrder={
                canDeleteOrder
                  ? handleDeleteOrder
                  : () => showToast("Hanya akun Owner yang dapat menghapus order.")
              }
              onNewOrder={() => handleNavigate("pos")}
            />
          ) : activeNav === "pickup" ? (
            <PickupView
              orders={orders}
              settings={settings}
              searchQuery={searchQuery}
              onOpenOrder={(order) => setSelectedOrderId(order.id)}
              onSettleAndComplete={handleSettleAndComplete}
              onOpenReceipt={(order) => setReceiptOrderId(order.id)}
            />
          ) : activeNav === "services" ? (
            <ServicesView
              services={services}
              onAddService={(service) => {
                setServices((prev) => [...prev, service]);
                if (cloudSynced) {
                  dbUpsertService(service)
                    .then(() => showToast(`Layanan "${service.name}" tersimpan.`))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal tambah layanan.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast(`Layanan "${service.name}" ditambahkan.`);
                }
              }}
              onUpdateService={(updated) => {
                setServices((prev) =>
                  prev.map((srv) => (srv.id === updated.id ? updated : srv))
                );
                if (cloudSynced) {
                  dbUpsertService(updated)
                    .then(() => showToast(`Layanan "${updated.name}" diperbarui.`))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal update layanan.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast(`Layanan "${updated.name}" diperbarui.`);
                }
              }}
              onToggleService={(id) => {
                const target = services.find((srv) => srv.id === id);
                if (!target) return;
                const toggled = { ...target, active: !target.active };
                setServices((prev) =>
                  prev.map((srv) => (srv.id === id ? toggled : srv))
                );
                if (cloudSynced) {
                  dbUpsertService(toggled).catch((err) => {
                    showToast(err instanceof Error ? err.message : "Gagal update status.");
                    void syncFromCloud(false);
                  });
                }
              }}
              onDeleteService={(id) => {
                setServices((prev) => prev.filter((srv) => srv.id !== id));
                if (cloudSynced) {
                  dbDeleteService(id)
                    .then(() => showToast("Layanan dihapus dari server."))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal hapus layanan.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast("Layanan dihapus.");
                }
              }}
            />
          ) : activeNav === "customers" ? (
            <CustomersView
              orders={orders}
              searchQuery={searchQuery}
              canDelete={canDeleteOrder}
              onUpdateCustomer={(oldKey, next) => {
                const affectedIds = orders
                  .filter(
                    (order) =>
                      `${order.customerName
                        .trim()
                        .toLowerCase()}|${order.customerPhone.trim()}` === oldKey
                  )
                  .map((order) => order.id);
                setOrders((prev) =>
                  prev.map((order) => {
                    if (!affectedIds.includes(order.id)) return order;
                    return {
                      ...order,
                      customerName: next.name,
                      customerPhone: next.phone,
                    };
                  })
                );
                if (cloudSynced) {
                  dbUpdateCustomerOrders(affectedIds, next)
                    .then(() => showToast(`Data pelanggan "${next.name}" diperbarui.`))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal update pelanggan.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast(`Data pelanggan "${next.name}" diperbarui.`);
                }
              }}
              onDeleteCustomer={(customerKey) => {
                const affectedIds = orders
                  .filter(
                    (order) =>
                      `${order.customerName
                        .trim()
                        .toLowerCase()}|${order.customerPhone.trim()}` ===
                      customerKey
                  )
                  .map((order) => order.id);
                setOrders((prev) =>
                  prev.filter((order) => !affectedIds.includes(order.id))
                );
                if (cloudSynced) {
                  dbDeleteCustomerOrders(affectedIds)
                    .then(() =>
                      showToast("Data pelanggan dan riwayat order terkait dihapus.")
                    )
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal hapus pelanggan.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast("Data pelanggan dan riwayat order terkait dihapus.");
                }
              }}
            />
          ) : activeNav === "expenses" ? (
            <ExpensesView
              expenses={expenses}
              onAddExpense={(item) => {
                setExpenses((prev) => [item, ...prev]);
                if (cloudSynced) {
                  dbAddExpense(item, currentUser?.id)
                    .then(() => showToast("Pengeluaran tersimpan di server."))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal simpan pengeluaran.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast("Pengeluaran dicatat.");
                }
              }}
              onDeleteExpense={(id) => {
                setExpenses((prev) => prev.filter((item) => item.id !== id));
                if (cloudSynced) {
                  dbDeleteExpense(id)
                    .then(() => showToast("Pengeluaran dihapus dari server."))
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal hapus pengeluaran.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast("Pengeluaran dihapus.");
                }
              }}
            />
          ) : activeNav === "reports" ? (
            <ReportsView orders={orders} expenses={expenses} />
          ) : activeNav === "users" ? (
            <UsersView
              currentUser={currentUser}
              onLoginClick={() => router.push("/login")}
            />
          ) : (
            <SettingsView
              settings={settings}
              onSave={(next) => {
                setSettings(next);
                if (cloudSynced) {
                  dbSaveSettings(next)
                    .then(() =>
                      showToast("Pengaturan toko tersinkron ke semua perangkat.")
                    )
                    .catch((err) => {
                      showToast(
                        err instanceof Error
                          ? err.message
                          : "Gagal menyimpan pengaturan ke server."
                      );
                    });
                } else {
                  showToast("Pengaturan toko disimpan.");
                }
              }}
              onResetDemo={() => {
                if (cloudSynced) {
                  showToast("Mode database aktif: ubah data langsung dari menu terkait.");
                  return;
                }
                setOrders(INITIAL_ORDERS);
                setServices(INITIAL_SERVICES);
                setExpenses(INITIAL_EXPENSES);
                setSettings(INITIAL_SETTINGS);
                showToast("Data contoh dimuat ulang.");
              }}
              onClearAll={() => {
                setOrders([]);
                setExpenses([]);
                if (cloudSynced) {
                  dbClearOrdersAndExpenses()
                    .then(() =>
                      showToast("Semua order & pengeluaran dikosongkan di server.")
                    )
                    .catch((err) => {
                      showToast(err instanceof Error ? err.message : "Gagal mengosongkan data.");
                      void syncFromCloud(false);
                    });
                } else {
                  showToast("Semua order & pengeluaran dikosongkan.");
                }
              }}
            />
          )}
        </main>

        <footer className="hidden items-center justify-end border-t border-[var(--line-subtle)] px-8 py-4 text-xs text-[var(--text-muted)] lg:flex">
          <a
            href="/api/health"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Cek API Endpoint (/api/health)
          </a>
        </footer>
      </div>

      {/* Compact mobile bottom nav for 4 primary cashier destinations */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--line-subtle)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {(
          [
            { id: "dashboard", label: "Home", icon: House },
            { id: "pos", label: "Kasir", icon: CashRegister },
            { id: "orders", label: "Antrean", icon: ListChecks },
            { id: "pickup", label: "Ambil", icon: Package },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              onPointerDown={() => preloadView(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-[var(--text-muted)]"
              }`}
            >
              <Icon
                size={20}
                weight={active ? "fill" : "regular"}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <OrderDetailModal
        order={selectedOrder}
        settings={settings}
        onClose={() => setSelectedOrderId(null)}
        onUpdate={handleUpdateOrder}
        onDelete={handleDeleteOrder}
        onOpenReceipt={(order) => setReceiptOrderId(order.id)}
      />

      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrderId(null)}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg lg:bottom-6 dark:bg-gray-100 dark:text-gray-900"
        >
          <CheckCircle size={18} className="text-emerald-400 dark:text-emerald-600" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
