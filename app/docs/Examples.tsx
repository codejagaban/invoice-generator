"use client";

/** The live parts of the API guide: code in a chosen language, and copying. */

import { createContext, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, Copy } from "@/app/components/shared/icons";
import Segmented from "@/app/components/shared/Segmented";
import { Button } from "@/app/components/ui/button";
import { formatCurrency, formatDate } from "@/app/lib/invoice";
import { cn } from "@/app/lib/utils";
import {
  LANGUAGES,
  writeCode,
  type ApiRequest,
  type CodeLine,
  type Language,
} from "./code";
import { highlight, type TokenKind } from "./highlight";

const TOKEN_COLORS: Record<TokenKind, string | undefined> = {
  field: "text-[#0a58ca] dark:text-[#82b8ff]",
  string: "text-[#b03a08] dark:text-[#ffb183]",
  word: "text-[#6d28d9] dark:text-[#c3a6ff]",
  call: "text-[#0b6b66] dark:text-[#6fdcd3]",
  number: "text-[#b3165c] dark:text-[#ff9cc6]",
  mark: "text-[#5b616d] dark:text-[#9ca3af]",
  placeholder: "font-semibold text-black dark:text-white",
  plain: undefined,
};

const LanguageContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
}>({ language: "curl", setLanguage: () => {} });

/** One choice of language for every example on the page. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("curl");
  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function LanguagePicker() {
  const { language, setLanguage } = useContext(LanguageContext);
  return (
    <Segmented
      value={language}
      onChange={setLanguage}
      options={LANGUAGES}
      label="Language of the examples"
    />
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the code and copy it yourself.");
    }
  };
  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={copy}
    >
      {copied ? (
        <Check data-icon="inline-start" aria-hidden="true" />
      ) : (
        <Copy data-icon="inline-start" aria-hidden="true" />
      )}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

export function CodeBlock({
  lines,
  label,
  active,
  onPoint,
  className,
}: {
  lines: CodeLine[];
  label: string;
  active?: string | null;
  onPoint?: (part: string | null) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-(--border) bg-(--background)",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 pl-4 pr-2 pt-2">
        <p className="min-w-0 truncate text-[0.8125rem] text-(--muted)">
          {label}
        </p>
        <CopyButton text={lines.map((line) => line.text).join("\n")} />
      </div>
      <pre
        // Long lines scroll sideways, so the keyboard has to be able to reach it
        tabIndex={0}
        role="region"
        aria-label={label}
        onPointerLeave={() => onPoint?.(null)}
        className="overflow-x-auto rounded-b-2xl [scrollbar-color:color-mix(in_srgb,var(--muted)_45%,transparent)_transparent] [scrollbar-width:thin] pb-4 pt-2 font-code text-[0.8125rem] leading-[1.65] text-black outline-none focus-visible:ring-[1.5px] focus-visible:ring-ring dark:text-white"
      >
        {/* <code> has a font of its own by default, so it needs the class too */}
        <code className="block w-max min-w-full font-code">
          {lines.map((line, i) => (
            <span
              key={i}
              onPointerEnter={() => onPoint?.(line.part ?? null)}
              className={cn(
                "block px-4 transition-colors duration-200",
                line.part &&
                  line.part === active &&
                  "bg-black/[0.07] dark:bg-white/[0.12]",
              )}
            >
              {line.text
                ? highlight(line.text).map((token, n) => (
                    <span key={n} className={TOKEN_COLORS[token.kind]}>
                      {token.text}
                    </span>
                  ))
                : " "}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

export function RequestExample({
  request,
  label,
}: {
  request: ApiRequest;
  label: string;
}) {
  const { language } = useContext(LanguageContext);
  return <CodeBlock lines={writeCode(request, language)} label={label} />;
}

export interface SampleInvoice {
  customer: { name: string; email: string };
  items: { description: string; quantity: number; rate: number }[];
  taxRate: number;
  currency: string;
  dueDate: string;
}

/**
 * The request beside the invoice it makes. Pointing at either one lights up
 * the matching part of the other.
 */
export function RequestAndInvoice({
  request,
  sample,
  totals,
}: {
  request: ApiRequest;
  sample: SampleInvoice;
  totals: { tax: number; total: number };
}) {
  const { language } = useContext(LanguageContext);
  const [active, setActive] = useState<string | null>(null);

  const cash = (amount: number) => formatCurrency(amount, sample.currency);
  const part = (name: string, className?: string) => ({
    onPointerEnter: () => setActive(name),
    className: cn(
      "-mx-2.5 rounded-lg px-2.5 transition-colors duration-200",
      active === name && "bg-black/[0.07] dark:bg-white/[0.12]",
      className,
    ),
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <CodeBlock
        lines={writeCode(request, language)}
        label="What you send"
        active={active}
        onPoint={setActive}
      />
      <figure
        aria-label="The invoice you get"
        onPointerLeave={() => setActive(null)}
        className="flex flex-col rounded-2xl border border-(--border) bg-(--background) p-6 text-sm"
      >
        <p className="text-xl font-semibold tracking-[-0.02em] text-black dark:text-white">
          Invoice
        </p>
        <div {...part("customer", "mt-4 py-1.5")}>
          <p className="text-[0.8125rem] text-(--muted)">Billed to</p>
          <p className="font-medium text-black dark:text-white">
            {sample.customer.name}
          </p>
          <p className="break-words text-(--muted)">{sample.customer.email}</p>
        </div>
        <div className="mt-4 flex flex-col gap-1">
          {sample.items.map((item, i) => (
            <div
              key={item.description}
              {...part(`items.${i}`, "flex justify-between gap-4 py-1.5")}
            >
              <div className="min-w-0">
                <p className="text-black dark:text-white">{item.description}</p>
                <p className="text-[0.8125rem] text-(--muted)">
                  {item.quantity} at {cash(item.rate)}
                </p>
              </div>
              <p className="shrink-0 tabular-nums text-black dark:text-white">
                {cash(item.quantity * item.rate)}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-3 border-t border-(--border) pt-3">
          <div {...part("taxRate", "flex justify-between gap-4 py-1")}>
            <p className="text-(--muted)">Tax ({sample.taxRate}%)</p>
            <p className="tabular-nums text-black dark:text-white">
              {cash(totals.tax)}
            </p>
          </div>
          <div
            {...part(
              "currency",
              "flex justify-between gap-4 py-1 text-base font-semibold text-black dark:text-white",
            )}
          >
            <p>Total</p>
            <p className="tabular-nums">{cash(totals.total)}</p>
          </div>
        </div>
        <div className="mt-auto pt-4">
          <p {...part("dueDate", "py-1.5 text-(--muted)")}>
            Due {formatDate(sample.dueDate)}
          </p>
        </div>
      </figure>
    </div>
  );
}
