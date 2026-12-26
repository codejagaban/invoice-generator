/**
 * One person, for checking who is behind it and what they send.
 * Route: /admin/users/[id], for admins; anyone else gets a 404.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import { getAdminUser } from "@/app/lib/admin-user";
import UserView from "./UserView";

export const metadata: Metadata = {
  title: "User",
  robots: { index: false, follow: false },
};

export default async function AdminUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!isAdmin(session?.user?.id)) notFound();

  const { id } = await params;
  const user = await getAdminUser(id);
  if (!user) notFound();

  return <UserView user={user} />;
}
