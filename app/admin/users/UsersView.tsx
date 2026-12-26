"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AdminUserRow } from "@/app/lib/admin-users";
import { cn } from "@/app/lib/utils";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/app/components/ui/input-group";
import CustomerTile from "@/app/components/shared/CustomerTile";
import { Search } from "@/app/components/shared/icons";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import Segmented from "@/app/components/shared/Segmented";
import { useSending } from "../use-sending";

const ROWS = 25;

const FILTERS = [
  { value: "all", label: "All", keep: () => true },
  { value: "active", label: "Active", keep: (u: AdminUserRow) => u.active },
  {
    value: "approved",
    label: "Approved",
    keep: (u: AdminUserRow) => u.sending === "approved",
  },
  {
    value: "blocked",
    label: "Blocked",
    keep: (u: AdminUserRow) => u.sending === "blocked",
  },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

const EMPTY: Record<Filter, string> = {
  all: "Nobody has signed up yet.",
  active: "Nobody made an invoice in the last 30 days.",
  approved: "Nobody is approved.",
  blocked: "Nobody is blocked.",
};

const HEAD = "px-3 py-2.5 font-normal";
const CELL = "whitespace-nowrap px-3 py-3 text-(--muted)";

export default function UsersView({
  users,
  total,
}: {
  users: AdminUserRow[];
  total: number;
}) {
  const { change, busy, SendingDialog } = useSending();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const text = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const { keep } = FILTERS.find((option) => option.value === filter)!;
    return users.filter(
      (user) =>
        keep(user) &&
        `${user.name} ${user.email}`.toLowerCase().includes(text),
    );
  }, [users, filter, text]);

  return (
    <Page>
      <PageHeader
        title="Users"
        description={
          users.length < total
            ? `Newest ${users.length.toLocaleString("en-GB")} of ${total.toLocaleString("en-GB")}`
            : `${total.toLocaleString("en-GB")} in total, newest first`
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Which users to show"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map(({ value, label }) => ({ value, label }))}
          stretch
          className="max-sm:w-full"
        />
        <InputGroup className="h-[38px] w-[260px] rounded-full max-sm:w-full">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users"
            aria-label="Search users by name or email"
          />
        </InputGroup>
      </div>

      <section className={cn(SURFACE, "overflow-hidden")}>
        <table className="w-full table-fixed border-collapse text-sm">
          <thead>
            <tr className="border-b border-(--border) text-left text-[0.8125rem] text-(--muted)">
              <th className={cn(HEAD, "pl-4 sm:pl-6")}>User</th>
              <th className={cn(HEAD, "w-[124px] max-lg:hidden")}>Joined</th>
              <th className={cn(HEAD, "w-[132px] max-md:hidden")}>
                Last active
              </th>
              <th className={cn(HEAD, "w-[84px] text-right")}>Invoices</th>
              <th className={cn(HEAD, "w-[84px] text-right max-md:hidden")}>
                Emails
              </th>
              <th className={cn(HEAD, "w-[104px] pr-4 sm:w-[124px] sm:pr-6")}>
                <span className="sr-only">Email sending</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {matches.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-(--muted)"
                >
                  {text ? "No users match your search." : EMPTY[filter]}
                </td>
              </tr>
            )}
            {(all ? matches : matches.slice(0, ROWS)).map((user) => {
              const blocked = user.sending === "blocked";
              return (
                <tr
                  key={user.id}
                  className="relative border-b border-(--border) transition-colors duration-150 last:border-b-0 hover:bg-black/3 dark:hover:bg-white/4"
                >
                  <td className="py-3 pl-4 pr-3 sm:pl-6">
                    <div className="flex min-w-0 items-center gap-3">
                      <CustomerTile
                        name={user.name}
                        className="max-sm:hidden"
                      />
                      <div className="min-w-0">
                        <p className="flex min-w-0 items-center gap-2">
                          {/* Stretched, so the whole row opens the user */}
                          <Link
                            href={`/admin/users/${user.id}`}
                            className="truncate font-medium text-black after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-blue-600 dark:text-white"
                          >
                            {user.name}
                          </Link>
                          {(user.isAdmin || user.sending !== "normal") && (
                            <Badge variant="secondary">
                              {user.isAdmin
                                ? "Admin"
                                : blocked
                                  ? "Blocked"
                                  : "Approved"}
                            </Badge>
                          )}
                        </p>
                        <p className="truncate text-[0.8125rem] text-(--muted)">
                          {user.email}
                        </p>
                        <p className="text-[0.8125rem] text-(--muted) lg:hidden">
                          Joined {user.joined}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={cn(CELL, "max-lg:hidden")}>{user.joined}</td>
                  <td className={cn(CELL, "max-md:hidden")}>
                    {user.lastActive ?? "No invoices"}
                  </td>
                  <td
                    className={cn(
                      CELL,
                      "text-right font-medium text-black tabular-nums dark:text-white",
                    )}
                  >
                    {user.invoices.toLocaleString("en-GB")}
                  </td>
                  <td
                    className={cn(CELL, "text-right tabular-nums max-md:hidden")}
                  >
                    {user.emails.toLocaleString("en-GB")}
                  </td>
                  <td className="py-3 pr-4 text-right sm:pr-6">
                    {user.canChange && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="relative z-10"
                        disabled={busy}
                        aria-label={`${blocked ? "Unblock" : "Block"} ${user.name}`}
                        onClick={() =>
                          change(
                            user.id,
                            user.name,
                            blocked ? "normal" : "blocked",
                          )
                        }
                      >
                        {blocked ? "Unblock" : "Block"}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {matches.length > ROWS && (
          <div className="border-t border-(--border) px-4 py-3 sm:px-6">
            <Button
              variant="outline"
              aria-expanded={all}
              onClick={() => setAll((value) => !value)}
            >
              {all ? "Show fewer" : `Show all ${matches.length}`}
            </Button>
          </div>
        )}
      </section>
      <SendingDialog />
    </Page>
  );
}
