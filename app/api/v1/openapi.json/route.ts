/**
 * /api/v1/openapi.json  (public)
 * Machine-readable OpenAPI 3.1 description of the agent API, so agents can
 * self-discover the endpoints and schemas. The server URL is derived from the
 * request origin.
 */

import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  const CustomerInput = {
    type: "object",
    required: ["name", "email"],
    properties: {
      name: { type: "string" },
      email: { type: "string", format: "email" },
      address: { type: "string" },
      city: { type: "string" },
      state: { type: "string" },
      zipCode: { type: "string" },
      country: { type: "string" },
      logo: { type: "string", description: "data: or http(s) URL" },
    },
  };

  const ItemInput = {
    type: "object",
    required: ["description", "quantity", "rate"],
    properties: {
      description: { type: "string" },
      quantity: { type: "number" },
      rate: { type: "number" },
      type: { type: "string", enum: ["item", "hours"] },
      discount: { type: "number", description: "per-item percentage" },
      taxRate: { type: "number", description: "per-item override, percentage" },
    },
  };

  const CompanyInput = {
    type: "object",
    required: ["name", "email"],
    properties: {
      name: { type: "string" },
      email: { type: "string", format: "email" },
      phone: { type: "string" },
      address: { type: "string" },
      city: { type: "string" },
      state: { type: "string" },
      zipCode: { type: "string" },
      country: { type: "string" },
      website: { type: "string" },
      taxId: { type: "string" },
      logo: { type: "string" },
      isDefault: { type: "boolean" },
    },
  };

  const InvoiceCreate = {
    type: "object",
    required: ["customer", "items"],
    properties: {
      invoiceNumber: { type: "string", description: "auto-generated if omitted" },
      date: { type: "string", description: "YYYY-MM-DD; defaults to today" },
      dueDate: {
        type: "string",
        description: "YYYY-MM-DD; defaults to date + 30 days",
      },
      status: {
        type: "string",
        enum: ["draft", "sent", "paid", "cancelled"],
        default: "draft",
      },
      customer: { $ref: "#/components/schemas/CustomerInput" },
      company: { $ref: "#/components/schemas/CompanyInput" },
      items: {
        type: "array",
        items: { $ref: "#/components/schemas/ItemInput" },
        minItems: 1,
      },
      notes: { type: "string" },
      taxRate: { type: "number", description: "global tax percentage" },
      discountType: { type: "string", enum: ["percentage", "fixed"] },
      discountValue: { type: "number" },
      currency: {
        type: "string",
        description: "ISO code; defaults to the account's default currency",
      },
      templateId: { type: "string" },
      accountId: { type: "string", description: "bank account to show on the PDF" },
    },
  };

  const okData = (schema: object) => ({
    description: "Success",
    content: {
      "application/json": {
        schema: { type: "object", properties: { data: schema } },
      },
    },
  });
  const created = (schema: object) => ({ ...okData(schema), description: "Created" });
  const errorResponse = {
    description: "Error",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: { message: { type: "string" }, details: {} },
            },
          },
        },
      },
    },
  };
  const idParam = {
    name: "id",
    in: "path",
    required: true,
    schema: { type: "string" },
  };
  const sec = [{ bearerAuth: [] }];

  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Invoice Generator API",
      version: "1.0.0",
      description:
        "Programmatic access for agents. Authenticate with a user-scoped API key (create one in the app under Settings → API Keys) sent as 'Authorization: Bearer <key>'. Every request acts as that user.",
    },
    servers: [{ url: `${origin}/api/v1` }],
    security: sec,
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "API key" },
      },
      schemas: {
        CustomerInput,
        ItemInput,
        CompanyInput,
        InvoiceCreate,
      },
    },
    paths: {
      "/invoices": {
        get: {
          summary: "List invoices",
          security: sec,
          responses: { "200": okData({ type: "array" }), "401": errorResponse },
        },
        post: {
          summary: "Create an invoice",
          security: sec,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/InvoiceCreate" },
              },
            },
          },
          responses: {
            "201": created({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
          },
        },
      },
      "/invoices/{id}": {
        get: {
          summary: "Get an invoice",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        patch: {
          summary: "Update an invoice (only supplied fields change)",
          security: sec,
          parameters: [idParam],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object" } } },
          },
          responses: {
            "200": okData({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        delete: {
          summary: "Delete an invoice",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
      },
      "/invoices/{id}/send": {
        post: {
          summary: "Email an invoice (with PDF attachment) to its customer",
          security: sec,
          parameters: [idParam],
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    recipientEmail: {
                      type: "string",
                      format: "email",
                      description: "defaults to the invoice's customer email",
                    },
                    subject: { type: "string" },
                    message: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": okData({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
            "404": errorResponse,
            "503": errorResponse,
          },
        },
      },
      "/customers": {
        get: {
          summary: "List customers",
          security: sec,
          responses: { "200": okData({ type: "array" }), "401": errorResponse },
        },
        post: {
          summary: "Create a customer",
          security: sec,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CustomerInput" },
              },
            },
          },
          responses: {
            "201": created({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
          },
        },
      },
      "/customers/{id}": {
        get: {
          summary: "Get a customer",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        patch: {
          summary: "Update a customer",
          security: sec,
          parameters: [idParam],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object" } } },
          },
          responses: {
            "200": okData({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        delete: {
          summary: "Delete a customer",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
      },
      "/companies": {
        get: {
          summary: "List company profiles",
          security: sec,
          responses: { "200": okData({ type: "array" }), "401": errorResponse },
        },
        post: {
          summary: "Create a company profile",
          security: sec,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CompanyInput" },
              },
            },
          },
          responses: {
            "201": created({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
          },
        },
      },
      "/companies/{id}": {
        get: {
          summary: "Get a company profile",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        patch: {
          summary: "Update a company profile",
          security: sec,
          parameters: [idParam],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object" } } },
          },
          responses: {
            "200": okData({ type: "object" }),
            "400": errorResponse,
            "401": errorResponse,
            "404": errorResponse,
          },
        },
        delete: {
          summary: "Delete a company profile",
          security: sec,
          parameters: [idParam],
          responses: {
            "200": okData({ type: "object" }),
            "401": errorResponse,
            "404": errorResponse,
          },
        },
      },
      "/metrics": {
        get: {
          summary: "Dashboard metrics (amounts grouped by currency)",
          security: sec,
          responses: { "200": okData({ type: "object" }), "401": errorResponse },
        },
      },
    },
  };

  return NextResponse.json(spec);
}
