import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { allowRequest, RATE_LIMITS } from "@/lib/rate-limit";
import { getCurrentUser, getMemberships, WORKSPACE_COOKIE } from "@/lib/auth/dal";
import { ENTRY_KINDS, ENTRY_STATUS, type EntryKind, type EntryStatus } from "@/domains/finance/constants";

const UUID = /^[0-9a-f-]{36}$/;

/** Neutraliza injeção de fórmulas em planilhas (CSV injection). */
function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

function centsBR(c: number | null | undefined) {
  const n = Number(c ?? 0);
  const abs = Math.abs(n);
  return `${n < 0 ? "-" : ""}${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const memberships = await getMemberships();
  const wanted = req.cookies.get(WORKSPACE_COOKIE)?.value;
  const ws = memberships.find((m) => m.workspace_id === wanted)?.workspace_id ?? memberships[0]?.workspace_id;
  if (!ws) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const supabase = await createClient();
  if (!(await allowRequest(supabase, "export", RATE_LIMITS.export.max, RATE_LIMITS.export.window))) {
    return NextResponse.json({ error: "Muitas exportações em pouco tempo. Aguarde alguns minutos." }, { status: 429 });
  }
  let q = supabase.from("v_entries")
    .select("competence_date, due_date, kind, description, amount_cents, paid_cents, open_cents, status, source, project_id")
    .eq("workspace_id", ws).order("competence_date").limit(10000);
  const obra = sp.get("obra");
  if (obra && UUID.test(obra)) q = q.eq("project_id", obra);
  const de = sp.get("de"); const ate = sp.get("ate");
  if (de && /^\d{4}-\d{2}-\d{2}$/.test(de)) q = q.gte("competence_date", de);
  if (ate && /^\d{4}-\d{2}-\d{2}$/.test(ate)) q = q.lte("competence_date", ate);
  const tipo = sp.get("tipo"); if (tipo && tipo in ENTRY_KINDS) q = q.eq("kind", tipo as EntryKind);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "query_failed" }, { status: 500 });
  const { data: projects } = await supabase.from("projects").select("id, name").eq("workspace_id", ws);

  const header = ["Data", "Vencimento", "Tipo", "Descrição", "Obra", "Valor", "Pago", "Em aberto", "Situação", "Origem"];
  const rows = (data ?? []).map((e) => [
    e.competence_date, e.due_date ?? "", ENTRY_KINDS[e.kind as EntryKind], e.description,
    projects?.find((p) => p.id === e.project_id)?.name ?? "", centsBR(e.amount_cents), centsBR(e.paid_cents), centsBR(e.open_cents),
    ENTRY_STATUS[e.status as EntryStatus], e.source,
  ].map(cell).join(";"));
  const csv = "﻿" + [header.map(cell).join(";"), ...rows].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="obrai-financeiro-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
