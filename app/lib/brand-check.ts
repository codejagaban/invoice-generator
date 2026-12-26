/**
 * Spots invoices that pose as a well-known company, the usual shape of a fake
 * renewal scam. A match only holds the email until someone looks at it.
 */

import type { AccountDetails, CompanyDetails, Invoice } from "./types";

/** Names nobody else is likely to use. */
const BRANDS = [
  "adobe", "avast", "bank of america", "barclays", "best buy", "binance",
  "bitdefender", "cash app", "coinbase", "dhl", "docusign", "ebay",
  "facebook", "fedex", "geek squad", "google", "hmrc", "hsbc", "instagram",
  "intuit", "kaspersky", "klarna", "lifelock", "malwarebytes", "mcafee",
  "microsoft", "natwest", "netflix", "paypal", "quickbooks", "revolut",
  "royal mail", "santander", "spotify", "symantec", "venmo", "webroot",
  "wells fargo", "whatsapp", "zelle",
];

/** Also surnames, places or everyday words, so "Norton Plumbing" is fine. */
const SHARED_NAMES = ["amazon", "apple", "chase", "meta", "monzo", "norton", "stripe"];

const SECURITY_PRODUCTS = [
  "geek squad", "kaspersky", "lifelock", "malwarebytes", "mcafee",
  "norton 360", "norton antivirus", "norton lifelock", "norton protection",
  "norton security", "norton subscription", "webroot",
];

const LOOKALIKES: Record<string, string> = {
  "0": "o", q: "o", "1": "l", i: "l", "|": "l", "!": "l", "3": "e",
  "4": "a", "@": "a", "5": "s", $: "s", "7": "t",
  // Cyrillic and Greek letters drawn like Latin ones
  а: "a", е: "e", о: "o", р: "p", с: "c", х: "x", у: "y", к: "k", м: "m",
  т: "t", н: "h", в: "b", і: "l", ο: "o", α: "a", ν: "v", ρ: "p", τ: "t",
};

/** Lowercases and maps look-alike characters together: "NQRT0N" is "norton". */
function fold(text: string): string {
  return Array.from(text.normalize("NFKD").toLowerCase())
    .filter((c) => !/[\p{M}\p{Cf}]/u.test(c))
    .map((c) => LOOKALIKES[c] ?? c)
    .join("");
}

/** Words a brand's own name comes with: "Norton 360 Support Team". */
const COMPANY_WORDS = new Set(
  `account accounts and antivirus bank billing business care com company corp
   corporation customer department device devices for from help helpdesk inc
   invoice invoices limited llc ltd official online order orders pay payment
   payments plan platforms plc plus premium prime pro protection renewal
   renewals security select service services shop store subscription subscriptions
   support team tech the uk us usa web with year years 360 365 1 2 3 5`
    .split(/\s+/)
    .map(fold),
);

/**
 * The words of a text, read three ways: punctuation as spaces ("norton-360"),
 * punctuation dropped ("life-lock"), and spaced-out letters joined ("n o r t o n").
 */
function readings(text: string): string[] {
  const folded = fold(text);
  const spaced = folded.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return [
    spaced,
    folded.replace(/[^\p{L}\p{N}\s]+/gu, "").replace(/\s+/g, " ").trim(),
    spaced.replace(/\b(\w) (?=\w\b)/g, "$1"),
  ];
}

function has(reading: string, name: string): boolean {
  const words = ` ${reading} `;
  const folded = fold(name);
  return (
    words.includes(` ${folded} `) ||
    words.includes(` ${folded.replaceAll(" ", "")} `)
  );
}

function posesAs(sender: string): string | undefined {
  for (const reading of readings(sender)) {
    const brand = BRANDS.find((name) => has(reading, name));
    if (brand) return brand;
    const shared = SHARED_NAMES.find((name) => has(reading, name));
    if (
      shared &&
      reading
        .split(" ")
        .every((word) => word === fold(shared) || COMPANY_WORDS.has(word))
    ) {
      return shared;
    }
  }
}

/** The parts of an address's domain: "a@mail.paypal.com" gives mail, paypal. */
function posesInEmail(email: string): string | undefined {
  const labels = (email.split("@")[1] ?? "")
    .split(".")
    .slice(0, -1)
    .flatMap((label) => [fold(label), ...fold(label).split("-")]);
  return [...BRANDS, ...SHARED_NAMES].find((name) =>
    labels.includes(fold(name).replaceAll(" ", "")),
  );
}

const PHONE_NUMBER = /\+?\(?\d[\d\s().-]{8,}\d/g;
const CANCELLING =
  /cancel|refund|dispute|unauthori[sz]ed|(did not|didn'?t|not) (authori[sz]e|make|place|recogni[sz]e)/i;
const CALLING = /\b(call|phone|ring|dial|helpline|toll[ -]?free)\b/i;

/** "If you did not authorise this, call +1 800 ...", in either order. */
function asksToCall(text: string): boolean {
  return [...text.matchAll(PHONE_NUMBER)].some(({ 0: number, index }) => {
    const nearby = text.slice(
      Math.max(0, index - 160),
      index + number.length + 160,
    );
    return CANCELLING.test(nearby) && CALLING.test(nearby);
  });
}

const DEVICE_PLAN = /\b(devices?|computer|pc) protection\b|\banti-?virus\b/i;

export interface SendContent {
  invoice: Invoice;
  company?: CompanyDetails;
  account?: AccountDetails;
  subject?: string;
  message?: string;
}

/**
 * Why this email should be held, or undefined when it looks fine. The sender's
 * name and address are always checked; `strict`, for new accounts, also reads
 * the rest of the invoice.
 */
export function holdReason(
  { invoice, company, account, subject, message }: SendContent,
  strict: boolean,
): string | undefined {
  const brand =
    posesAs(company?.name ?? "") ?? posesInEmail(company?.email ?? "");
  if (brand) return `Sender looks like ${brand}`;
  if (!strict) return undefined;

  const { customer } = invoice;
  const text = [
    subject,
    message,
    invoice.invoiceNumber,
    invoice.notes,
    ...invoice.items.map((item) => item.description),
    customer.address, customer.city, customer.state, customer.country,
    company?.name, company?.phone, company?.address, company?.city,
    company?.state, company?.country, company?.taxId,
    account?.accountHolderName, account?.bankName, account?.paymentReference,
    account?.notes,
  ]
    .filter(Boolean)
    .join("\n");

  const product = readings(text)
    .map((reading) => SECURITY_PRODUCTS.find((name) => has(reading, name)))
    .find(Boolean);
  if (product) return `Mentions ${product}`;
  if (DEVICE_PLAN.test(text)) return "Bills for device protection";
  if (asksToCall(text)) return "Asks the reader to call to cancel";
  return undefined;
}
