/**
 * One account, for checking who is behind it and what they send.
 * Route: /admin/accounts/[id], for admins; anyone else gets a 404.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import { getAdminAccount } from "@/app/lib/admin-account";
import AccountView from "./AccountView";

export const metadata: Metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};

export default async function AdminAccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!isAdmin(session?.user?.id)) notFound();

  const { id } = await params;
  const account = await getAdminAccount(id);
  if (!account) notFound();

  return <AccountView account={account} />;
}
