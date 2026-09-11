/**
 * /api/v1/customers/[id]
 *   GET    — fetch one customer
 *   PATCH  — update fields (only supplied fields change)
 *   DELETE — delete the customer
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { customerUpdateInput, parseBody } from "@/app/lib/api-schemas";
import type { Customer } from "@/app/lib/types";
import {
  pgGetCustomerById,
  pgUpdateCustomer,
  pgDeleteCustomer,
} from "@/app/lib/pg-storage";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const customer = await pgGetCustomerById(auth.userId, id);
    if (!customer) return jsonError(404, "Customer not found.");
    return jsonOk(customer);
  } catch (err) {
    console.error("[v1/customers/:id GET]", err);
    return jsonError(500, "Failed to fetch customer.");
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const parsed = await parseBody(req, customerUpdateInput);
  if (parsed instanceof NextResponse) return parsed;

  const updates: Partial<Customer> = {};
  if (parsed.name !== undefined) updates.name = parsed.name;
  if (parsed.email !== undefined) updates.email = parsed.email;
  if (parsed.address !== undefined) updates.address = parsed.address;
  if (parsed.city !== undefined) updates.city = parsed.city;
  if (parsed.state !== undefined) updates.state = parsed.state;
  if (parsed.zipCode !== undefined) updates.zipCode = parsed.zipCode;
  if (parsed.country !== undefined) updates.country = parsed.country;
  if (parsed.logo !== undefined) updates.logo = parsed.logo;

  try {
    const updated = await pgUpdateCustomer(auth.userId, id, updates);
    if (!updated) return jsonError(404, "Customer not found.");
    return jsonOk(updated);
  } catch (err) {
    console.error("[v1/customers/:id PATCH]", err);
    return jsonError(500, "Failed to update customer.");
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const existing = await pgGetCustomerById(auth.userId, id);
    if (!existing) return jsonError(404, "Customer not found.");
    await pgDeleteCustomer(auth.userId, id);
    return jsonOk({ id, deleted: true });
  } catch (err) {
    console.error("[v1/customers/:id DELETE]", err);
    return jsonError(500, "Failed to delete customer.");
  }
}
