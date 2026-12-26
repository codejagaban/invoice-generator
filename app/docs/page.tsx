import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown } from "@/app/components/shared/icons";
import SlidingHighlight from "@/app/components/shared/SlidingHighlight";
import { REQUESTS_PER_MINUTE } from "@/app/lib/api-auth";
import {
  API_ERRORS,
  API_GROUPS,
  ITEM_SCHEMA,
  fieldsOf,
  type ApiCall,
  type ApiField,
} from "@/app/lib/api-reference";
import { customerInput } from "@/app/lib/api-schemas";
import { calculateInvoiceSummary } from "@/app/lib/invoice";
import {
  CodeBlock,
  LanguagePicker,
  LanguageProvider,
  RequestAndInvoice,
  RequestExample,
  type SampleInvoice,
} from "./Examples";
import type { ApiRequest } from "./code";

export const metadata: Metadata = {
  title: "API guide",
  description:
    "Create and send invoices from your own code: make a key, copy an example and see every call, field and error.",
  alternates: { canonical: "/docs" },
};

const API = `${process.env.NEXT_PUBLIC_SITE_URL || "https://www.invoicer.cv"}/api/v1`;

const SAMPLE: SampleInvoice = {
  customer: { name: "Harbour Studio", email: "accounts@example.com" },
  items: [
    { description: "Website design", quantity: 12, rate: 45 },
    { description: "Hosting, one year", quantity: 1, rate: 120 },
  ],
  taxRate: 20,
  currency: "GBP",
  dueDate: "2027-01-31",
};

const totals = calculateInvoiceSummary(
  SAMPLE.items.map((item) => ({ ...item, id: item.description })),
  SAMPLE.taxRate,
);

/** What comes back from the first example, cut down to the useful part. */
const CREATED = {
  data: {
    id: "INVOICE_ID",
    invoiceNumber: "INV-481920357",
    status: "draft",
    totals: {
      subtotal: totals.subtotal,
      discount: 0,
      tax: totals.taxAmount,
      total: totals.total,
    },
  },
};

const REFUSED = {
  error: {
    message: "Validation failed.",
    details: [
      {
        field: "dueDate",
        message: "The due date cannot be before the invoice date",
      },
    ],
  },
};

const json = (value: unknown) =>
  JSON.stringify(value, null, 2)
    .split("\n")
    .map((text) => ({ text }));

/** Something realistic to send with each call that takes a body. */
const BODIES: Record<string, Record<string, unknown>> = {
  "POST /invoices": { ...SAMPLE },
  "PATCH /invoices/{id}": { status: "paid" },
  "POST /invoices/{id}/send": { message: "Thank you for your business." },
  "POST /customers": {
    name: "Harbour Studio",
    email: "accounts@example.com",
    city: "Bristol",
    country: "United Kingdom",
  },
  "PATCH /customers/{id}": { city: "Bath" },
  "POST /companies": {
    name: "Oak and Pine",
    email: "hello@example.com",
    isDefault: true,
  },
  "PATCH /companies/{id}": { phone: "0117 496 0000" },
};

function requestFor(call: ApiCall): ApiRequest {
  const kind = call.path.split("/")[1].replace(/ies$/, "y").replace(/s$/, "");
  const query = call.query ? "?status=paid&limit=20" : "";
  return {
    method: call.method,
    url: `${API}${call.path.replace("{id}", `${kind.toUpperCase()}_ID`)}${query}`,
    body: BODIES[`${call.method} ${call.path}`],
    saveAs: call.returns === "pdf" ? "invoice.pdf" : undefined,
  };
}

const CONTENTS = [
  { id: "start", title: "Your first invoice" },
  { id: "basics", title: "Good to know" },
  ...API_GROUPS.map(({ id, title }) => ({ id, title })),
  { id: "errors", title: "Errors" },
  { id: "tools", title: "AI and other tools" },
];

const LINK =
  "font-medium text-black underline underline-offset-4 outline-none rounded-sm focus-visible:ring-[1.5px] focus-visible:ring-ring dark:text-white";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 pt-14">
      <h2 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-black dark:text-white">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Prose({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-(--muted)">
      {children}
    </p>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="font-code text-[0.875em] text-black dark:text-white">
      {children}
    </code>
  );
}

function Fields({ title, fields }: { title: string; fields: ApiField[] }) {
  return (
    <div>
      <h4 className="text-sm font-medium text-black dark:text-white">
        {title}
      </h4>
      <dl className="mt-2">
        {fields.map((field) => (
          <div
            key={field.name}
            className="grid gap-x-6 gap-y-0.5 py-2 text-sm sm:grid-cols-[190px_minmax(0,1fr)]"
          >
            <dt className="font-code text-[0.8125rem] leading-6 text-black dark:text-white">
              {field.name}
            </dt>
            <dd className="leading-6 text-(--muted)">
              {field.required && (
                <span className="font-medium text-black dark:text-white">
                  Required.{" "}
                </span>
              )}
              {field.description}{" "}
              <span className="whitespace-nowrap">({field.type})</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Call({ call }: { call: ApiCall }) {
  const createsInvoice = call.method === "POST" && call.path === "/invoices";
  return (
    <details className="group border-b border-(--border) last:border-b-0">
      <summary className="-mx-3 flex cursor-pointer list-none items-center gap-x-4 rounded-xl px-3 py-3 text-sm outline-none transition-colors duration-150 hover:bg-(--fill) focus-visible:ring-[1.5px] focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-0.5 sm:flex-row sm:items-baseline">
          <span className="shrink-0 font-medium text-black sm:w-[230px] dark:text-white">
            {call.summary}
          </span>
          <span className="min-w-0 break-words font-code text-[0.8125rem] text-(--muted)">
            {call.method} {call.path}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-(--muted) transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex flex-col gap-6 pb-7 pt-3">
        <RequestExample request={requestFor(call)} label="What you send" />
        {call.query && (
          <Fields
            title="Add any of these to the address"
            fields={fieldsOf(call.query)}
          />
        )}
        {call.body && (
          <Fields
            title={
              call.bodyOptional
                ? "What you can send. All of it is optional"
                : call.method === "PATCH"
                  ? "What you can change. Anything you leave out stays as it is"
                  : "What you can send"
            }
            fields={fieldsOf(call.body)}
          />
        )}
        {createsInvoice && (
          <>
            <Fields
              title="Inside customer"
              fields={fieldsOf(customerInput)}
            />
            <Fields
              title="Inside each line in items"
              fields={fieldsOf(ITEM_SCHEMA)}
            />
          </>
        )}
      </div>
    </details>
  );
}

const BASICS: { title: string; text: ReactNode }[] = [
  {
    title: "Address",
    text: (
      <>
        Every call starts with{" "}
        <span className="break-all">
          <Code>{API}</Code>
        </span>
        . Keep the www, or your key gets lost on the way.
      </>
    ),
  },
  {
    title: "Your key",
    text: (
      <>
        Send it with every request, in the <Code>Authorization</Code> header. It
        can do anything in your account, so keep it on a server and out of web
        pages and apps.
      </>
    ),
  },
  {
    title: "Answers",
    text: (
      <>
        What you asked for comes back inside <Code>data</Code>. Lists of
        invoices also have <Code>pagination</Code>, with how many there are.
      </>
    ),
  },
  {
    title: "Dates and money",
    text: (
      <>
        Write dates as <Code>2027-01-31</Code> and amounts as plain numbers, so{" "}
        <Code>45.50</Code> is £45.50.
      </>
    ),
  },
  {
    title: "Requests",
    text: `Up to ${REQUESTS_PER_MINUTE} a minute for each account, however many keys it has.`,
  },
  {
    title: "Emails",
    text: "Up to 30 an hour. For its first 14 days, a new account can send 5 a day.",
  },
];

export default function DocsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 sm:px-7">
      <LanguageProvider>
        <div className="grid gap-x-12 lg:grid-cols-[190px_minmax(0,1fr)]">
          <nav
            aria-label="On this page"
            className="sticky top-24 hidden self-start lg:block"
          >
            <SlidingHighlight>
              <ul className="flex flex-col gap-0.5">
                {CONTENTS.map(({ id, title }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="block rounded-xl px-3 py-[7px] text-sm font-medium text-(--muted) outline-none transition-colors duration-300 hover:text-black focus-visible:ring-[1.5px] focus-visible:ring-ring dark:hover:text-white"
                    >
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </SlidingHighlight>
          </nav>

          <div className="min-w-0">
            <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-black sm:text-[2.25rem] dark:text-white">
              API guide
            </h1>
            <p className="mt-2 max-w-[52ch] text-[1.0625rem] leading-relaxed text-(--muted)">
              Create and send invoices from your own code, or let an AI agent do
              it for you.
            </p>

            <section id="start" className="scroll-mt-24 pt-8">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div>
                  <h2 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-black dark:text-white">
                    Your first invoice
                  </h2>
                  <Prose>
                    Make a key in{" "}
                    <Link href="/settings" className={LINK}>
                      Settings
                    </Link>
                    , put it where it says <Code>YOUR_KEY</Code>, and run this.
                  </Prose>
                </div>
                <LanguagePicker />
              </div>
              <div className="mt-5">
                <RequestAndInvoice
                  request={{
                    method: "POST",
                    url: `${API}/invoices`,
                    body: { ...SAMPLE },
                  }}
                  sample={SAMPLE}
                  totals={{ tax: totals.taxAmount, total: totals.total }}
                />
              </div>

              <div className="mt-8 grid gap-x-4 gap-y-8 xl:grid-cols-2">
                <div className="min-w-0">
                  <h3 className="text-base font-medium text-black dark:text-white">
                    You get the invoice back
                  </h3>
                  <Prose>
                    It is a draft until you send it. This is the main part of
                    the answer.
                  </Prose>
                  <CodeBlock
                    lines={json(CREATED)}
                    label="What comes back"
                    className="mt-3"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-medium text-black dark:text-white">
                    Then send it
                  </h3>
                  <Prose>
                    Use the <Code>id</Code> you got back. Your customer gets an
                    email with the PDF.
                  </Prose>
                  <div className="mt-3">
                    <RequestExample
                      request={{
                        method: "POST",
                        url: `${API}/invoices/INVOICE_ID/send`,
                      }}
                      label="What you send"
                    />
                  </div>
                </div>
              </div>
            </section>

            <Section id="basics" title="Good to know">
              <dl className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2">
                {BASICS.map((item) => (
                  <div key={item.title}>
                    <dt className="text-[0.9375rem] font-medium text-black dark:text-white">
                      {item.title}
                    </dt>
                    <dd className="mt-0.5 text-[0.9375rem] leading-relaxed text-(--muted)">
                      {item.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>

            {API_GROUPS.map((group) => (
              <Section key={group.id} id={group.id} title={group.title}>
                <div className="mt-2">
                  {group.calls.map((call) => (
                    <Call key={`${call.method} ${call.path}`} call={call} />
                  ))}
                </div>
              </Section>
            ))}

            <Section id="errors" title="Errors">
              <Prose>
                When something is wrong, the answer has <Code>error</Code>{" "}
                instead of <Code>data</Code>, with a message you can read.
              </Prose>
              <CodeBlock
                lines={json(REFUSED)}
                label="What comes back"
                className="mt-4"
              />
              <dl className="mt-4">
                {API_ERRORS.map((error) => (
                  <div
                    key={error.status}
                    className="grid grid-cols-[48px_minmax(0,1fr)] gap-x-4 border-b border-(--border) py-3 text-sm last:border-b-0"
                  >
                    <dt className="font-code text-[0.8125rem] leading-6 text-black dark:text-white">
                      {error.status}
                    </dt>
                    <dd className="leading-6">
                      <p className="font-medium text-black dark:text-white">
                        {error.meaning}
                      </p>
                      <p className="text-(--muted)">{error.fix}</p>
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section id="tools" title="AI and other tools">
              <Prose>
                Give your AI agent a key and{" "}
                <a href="/api/v1/openapi.json" className={LINK}>
                  this file
                </a>
                . It describes every call here in a form that software can read.
                Tools that import OpenAPI files, such as Postman, can use it
                too.
              </Prose>
            </Section>
          </div>
        </div>
      </LanguageProvider>
    </main>
  );
}
