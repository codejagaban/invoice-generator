/**
 * /api/v1/companies
 *   GET  — list the user's company profiles
 *   POST — create a company profile
 */

import { NextResponse, type NextRequest } from "next/server";
import { authenticateRequest, jsonOk, jsonError } from "@/app/lib/api-auth";
import { companyInput, parseBody } from "@/app/lib/api-schemas";
import { buildCompanySnapshot } from "@/app/lib/api-mappers";
import {
  pgGetCompanyDetails,
  pgCreateCompany,
  pgSetDefaultCompany,
} from "@/app/lib/pg-storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const companies = await pgGetCompanyDetails(auth.userId);
    return jsonOk(companies);
  } catch (err) {
    console.error("[v1/companies GET]", err);
    return jsonError(500, "Failed to list companies.");
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (auth instanceof NextResponse) return auth;

  const parsed = await parseBody(req, companyInput);
  if (parsed instanceof NextResponse) return parsed;

  try {
    const company = buildCompanySnapshot(parsed);
    const created = await pgCreateCompany(auth.userId, company);
    if (company.isDefault) {
      await pgSetDefaultCompany(auth.userId, company.id);
    }
    return jsonOk(created, 201);
  } catch (err) {
    console.error("[v1/companies POST]", err);
    return jsonError(500, "Failed to create company.");
  }
}
