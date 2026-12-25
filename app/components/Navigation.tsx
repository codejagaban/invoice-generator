"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Users,
  LayoutTemplate,
  Settings2,
  FilePlus2,
  Landmark,
  BarChart3,
  Building2,
  LogIn,
  LogOut,
  ChevronDown,
  Menu,
  X,
} from "@/app/components/shared/icons";
import CustomerTile from "@/app/components/shared/CustomerTile";
import { useDbReady } from "@/app/components/DbScopeProvider";
import { getInvoices } from "@/app/lib/storage";

type RecentInvoice = { id: string; name: string; number: string };

/** The five invoices created or edited most recently, for the sidebar. */
function useRecentInvoices(enabled: boolean, pathname: string): RecentInvoice[] {
  const dbReady = useDbReady();
  const [recent, setRecent] = useState<RecentInvoice[]>([]);

  // Re-read on each page change, so a new or edited invoice moves to the top
  useEffect(() => {
    if (!enabled || !dbReady) return;
    let cancelled = false;
    getInvoices()
      .then((invoices) => {
        if (cancelled) return;
        const stamp = (inv: (typeof invoices)[number]) =>
          inv.updatedAt || inv.createdAt || inv.date;
        setRecent(
          [...invoices]
            .sort((a, b) => stamp(b).localeCompare(stamp(a)))
            .slice(0, 5)
            .map((inv) => ({
              id: inv.id,
              name: inv.customer.name.trim() || "No name",
              number: inv.invoiceNumber,
            })),
        );
      })
      .catch(() => {
        // The sidebar works without this list
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, dbReady, pathname]);

  return recent;
}

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3, authOnly: false, group: "Workspace" },
  { href: "/invoices", label: "Invoices", icon: FileText, authOnly: false, group: "Workspace" },
  { href: "/customers", label: "Customers", icon: Users, authOnly: true, group: "Workspace" },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, authOnly: true, group: "Setup" },
  { href: "/account", label: "Accounts", icon: Landmark, authOnly: true, group: "Setup" },
  { href: "/company", label: "Companies", icon: Building2, authOnly: true, group: "Setup" },
  { href: "/settings", label: "Settings", icon: Settings2, authOnly: true, group: "Setup" },
] as const;

const SIDE_GROUPS = ["Workspace", "Setup"] as const;

const SIDE_ITEM =
  "flex w-full items-center gap-3 rounded-xl px-3 py-[7px] text-left text-sm font-medium transition-colors duration-150 active:bg-(--fill) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const SIDE_ITEM_ACTIVE = "bg-(--fill) font-semibold text-black dark:text-white";
const SIDE_ITEM_IDLE =
  "text-(--muted) hover:bg-(--fill) hover:text-black dark:hover:text-white";
const SIDE_LABEL = "mx-3 mb-1 mt-5 text-xs text-(--muted)";
const SIDE_CARD =
  "rounded-2xl border border-(--border) bg-(--background) shadow-[0_1px_2px_rgba(24,24,27,0.07)] dark:shadow-none";

export default function Navigation() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const recentInvoices = useRecentInvoices(!!session, pathname);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const navItems = NAV_ITEMS.filter((item) => !item.authOnly || !!session);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close mobile sidebar on route change
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // Hide on auth pages
  if (pathname === "/sign-in" || pathname === "/sign-up") return null;

  const user = session?.user;
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : (user?.email?.[0] ?? "U").toUpperCase();

  const LogoIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none" className="h-full w-full">
      <rect width="40" height="40" rx="10" className="fill-black dark:fill-white"/>
      <path d="M12 8h10l6 6v18a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8z" fill="none" className="stroke-white dark:stroke-black" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M22 8v6h6" fill="none" className="stroke-white dark:stroke-black" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M20 17v10M17 19.5c0-1.1.9-2 2-2h2c1.1 0 2 .9 2 2s-.9 2-2 2h-2c-1.1 0-2 .9-2 2s.9 2 2 2h2c1.1 0 2-.9 2-2" fill="none" className="stroke-white dark:stroke-black" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );

  // Top bar for home page or unauthenticated users
  if (status === "loading" || !session || pathname === "/") {
    const showGuestNav = !session && pathname !== "/";
    // The home route is theme-locked dark, so the nav goes dark + glassy there only.
    const isHome = pathname === "/";
    return (
      <>
        <header
          className={
            isHome
              ? "sticky top-0 z-50 border-b border-(--border) bg-(--shell)/80 backdrop-blur-md"
              : "border-b border-b-(--border) bg-(--surface) sticky top-0 z-50"
          }
        >
          <nav className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
            {/* Left: hamburger (mobile, non-home guest) + logo */}
            <div className="flex items-center gap-2">
              {showGuestNav && (
                <button
                  onClick={() => setMobileOpen(!mobileOpen)}
                  className="sm:hidden p-2 rounded-lg hover:bg-(--surface-raised) transition-colors"
                >
                  <Menu className="h-5 w-5 text-black dark:text-white" />
                </button>
              )}
              <Link href="/">
                <div className="h-8 w-8">{LogoIcon}</div>
              </Link>
            </div>

            {/* Center: nav links (desktop only, non-home guests) */}
            {showGuestNav && (
              <div className="hidden sm:flex items-center gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive(item.href)
                        ? "bg-(--surface-raised) text-black dark:text-white"
                        : "text-(--muted) hover:text-black dark:hover:text-white hover:bg-(--surface-raised)"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {/* Right: actions */}
            <div className="flex items-center gap-3">
              <Link
                href="/invoices/create"
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 bg-black text-white rounded-full font-medium hover:bg-gray-900 dark:bg-white dark:text-black dark:hover:bg-gray-100 transition-colors text-sm"
              >
                <FilePlus2 className="h-4 w-4" />
                New Invoice
              </Link>
              {status === "loading" ? (
                <div className="h-8 w-8 rounded-full bg-(--surface-raised) animate-pulse" />
              ) : session ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white rounded-full font-medium hover:bg-gray-900 dark:bg-white dark:text-black dark:hover:bg-gray-100 transition-colors text-sm"
                >
                  Dashboard
                </Link>
              ) : (
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-(--border) text-sm font-medium text-black dark:text-white hover:bg-(--surface-raised) transition-colors"
                >
                  <LogIn className="h-4 w-4" />
                  Sign in
                </Link>
              )}
            </div>
          </nav>
        </header>

        {/* Mobile slide-out menu for guests */}
        {showGuestNav && mobileOpen && (
          <>
            <div className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] sm:hidden" onClick={() => setMobileOpen(false)} />
            <div className="fixed top-0 left-0 z-50 h-full w-64 bg-white dark:bg-[#1a1a1a] border-r border-(--border) shadow-xl sm:hidden">
              <div className="flex items-center justify-between px-4 py-4 border-b border-(--border)">
                <Link href="/" onClick={() => setMobileOpen(false)}>
                  <div className="h-7 w-7">{LogoIcon}</div>
                </Link>
                <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg hover:bg-(--surface-raised)">
                  <X className="h-5 w-5 text-(--muted)" />
                </button>
              </div>
              <div className="px-3 py-4 space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive(item.href)
                        ? "bg-(--surface-raised) text-black dark:text-white"
                        : "text-(--muted) hover:text-black dark:hover:text-white hover:bg-(--surface-raised)"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
                <div className="pt-3 border-t border-(--border) mt-3">
                  <Link
                    href="/invoices/create"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium bg-black text-white dark:bg-white dark:text-black"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    New Invoice
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </>
    );
  }

  // Authenticated: sidebar on the gray shell, beside the page panel
  return (
    <>
      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 bg-(--shell) lg:hidden">
        <div className="flex items-center justify-between px-3 py-2.5">
          <Link href="/" className="flex items-center gap-2.5 px-1">
            <div className="h-[26px] w-[26px]">{LogoIcon}</div>
            <span className="text-[15.5px] font-semibold text-black dark:text-white">
              Invoicer
            </span>
          </Link>
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className={`grid h-[38px] w-[38px] place-items-center ${SIDE_CARD}`}
          >
            <Menu className="h-[18px] w-[18px] text-black dark:text-white" />
          </button>
        </div>
      </header>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar: one white card on the gray shell */}
      <aside
        className={`fixed left-0 top-0 z-50 h-full w-[272px] transition-transform duration-200 lg:translate-x-0 lg:p-2.5 lg:pr-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col border-(--border) bg-(--background) px-3 pb-3 pt-6 max-lg:border-r lg:w-[252px] lg:rounded-3xl lg:border">
          <div className="flex items-center justify-between px-2">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-7 w-7">{LogoIcon}</div>
              <span className="text-lg font-semibold tracking-[-0.02em] text-black dark:text-white">
                Invoicer
              </span>
            </Link>
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="rounded-lg p-1.5 lg:hidden"
            >
              <X className="h-4 w-4 text-(--muted)" />
            </button>
          </div>

          <div className="-mx-1 mt-4 flex-1 overflow-y-auto overflow-x-hidden px-1">
            {SIDE_GROUPS.map((group) => {
              const items = navItems.filter((item) => item.group === group);
              if (items.length === 0) return null;
              return (
                <nav key={group} aria-label={group}>
                  <p className={SIDE_LABEL}>{group}</p>
                  <div className="grid grid-cols-1 gap-0.5">
                    {items.map((item) => {
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`${SIDE_ITEM} ${
                            active ? SIDE_ITEM_ACTIVE : SIDE_ITEM_IDLE
                          }`}
                        >
                          <item.icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              active ? "text-blue-600 dark:text-blue-400" : ""
                            }`}
                            aria-hidden="true"
                          />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </nav>
              );
            })}

            {recentInvoices.length > 0 && (
              <nav aria-label="Recent invoices">
                <p className={SIDE_LABEL}>Recent invoices</p>
                <div className="grid grid-cols-1 gap-0.5">
                  {recentInvoices.map((inv) => {
                    const active = pathname === `/invoices/${inv.id}`;
                    return (
                      <Link
                        key={inv.id}
                        href={`/invoices/${inv.id}`}
                        aria-current={active ? "page" : undefined}
                        className={`${SIDE_ITEM} justify-between gap-2! ${
                          active ? SIDE_ITEM_ACTIVE : SIDE_ITEM_IDLE
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <CustomerTile
                            name={inv.name}
                            className="h-[22px] w-[22px] rounded-[7px] text-[0.6875rem]"
                          />
                          <span className="truncate">{inv.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-normal text-(--muted)">
                          {inv.number}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </nav>
            )}
          </div>

          {/* User */}
          <div className="relative mt-3" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen((o) => !o)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors duration-150 hover:bg-(--fill) active:bg-(--fill) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              aria-haspopup="true"
              aria-expanded={dropdownOpen}
            >
              {user?.image ? (
                <Image
                  src={user.image}
                  alt={user.name ?? "User avatar"}
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--fill) text-xs font-semibold text-black dark:text-white">
                  {initials}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-black dark:text-white">
                  {user?.name ?? "User"}
                </p>
                <p className="truncate text-xs text-(--muted)">{user?.email}</p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-(--muted)" />
            </button>

            {dropdownOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-1.5 w-full overflow-hidden rounded-2xl border border-(--border) bg-(--background) shadow-lg">
                <button
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-black transition-colors hover:bg-(--fill) dark:text-white"
                >
                  <LogOut className="h-4 w-4 text-(--muted)" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
