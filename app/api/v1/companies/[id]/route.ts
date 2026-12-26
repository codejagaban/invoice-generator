/**
 * /api/v1/companies/[id]
 *   GET    — fetch one company profile
 *   PATCH  — update fields (only supplied fields change)
 *   DELETE — delete the company profile
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { companyUpdateInput, parseBody } from "@/app/lib/api-schemas";
import { definedFields } from "@/app/lib/api-mappers";
import {
  pgGetCompanyById,
  pgUpdateCompany,
  pgDeleteCompany,
  pgSetDefaultCompany,
} from "@/app/lib/pg-storage";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const company = await pgGetCompanyById(auth.userId, id);
    if (!company) return jsonError(404, "Company not found.");
    return jsonOk(company);
  } catch (err) {
    console.error("[v1/companies/:id GET]", err);
    return jsonError(500, "Failed to fetch company.");
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const parsed = await parseBody(req, companyUpdateInput);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const updated = await pgUpdateCompany(
      auth.userId,
      id,
      definedFields(parsed),
    );
    if (!updated) return jsonError(404, "Company not found.");
    if (parsed.isDefault === true) {
      await pgSetDefaultCompany(auth.userId, id);
    }
    return jsonOk(updated);
  } catch (err) {
    console.error("[v1/companies/:id PATCH]", err);
    return jsonError(500, "Failed to update company.");
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;
  try {
    const existing = await pgGetCompanyById(auth.userId, id);
    if (!existing) return jsonError(404, "Company not found.");
    await pgDeleteCompany(auth.userId, id);
    return jsonOk({ id, deleted: true });
  } catch (err) {
    console.error("[v1/companies/:id DELETE]", err);
    return jsonError(500, "Failed to delete company.");
  }
}
