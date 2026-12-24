"use client";

import { useCallback, useRef, useState } from "react";
import { AlertTriangle, Trash2 } from "@/app/components/shared/icons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/app/components/ui/alert-dialog";

interface ConfirmOptions {
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
}

/**
 * Hook that provides a promise-based confirm dialog.
 * Usage:
 *   const [confirm, ConfirmDialogUI] = useConfirm();
 *   const ok = await confirm({ description: "Delete this?" });
 *   if (!ok) return;
 *   // ... proceed
 *   // Render <ConfirmDialogUI /> somewhere in JSX
 */
export function useConfirm() {
  const [state, setState] = useState<{
    open: boolean;
    options: ConfirmOptions;
  }>({ open: false, options: { description: "" } });

  const resolveRef = useRef<((value: boolean) => void) | undefined>(undefined);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setState({ open: true, options });
    });
  }, []);

  // Answers once: closing after a confirm must not turn it into a cancel
  const settle = useCallback((value: boolean) => {
    resolveRef.current?.(value);
    resolveRef.current = undefined;
    setState((s) => ({ ...s, open: false }));
  }, []);

  const ConfirmDialogUI = useCallback(() => {
    const { options } = state;
    const danger = options.variant === "danger";
    const Icon = danger ? Trash2 : AlertTriangle;

    return (
      <AlertDialog
        open={state.open}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia
              className={danger ? "bg-destructive/10 text-destructive" : ""}
            >
              <Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>
              {options.title || (danger ? "Delete" : "Warning")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {options.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {options.cancelLabel || "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              variant={danger ? "destructive" : "default"}
              onClick={() => settle(true)}
            >
              {options.confirmLabel || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }, [state, settle]);

  return [confirm, ConfirmDialogUI] as const;
}
