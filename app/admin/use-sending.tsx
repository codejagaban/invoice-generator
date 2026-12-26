"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { SendingStatus } from "@/app/lib/admin-stats";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import { setSending } from "./actions";

/** Asks first where it matters, then changes what an account may send. */
export type ChangeSending = (
  id: string,
  name: string,
  to: SendingStatus,
  from?: SendingStatus,
) => void;

/** Render the returned dialog somewhere on the page. */
export function useSending() {
  const [busy, startSaving] = useTransition();
  const [confirm, SendingDialog] = useConfirm();

  const change: ChangeSending = async (id, name, to, from) => {
    if (to === "blocked") {
      const ok = await confirm({
        title: "Block this account?",
        description: `${name} will not be able to email invoices. They can still sign in and download PDFs. You can unblock them at any time.`,
        confirmLabel: "Block",
      });
      if (!ok) return;
    }
    if (to === "approved") {
      const ok = await confirm({
        title: "Approve this account?",
        description: `Invoices from ${name} will skip the scam check and the daily limit for new accounts. Only approve people you trust.`,
        confirmLabel: "Approve",
      });
      if (!ok) return;
    }
    const done =
      to === "blocked"
        ? "is blocked"
        : to === "approved"
          ? "is approved"
          : from === "approved"
            ? "is no longer approved"
            : "is unblocked";
    startSaving(async () => {
      const result = await setSending(id, to).catch(() => null);
      if (result?.ok) toast.success(`${name} ${done}.`);
      else toast.error("That did not save. Try again.");
    });
  };

  return { change, busy, SendingDialog };
}
