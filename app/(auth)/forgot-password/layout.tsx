import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Reset your password | Invoicer" },
  robots: { index: false, follow: false },
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
