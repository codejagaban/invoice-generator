/**
 * Everyone who signed up.
 * Route: /admin/users, for admins; anyone else gets a 404.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/admin";
import { getAdminUsers } from "@/app/lib/admin-users";
import UsersView from "./UsersView";

export const metadata: Metadata = {
  title: "Users",
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  const session = await auth();
  if (!isAdmin(session?.user?.id)) notFound();

  return <UsersView {...await getAdminUsers()} />;
}
