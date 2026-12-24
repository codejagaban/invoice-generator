"use client";

/**
 * Settings Page
 * App-wide settings like default currency, plus API key management.
 */

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useDbReady } from "@/app/components/DbScopeProvider";
import Button from "@/app/components/shared/Button";
import Card from "@/app/components/shared/Card";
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
import { Save, KeyRound, Plus, Copy, Check, Trash2 } from "@/app/components/shared/icons";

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
      toast.error("Copy failed — select and copy manually");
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
    <Card>
      <ConfirmDialogUI />
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 shrink-0">
          <KeyRound className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-black dark:text-white">
            API Keys
          </h3>
          <p className="text-xs text-(--muted) mt-0.5 mb-4">
            Let agents and scripts create and send invoices on your behalf. Send
            the key as{" "}
            <code className="rounded bg-(--surface-raised) px-1 py-0.5 text-[11px]">
              Authorization: Bearer &lt;key&gt;
            </code>
            . See{" "}
            <a
              href="/api/v1/openapi.json"
              className="underline hover:text-black dark:hover:text-white"
              target="_blank"
              rel="noreferrer"
            >
              the API reference
            </a>
            .
          </p>

          {/* One-time secret reveal */}
          {newSecret && (
            <div className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/40">
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-2">
                Copy your key now — it won&apos;t be shown again.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 overflow-x-auto rounded-md bg-(--surface) border border-(--border) px-2.5 py-2 text-xs text-black dark:text-white font-mono">
                  {newSecret}
                </code>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleCopy}
                  aria-label="Copy API key"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
          )}

          {/* Create form */}
          <div className="flex items-end gap-2 mb-4">
            <div className="flex-1">
              <Input
                label="Create a new key"
                placeholder="e.g. Zapier bot, billing agent"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                }}
                maxLength={60}
              />
            </div>
            <div className="pb-1">
              <Button onClick={handleCreate} isLoading={creating}>
                <Plus className="h-4 w-4" />
                Create
              </Button>
            </div>
          </div>

          {/* Key list */}
          {loading ? (
            <p className="text-sm text-(--muted)">Loading keys…</p>
          ) : activeKeys.length === 0 ? (
            <p className="text-sm text-(--muted)">
              No active keys yet. Create one above to get started.
            </p>
          ) : (
            <ul className="divide-y divide-(--border) border border-(--border) rounded-lg">
              {activeKeys.map((key) => (
                <li
                  key={key.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-black dark:text-white truncate">
                      {key.name}
                    </p>
                    <p className="text-xs text-(--muted) font-mono truncate">
                      {key.keyPrefix}…
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-[11px] text-(--muted)">
                        Created {formatKeyDate(key.createdAt)}
                      </p>
                      <p className="text-[11px] text-(--muted)">
                        Last used {formatKeyDate(key.lastUsedAt)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRevoke(key)}
                      aria-label={`Revoke ${key.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                      Revoke
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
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
    <div className="min-h-screen bg-(--background)">
      <header className="border-b border-b-(--border) bg-(--surface)">
        <div className="mx-auto max-w-7xl px-6 py-6">
          <h1 className="text-3xl font-bold text-black dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-(--muted)">
            App preferences and defaults
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-8">
        {isLoading ? (
          <p className="text-(--muted)">Loading...</p>
        ) : (
          <div className="space-y-6">
            {/* Default Currency */}
            <Card>
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 shrink-0 text-lg font-semibold">
                  {getCurrencySymbol(defaultCurrency)}
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-black dark:text-white">
                    Default Currency
                  </h3>
                  <p className="text-xs text-(--muted) mt-0.5 mb-3">
                    Used as the default when creating new invoices and for
                    dashboard conversions.
                  </p>
                  <div className="flex items-center gap-3">
                    <Select
                      value={defaultCurrency}
                      onValueChange={setDefaultCurrency}
                    >
                      <SelectTrigger className="w-64">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent><SelectGroup>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.label} ({c.code})
                          </SelectItem>
                        ))}
                      </SelectGroup></SelectContent>
                    </Select>
                    <Button onClick={handleSave} disabled={isSaving}>
                      <Save className="h-4 w-4" />
                      {isSaving ? "Saving..." : "Save"}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>

            {/* API Keys — only for signed-in users (keys are account-scoped) */}
            {status === "authenticated" ? (
              <ApiKeysSection />
            ) : (
              <Card>
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400 shrink-0">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-black dark:text-white">
                      API Keys
                    </h3>
                    <p className="text-xs text-(--muted) mt-0.5">
                      Sign in to create API keys that let agents create and send
                      invoices on your behalf.
                    </p>
                  </div>
                </div>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
