/**
 * /api/v1/customers
 *   GET  — list customers
 *   POST — create a customer
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { customerInput, parseBody } from "@/app/lib/api-schemas";
import { buildCustomer } from "@/app/lib/api-mappers";
import { pgGetCustomers, pgCreateCustomer } from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const customers = await pgGetCustomers(auth.userId);
    return jsonOk(customers);
  } catch (err) {
    console.error("[v1/customers GET]", err);
    return jsonError(500, "Failed to list customers.");
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, customerInput);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const created = await pgCreateCustomer(auth.userId, buildCustomer(parsed));
    return jsonOk(created, 201);
  } catch (err) {
    console.error("[v1/customers POST]", err);
    return jsonError(500, "Failed to create customer.");
  }
}
