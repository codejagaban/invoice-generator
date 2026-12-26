import {
  AlertTriangle,
  Phone,
  User,
  type AppIcon,
} from "@/app/components/shared/icons";

/** The scam check stores names in lower case; these need more than a capital. */
const BRAND_NAMES: Record<string, string> = {
  "bank of america": "Bank of America",
  dhl: "DHL",
  docusign: "DocuSign",
  ebay: "eBay",
  fedex: "FedEx",
  hmrc: "HMRC",
  hsbc: "HSBC",
  lifelock: "LifeLock",
  mcafee: "McAfee",
  natwest: "NatWest",
  paypal: "PayPal",
  quickbooks: "QuickBooks",
  whatsapp: "WhatsApp",
};

/** Picture and wording for why an email was stopped (see brand-check.ts). */
export function stopReason(reason: string): { icon: AppIcon; title: string } {
  const brand = reason.match(/^Sender looks like (.+)$/)?.[1];
  if (brand) {
    return {
      icon: User,
      title: `Sender looks like ${
        BRAND_NAMES[brand] ??
        brand.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
      }`,
    };
  }
  if (reason.startsWith("Asks the reader to call")) {
    return { icon: Phone, title: reason };
  }
  return { icon: AlertTriangle, title: reason };
}
