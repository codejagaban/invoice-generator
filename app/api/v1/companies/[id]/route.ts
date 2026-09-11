/**
 * /api/v1/companies/[id]
 *   GET    — fetch one company profile
 *   PATCH  — update fields (only supplied fields change)
 *   DELETE — delete the company profile
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { companyUpdateInput, parseBody } from "@/app/lib/api-schemas";
import type { CompanyDetails } from "@/app/lib/types";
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

  const updates: Partial<CompanyDetails> = {};
  if (parsed.name !== undefined) updates.name = parsed.name;
  if (parsed.email !== undefined) updates.email = parsed.email;
  if (parsed.phone !== undefined) updates.phone = parsed.phone;
  if (parsed.address !== undefined) updates.address = parsed.address;
  if (parsed.city !== undefined) updates.city = parsed.city;
  if (parsed.state !== undefined) updates.state = parsed.state;
  if (parsed.zipCode !== undefined) updates.zipCode = parsed.zipCode;
  if (parsed.country !== undefined) updates.country = parsed.country;
  if (parsed.website !== undefined) updates.website = parsed.website;
  if (parsed.taxId !== undefined) updates.taxId = parsed.taxId;
  if (parsed.logo !== undefined) updates.logo = parsed.logo;
  if (parsed.isDefault !== undefined) updates.isDefault = parsed.isDefault;

  try {
    const updated = await pgUpdateCompany(auth.userId, id, updates);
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
