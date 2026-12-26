"use client";

/// <reference types="react/canary" />
import { ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Plus } from "@/app/components/shared/icons";
import Navigation, { NAV_ITEMS } from "./Navigation";
import GuestPersistenceBanner from "./GuestPersistenceBanner";
import SyncBanner from "./SyncBanner";

/** Second breadcrumb part for pages below a section. */
function subPageLabel(pathname: string): string | null {
  if (pathname === "/dashboard") return "Overview";
  if (pathname === "/invoices/create") return "New invoice";
  if (/^\/invoices\/[^/]+\/edit$/.test(pathname)) return "Edit invoice";
  if (/^\/invoices\/[^/]+$/.test(pathname)) return "Invoice";
  if (/^\/admin\/users\/[^/]+$/.test(pathname)) return "User";
  return null;
}

function TopBar({ pathname }: { pathname: string }) {
  const { data: session } = useSession();
  // The last match, since "/admin" also starts "/admin/users"
  const section = NAV_ITEMS.findLast(
    (item) =>
      pathname.startsWith(item.href) &&
      (item.group !== "Admin" || session?.user.isAdmin),
  );
  const sub = subPageLabel(pathname);
  const isEditor =
    pathname === "/invoices/create" || pathname.endsWith("/edit");

  return (
    <div className="border-b border-(--border)">
      <div className="mx-auto flex min-h-[62px] w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-7">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 text-sm text-(--muted)"
        >
          {pathname === "/docs" && (
            <span className="truncate font-medium text-black dark:text-white">
              API guide
            </span>
          )}
          {section && (
            <>
              <section.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {sub ? (
                <>
                  <Link
                    href={section.href}
                    className="hidden hover:text-black sm:inline dark:hover:text-white"
                  >
                    {section.label}
                  </Link>
                  <span className="hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate font-medium text-black dark:text-white">
                    {sub}
                  </span>
                </>
              ) : (
                <span className="truncate font-medium text-black dark:text-white">
                  {section.label}
                </span>
              )}
            </>
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {/* Pages can place their own controls here with a portal */}
          <div id="topbar-actions" className="flex items-center gap-2" />
          {!isEditor && (
            <Link
              href="/invoices/create"
              className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full bg-black px-4 text-sm font-medium text-white transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-black"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New invoice
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  const isAuthPage = ["/sign-in", "/sign-up", "/forgot-password"].includes(
    pathname,
  );
  const isHomePage = pathname === "/";
  const showSidebar = !!session && !isAuthPage && !isHomePage;

  if (showSidebar) {
    return (
      <div className="min-h-screen bg-(--shell)">
        <Navigation />
        <div className="lg:pl-[272px]">
          <div className="app-panel">
            <SyncBanner />
            <TopBar pathname={pathname} />
            {/* A new key per page makes the old page leave and the new one
                arrive: they cross-fade where the browser supports view
                transitions, and the new page simply fades in where it does
                not. The sidebar and top bar stay put. */}
            <ViewTransition
              key={pathname}
              enter="page-in"
              exit="page-out"
              update="none"
            >
              <div className="page-enter">{children}</div>
            </ViewTransition>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Navigation />
      <div>
        {status !== "loading" &&
          !session &&
          !isAuthPage &&
          !isHomePage &&
          !["/privacy", "/docs"].includes(pathname) && <GuestPersistenceBanner />}
        {session && <SyncBanner />}
        <ViewTransition
          key={pathname}
          enter="page-in"
          exit="page-out"
          update="none"
        >
          <div className="page-enter">{children}</div>
        </ViewTransition>
      </div>
    </>
  );
}
