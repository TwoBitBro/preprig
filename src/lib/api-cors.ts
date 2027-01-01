import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_ORIGINS = new Set([
  "https://preprig.vercel.app",
  "https://sakaluosstudent.vercel.app",
  "https://localhost",
  "http://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "capacitor://localhost",
  "http://localhost:3000",
]);

export function buildApiCorsHeaders(request: NextRequest, methods = "POST, OPTIONS"): Record<string, string> {
  const origin = request.headers.get("origin") || "";
  if (!origin) return {};
  if (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".vercel.app")) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": methods,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      Vary: "Origin",
    };
  }
  return {};
}

export function preflightResponse(request: NextRequest, methods = "POST, OPTIONS") {
  return new NextResponse(null, { status: 204, headers: buildApiCorsHeaders(request, methods) });
}
