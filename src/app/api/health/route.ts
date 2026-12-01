import { NextResponse } from "next/server";

/** Verificação de saúde para monitoramento (não expõe dados nem segredos). */
export function GET() {
  return NextResponse.json({ status: "ok", time: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
