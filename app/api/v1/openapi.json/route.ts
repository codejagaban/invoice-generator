/**
 * /api/v1/openapi.json  (public)
 * Machine-readable OpenAPI 3.1 description of the API, so tools and agents can
 * find the calls and their fields by themselves. The guide for people is /docs.
 */

import { NextResponse, type NextRequest } from "next/server";
import { openApiDocument } from "@/app/lib/api-reference";

export const runtime = "nodejs";

export function GET(req: NextRequest) {
  return NextResponse.json(openApiDocument(req.nextUrl.origin));
}
