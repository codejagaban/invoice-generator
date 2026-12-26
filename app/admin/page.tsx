/**
 * What is happening across every account.
 * Route: /admin, for the user IDs in ADMIN_USER_IDS; anyone else gets a 404.
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import {
  ADMIN_PERIODS,
  getAdminStats,
  type AdminPeriod,
} from "@/app/lib/admin-stats";
import AdminView, { AdminSkeleton } from "./AdminView";

export const metadata: Metadata = {
  title: "Platform",
  robots: { index: false, follow: false },
};

async function Stats({ period }: { period: AdminPeriod }) {
  return (
    <AdminView
      period={period}
      periods={ADMIN_PERIODS.map(({ value, label, previous }) => ({
        value,
        label,
        previous,
      }))}
      stats={await getAdminStats(period)}
    />
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  // Before anything is sent, so other people get a real 404
  const session = await auth();
  if (!isAdmin(session?.user?.id)) notFound();

  const { period: asked } = await searchParams;
  const period =
    ADMIN_PERIODS.find((option) => option.value === asked)?.value ?? "30d";

  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Stats period={period} />
    </Suspense>
  );
}
