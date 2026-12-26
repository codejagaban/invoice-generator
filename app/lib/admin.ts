/**
 * Who may open /admin: the user IDs in ADMIN_USER_IDS, separated by commas.
 * With the variable unset nobody can.
 */
export function isAdmin(userId: string | undefined): boolean {
  if (!userId) return false;
  return (process.env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .includes(userId);
}
