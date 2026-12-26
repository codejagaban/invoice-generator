import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Create an account | Invoicer" },
  description: "Create a free Invoicer account to keep and send your invoices.",
};

export default function SignUpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
