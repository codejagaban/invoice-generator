"use client";

/**
 * Settings Page
 * App-wide settings like default currency, plus API key management.
 */

import IconTile from "@/app/components/shared/IconTile";
import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useDbReady } from "@/app/components/DbScopeProvider";
import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { Page, PageHeader, SURFACE } from "@/app/components/shared/Page";
import { cn } from "@/app/lib/utils";
import Input from "@/app/components/shared/Input";
import { useConfirm } from "@/app/components/shared/ConfirmDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from "@/app/components/ui/select";
import { toast } from "sonner";
import { getSettings, saveSettings } from "@/app/lib/storage";
import {
  Plus,
  Copy,
  Check,
  Globe,
  KeyRound,
} from "@/app/components/shared/icons";

import { getCurrencySymbol } from "@/app/lib/currency-symbols";

const CURRENCIES = [
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "CAD", label: "Canadian Dollar" },
  { code: "AUD", label: "Australian Dollar" },
  { code: "JPY", label: "Japanese Yen" },
  { code: "CHF", label: "Swiss Franc" },
  { code: "CNY", label: "Chinese Yuan" },
  { code: "INR", label: "Indian Rupee" },
  { code: "MXN", label: "Mexican Peso" },
  { code: "NGN", label: "Nigerian Naira" },
];

// ─── API key types ───────────────────────────────────────────────────────────

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function formatKeyDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

// ─── API Keys section ────────────────────────────────────────────────────────

function ApiKeysSection() {
  const [confirm, ConfirmDialogUI] = useConfirm();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    try {
      const res = await fetch("/api/keys");
      if (!res.ok) throw new Error("Failed to load keys");
      const json = await res.json();
      setKeys(json.keys ?? []);
    } catch {
      toast.error("Could not load API keys");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set once the request returns
    loadKeys();
  }, [loadKeys]);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Give the key a name first");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create key");
      setNewSecret(json.secret);
      setName("");
      setCopied(false);
      await loadKeys();
      toast.success("API key created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create key");
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!newSecret) return;
    try {
      await navigator.clipboard.writeText(newSecret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the key and copy it yourself.");
    }
  };

  const handleRevoke = async (key: ApiKey) => {
    const ok = await confirm({
      title: "Revoke API key",
      description: `"${key.name}" will stop working immediately. Any agent using it will lose access. This cannot be undone.`,
      variant: "danger",
      confirmLabel: "Revoke",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/keys/${key.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to revoke key");
      await loadKeys();
      toast.success("Key revoked");
    } catch {
      toast.error("Could not revoke key");
    }
  };

  const activeKeys = keys.filter((k) => !k.revokedAt);

  return (
    <section className={cn(SURFACE, "p-5 sm:p-6")}>
      <ConfirmDialogUI />
      <div className="flex items-center gap-3">
        <IconTile icon={KeyRound} tone="amber" />
        <h2 className="text-base font-medium text-black dark:text-white">
          API keys
        </h2>
      </div>
      <p className="mt-3 max-w-prose text-sm text-(--muted)">
        Let agents and scripts create and send invoices for you. Send the key as{" "}
        <code className="rounded-md bg-(--fill) px-1.5 py-0.5 font-mono text-[0.8125rem] text-black dark:text-white">
          Authorization: Bearer &lt;key&gt;
        </code>
        . See{" "}
        <a
          href="/api/v1/openapi.json"
          className="font-medium text-black underline underline-offset-4 dark:text-white"
          target="_blank"
          rel="noreferrer"
        >
          the API reference
        </a>
        .
      </p>

      {/* One-time secret reveal */}
      {newSecret && (
        <div className="mt-5 rounded-2xl bg-(--fill) p-4" role="status">
          <p className="text-sm font-medium text-black dark:text-white">
            Copy your key now. It will not be shown again.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-(--border) bg-(--background) px-3 py-2 font-mono text-[0.8125rem] text-black dark:text-white">
              {newSecret}
            </code>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopy}
              aria-label="Copy API key"
            >
              {copied ? (
                <Check data-icon="inline-start" aria-hidden="true" />
              ) : (
                <Copy data-icon="inline-start" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}

      {/* Create form */}
      <div className="-mx-1 mt-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            label="New key name"
            placeholder="Zapier bot, billing agent"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreate();
            }}
            maxLength={60}
          />
        </div>
        <div className="pb-1 pr-1">
          <Button onClick={handleCreate} disabled={creating}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            {creating ? "Creating" : "Create key"}
          </Button>
        </div>
      </div>

      {/* Key list */}
      {loading ? (
        <div className="mt-5 flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      ) : activeKeys.length === 0 ? (
        <p className="mt-5 text-sm text-(--muted)">
          No keys yet. Name one above to create it.
        </p>
      ) : (
        <ul className="mt-5 border-t border-(--border)">
          {activeKeys.map((key) => (
            <li
              key={key.id}
              className="flex items-center justify-between gap-3 border-b border-(--border) py-3 last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-black dark:text-white">
                  {key.name}
                </p>
                <p className="truncate font-mono text-[0.8125rem] text-(--muted)">
                  {key.keyPrefix}…
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <p className="text-right text-[0.8125rem] text-(--muted) max-sm:hidden">
                  Created {formatKeyDate(key.createdAt)}
                  <span className="block">
                    {key.lastUsedAt
                      ? `Last used ${formatKeyDate(key.lastUsedAt)}`
                      : "Never used"}
                  </span>
                </p>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleRevoke(key)}
                  aria-label={`Revoke ${key.name}`}
                >
                  Revoke
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const dbReady = useDbReady();
  const { status } = useSession();
  const [defaultCurrency, setDefaultCurrency] = useState("GBP");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      const settings = await getSettings();
      setDefaultCurrency(settings.defaultCurrency);
      setIsLoading(false);
    })();
  }, [dbReady]);

  const handleSave = async () => {
    setIsSaving(true);
    await saveSettings({
      defaultCurrency,
      updatedAt: new Date().toISOString(),
    });
    setIsSaving(false);
    toast.success("Settings saved");
  };

  return (
    <Page size="narrow">
      <PageHeader
        title="Settings"
        description="Defaults for new invoices, and access for scripts."
      />

      {isLoading ? (
        <div className="flex flex-col gap-4" aria-hidden="true">
          <Skeleton className="h-[150px] rounded-[22px]" />
          <Skeleton className="h-[260px] rounded-[22px]" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <section className={cn(SURFACE, "p-5 sm:p-6")}>
            <div className="flex items-center gap-3">
              <IconTile icon={Globe} tone="green" />
              <h2 className="text-base font-medium text-black dark:text-white">
                Default currency
              </h2>
            </div>
            <p className="mt-3 max-w-prose text-sm text-(--muted)">
              Filled in on new invoices. Dashboard totals are converted to it.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Select
                value={defaultCurrency}
                onValueChange={setDefaultCurrency}
              >
                <SelectTrigger
                  aria-label="Default currency"
                  className="h-10! w-64 max-sm:w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {getCurrencySymbol(c.code)} {c.label} ({c.code})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? "Saving" : "Save"}
              </Button>
            </div>
          </section>

          {/* API keys are tied to an account, so only signed-in users get them */}
          {status === "authenticated" ? (
            <ApiKeysSection />
          ) : (
            <section className={cn(SURFACE, "p-5 sm:p-6")}>
              <div className="flex items-center gap-3">
                <IconTile icon={KeyRound} tone="amber" />
                <h2 className="text-base font-medium text-black dark:text-white">
                  API keys
                </h2>
              </div>
              <p className="mt-3 max-w-prose text-sm text-(--muted)">
                Sign in to create keys that let agents and scripts create and
                send invoices for you.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
