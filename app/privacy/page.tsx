import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Invoicer handles information.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  {
    title: "What we collect",
    text: "Information you give us, and information created when you use Invoicer. This can include details about other people that you add.",
  },
  {
    title: "How we use it",
    text: "To provide, support, improve and protect Invoicer, and to meet our legal obligations. This can involve accessing information in your account.",
  },
  {
    title: "Who we share it with",
    text: "Other companies help us run Invoicer and may handle information for us. We may also share information when the law requires it, or to protect people and our service.",
  },
  {
    title: "Cookies",
    text: "We use cookies and similar storage to make Invoicer work.",
  },
  {
    title: "How long we keep it",
    text: "For as long as we need it for the purposes on this page.",
  },
  {
    title: "Your rights",
    text: "Depending on where you live, you may have rights over your information, such as asking to see, correct or delete it.",
  },
  {
    title: "Changes",
    text: "We may update this page from time to time.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-7">
      <div className="max-w-[62ch]">
        <h1 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-black dark:text-white">
          Privacy
        </h1>
        <p className="text-sm text-(--muted)">Last updated 26 December 2026</p>
        {SECTIONS.map((section) => (
          <section key={section.title} className="mt-7">
            <h2 className="text-base font-medium text-black dark:text-white">
              {section.title}
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-relaxed text-(--muted)">
              {section.text}
            </p>
          </section>
        ))}
      </div>
    </main>
  );
}
