/**
 * Every call the API takes, in one list. The guide at /docs and the OpenAPI
 * file are both made from it. Fields come from the schemas that check them.
 */

import { z } from "zod";
import {
  companyInput,
  companyUpdateInput,
  customerInput,
  customerUpdateInput,
  invoiceCreateInput,
  invoiceItemInput,
  invoiceListQuery,
  invoiceUpdateInput,
  sendEmailInput,
} from "./api-schemas";

export interface ApiCall {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  query?: z.ZodObject;
  body?: z.ZodObject;
  /** True when the call works with nothing sent. */
  bodyOptional?: boolean;
  /** What comes back in `data`; a file for "pdf". */
  returns: "list" | "object" | "pdf";
}

export interface ApiGroup {
  id: string;
  title: string;
  calls: ApiCall[];
}

export const API_GROUPS: ApiGroup[] = [
  {
    id: "invoices",
    title: "Invoices",
    calls: [
      {
        method: "GET",
        path: "/invoices",
        summary: "List invoices, newest first",
        query: invoiceListQuery,
        returns: "list",
      },
      {
        method: "POST",
        path: "/invoices",
        summary: "Create an invoice",
        body: invoiceCreateInput,
        returns: "object",
      },
      {
        method: "GET",
        path: "/invoices/{id}",
        summary: "Get one invoice",
        returns: "object",
      },
      {
        method: "PATCH",
        path: "/invoices/{id}",
        summary: "Change an invoice",
        body: invoiceUpdateInput,
        returns: "object",
      },
      {
        method: "DELETE",
        path: "/invoices/{id}",
        summary: "Delete an invoice for good",
        returns: "object",
      },
      {
        method: "POST",
        path: "/invoices/{id}/send",
        summary: "Email an invoice, with its PDF",
        body: sendEmailInput,
        bodyOptional: true,
        returns: "object",
      },
      {
        method: "GET",
        path: "/invoices/{id}/pdf",
        summary: "Download the PDF",
        returns: "pdf",
      },
    ],
  },
  {
    id: "customers",
    title: "Customers",
    calls: [
      {
        method: "GET",
        path: "/customers",
        summary: "List customers",
        returns: "list",
      },
      {
        method: "POST",
        path: "/customers",
        summary: "Save a customer",
        body: customerInput,
        returns: "object",
      },
      {
        method: "GET",
        path: "/customers/{id}",
        summary: "Get one customer",
        returns: "object",
      },
      {
        method: "PATCH",
        path: "/customers/{id}",
        summary: "Change a customer",
        body: customerUpdateInput,
        returns: "object",
      },
      {
        method: "DELETE",
        path: "/customers/{id}",
        summary: "Delete a customer for good",
        returns: "object",
      },
    ],
  },
  {
    id: "companies",
    title: "Your companies",
    calls: [
      {
        method: "GET",
        path: "/companies",
        summary: "List your companies",
        returns: "list",
      },
      {
        method: "POST",
        path: "/companies",
        summary: "Add a company",
        body: companyInput,
        returns: "object",
      },
      {
        method: "GET",
        path: "/companies/{id}",
        summary: "Get one company",
        returns: "object",
      },
      {
        method: "PATCH",
        path: "/companies/{id}",
        summary: "Change a company",
        body: companyUpdateInput,
        returns: "object",
      },
      {
        method: "DELETE",
        path: "/companies/{id}",
        summary: "Delete a company for good",
        returns: "object",
      },
    ],
  },
  {
    id: "lookups",
    title: "Bank accounts, templates and totals",
    calls: [
      {
        method: "GET",
        path: "/accounts",
        summary: "List your bank accounts",
        returns: "list",
      },
      {
        method: "GET",
        path: "/templates",
        summary: "List your templates",
        returns: "list",
      },
      {
        method: "GET",
        path: "/metrics",
        summary: "Get what is paid, unpaid and overdue",
        returns: "object",
      },
    ],
  },
];

/** Each answer that is not a success, and what to do about it. */
export const API_ERRORS: { status: number; meaning: string; fix: string }[] = [
  {
    status: 400,
    meaning: "Something you sent is missing or wrong",
    fix: "The details list names each field and what it needs.",
  },
  {
    status: 401,
    meaning: "The key is missing, wrong or revoked",
    fix: "Check the Authorization header, or make a new key in Settings.",
  },
  {
    status: 403,
    meaning: "This invoice cannot be emailed yet",
    fix: "We are checking it, or sending is off for your account. The message says which.",
  },
  {
    status: 404,
    meaning: "Nothing in your account has that ID",
    fix: "Check the ID. It may have been deleted.",
  },
  {
    status: 429,
    meaning: "Too many requests or emails",
    fix: "Wait, then try again. The message says what the limit is.",
  },
  {
    status: 500,
    meaning: "Something broke on our side",
    fix: "Try again in a moment.",
  },
  {
    status: 503,
    meaning: "Email is not available right now",
    fix: "The invoice is saved. Try sending it again later.",
  },
];

type JsonSchema = Record<string, unknown> & {
  type?: string;
  format?: string;
  enum?: unknown[];
  anyOf?: JsonSchema[];
  description?: string;
};

function toJson(schema: z.ZodObject) {
  const json: Record<string, unknown> = z.toJSONSchema(schema, { io: "input" });
  delete json.$schema;
  return json as unknown as JsonSchema & {
    properties: Record<string, JsonSchema>;
    required?: string[];
  };
}

export interface ApiField {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

function typeName(json: JsonSchema): string {
  if (json.enum) return json.enum.join(", ");
  if (json.anyOf) return json.anyOf.map(typeName).join(" or ");
  if (json.type === "integer" || json.type === "number") return "number";
  if (json.type === "boolean") return "true or false";
  if (json.type === "array") return "list";
  if (json.type === "string") return "text";
  if (json.type === "object") return "group of fields";
  return json.type ?? "any";
}

/** The fields of a schema, required ones first. */
export function fieldsOf(schema: z.ZodObject): ApiField[] {
  const { properties, required = [] } = toJson(schema);
  return Object.entries(properties)
    .map(([name, json]) => ({
      name,
      type: typeName(json),
      required: required.includes(name),
      description: json.description ?? "",
    }))
    .sort((a, b) => Number(b.required) - Number(a.required));
}

export const ITEM_SCHEMA = invoiceItemInput;

/** The OpenAPI 3.1 file, for tools that read an API by themselves. */
export function openApiDocument(origin: string) {
  const error = {
    description: "Error",
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/Error" } },
    },
  };
  const paths: Record<string, Record<string, unknown>> = {};

  for (const group of API_GROUPS) {
    for (const call of group.calls) {
      const hasId = call.path.includes("{id}");
      const isSend = call.path.endsWith("/send");
      const data =
        call.returns === "list"
          ? { type: "array", items: { type: "object" } }
          : { type: "object" };
      const statuses = [
        ...(call.body || call.query ? [400] : []),
        401,
        ...(isSend ? [403] : []),
        ...(hasId ? [404] : []),
        429,
        500,
        ...(isSend ? [503] : []),
      ];
      const query = call.query && toJson(call.query);

      (paths[call.path] ??= {})[call.method.toLowerCase()] = {
        summary: call.summary,
        tags: [group.title],
        parameters: [
          ...(hasId
            ? [
                {
                  name: "id",
                  in: "path",
                  required: true,
                  schema: { type: "string" },
                },
              ]
            : []),
          ...Object.entries(query?.properties ?? {}).map(
            ([name, { description, ...schema }]) => ({
              name,
              in: "query",
              required: false,
              description,
              schema,
            }),
          ),
        ],
        ...(call.body && {
          requestBody: {
            required: !call.bodyOptional,
            content: { "application/json": { schema: toJson(call.body) } },
          },
        }),
        responses: {
          [call.method === "POST" && !isSend ? "201" : "200"]: {
            description: "Success",
            content:
              call.returns === "pdf"
                ? {
                    "application/pdf": {
                      schema: { type: "string", format: "binary" },
                    },
                  }
                : {
                    "application/json": {
                      schema: {
                        type: "object",
                        required: ["data"],
                        properties: {
                          data,
                          ...(query && {
                            pagination: {
                              $ref: "#/components/schemas/Pagination",
                            },
                          }),
                        },
                      },
                    },
                  },
          },
          ...Object.fromEntries(
            statuses.map((status) => [
              String(status),
              {
                ...error,
                description:
                  API_ERRORS.find((e) => e.status === status)?.meaning ??
                  "Error",
              },
            ]),
          ),
        },
      };
    }
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Invoicer API",
      version: "1.1.0",
      description: `Create and send invoices from your own code. Make a key in the app under Settings, then API keys, and send it as 'Authorization: Bearer <key>'. Every request acts as the key's owner. The guide for people is at ${origin}/docs.`,
    },
    externalDocs: { description: "API guide", url: `${origin}/docs` },
    servers: [{ url: `${origin}/api/v1` }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "API key" },
      },
      schemas: {
        Pagination: {
          type: "object",
          properties: {
            total: { type: "integer" },
            page: { type: "integer" },
            pages: { type: "integer" },
          },
        },
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["message"],
              properties: {
                message: { type: "string" },
                details: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      field: { type: "string" },
                      message: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    paths,
  };
}
