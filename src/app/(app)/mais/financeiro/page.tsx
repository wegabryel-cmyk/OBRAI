import type { Metadata } from "next";
import { Archive, ArchiveRestore, ArrowRightLeft, Landmark, Tags } from "lucide-react";
import { requireWorkspace } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/domains/access/roles";
import { formatBRL } from "@/domains/money/money";
import { todayISO } from "@/lib/format";
import { ACCOUNT_KINDS } from "@/domains/finance/constants";
import {
  createAccountAction,
  createCategoryAction,
  createTransferAction,
  setAccountArchivedAction,
  setCategoryArchivedAction,
} from "@/domains/finance/settings-actions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Input, NativeSelect } from "@/components/ui/input";
import { ActionButton, ActionForm } from "@/components/forms/action-form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Contas e categorias" };

export default async function FinanceSettingsPage() {
  const ctx = await requireWorkspace();
  const supabase = await createClient();
  const [{ data: accounts }, { data: categories }, { data: transfers }] = await Promise.all([
    supabase.from("v_account_balances").select("*").eq("workspace_id", ctx.workspaceId).order("name"),
    supabase.from("finance_categories").select("id, name, is_system, archived_at").eq("workspace_id", ctx.workspaceId).order("name"),
    supabase
      .from("v_entries")
      .select("id, description, amount_cents, competence_date, account_id, from_account_id, status")
      .eq("workspace_id", ctx.workspaceId)
      .eq("kind", "transfer")
      .order("competence_date", { ascending: false })
      .limit(10),
  ]);
  const manage = can(ctx.role, "finance.manage");
  const write = can(ctx.role, "finance.write");
  const active = (accounts ?? []).filter((a) => !a.archived_at);
  const accName = new Map((accounts ?? []).map((a) => [a.account_id, a.name]));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Contas e categorias"
        description="Organize de onde sai o dinheiro e como os gastos são agrupados."
        back={{ href: "/mais", label: "Mais" }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Landmark className="size-5 text-primary" aria-hidden /> Contas</CardTitle>
          <CardDescription>
            Saldo = saldo inicial + entradas pagas − saídas pagas ± transferências. Os valores são os que você registrou no Obraí; não há
            conexão com o banco.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y rounded-md border">
            {(accounts ?? []).map((a) => (
              <li key={a.account_id} className={cn("flex items-center gap-3 px-3 py-3", a.archived_at && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{ACCOUNT_KINDS[a.kind as keyof typeof ACCOUNT_KINDS] ?? a.kind}{a.archived_at ? " · arquivada" : ""}</p>
                </div>
                <span className={cn("font-semibold tabular-nums", (a.balance_cents ?? 0) < 0 && "text-danger")}>{formatBRL(a.balance_cents ?? 0)}</span>
                {manage && (
                  <ActionButton
                    variant="ghost"
                    size="icon"
                    aria-label={a.archived_at ? `Reativar ${a.name}` : `Arquivar ${a.name}`}
                    action={setAccountArchivedAction.bind(null, a.account_id!, !a.archived_at)}
                  >
                    {a.archived_at ? <ArchiveRestore /> : <Archive />}
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
          {manage && (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer font-medium">Adicionar conta</summary>
              <ActionForm action={createAccountAction} submitLabel="Criar conta" className="mt-3 grid gap-3 sm:grid-cols-3 sm:items-end">
                <Field label="Nome" htmlFor="acc-name"><Input id="acc-name" name="name" required placeholder="Ex.: Nubank da obra" /></Field>
                <Field label="Tipo" htmlFor="acc-kind">
                  <NativeSelect id="acc-kind" name="kind" defaultValue="checking">
                    {Object.entries(ACCOUNT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Saldo inicial (R$)" htmlFor="acc-open" optional><Input id="acc-open" name="opening_balance" inputMode="decimal" placeholder="0,00" /></Field>
              </ActionForm>
            </details>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ArrowRightLeft className="size-5 text-primary" aria-hidden /> Transferências entre contas</CardTitle>
          <CardDescription>Mover dinheiro entre suas contas não é despesa nem aporte: não altera o custo da obra.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {write && active.length >= 2 ? (
            <ActionForm action={createTransferAction} submitLabel="Registrar transferência" className="grid gap-3 sm:grid-cols-2 sm:items-end">
              <Field label="De" htmlFor="tr-from">
                <NativeSelect id="tr-from" name="from_account_id" required defaultValue="">
                  <option value="" disabled>Escolha</option>
                  {active.map((a) => <option key={a.account_id} value={a.account_id!}>{a.name}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Para" htmlFor="tr-to">
                <NativeSelect id="tr-to" name="account_id" required defaultValue="">
                  <option value="" disabled>Escolha</option>
                  {active.map((a) => <option key={a.account_id} value={a.account_id!}>{a.name}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Valor (R$)" htmlFor="tr-amount"><Input id="tr-amount" name="amount" inputMode="decimal" required placeholder="0,00" /></Field>
              <Field label="Data" htmlFor="tr-date"><Input id="tr-date" name="date" type="date" required defaultValue={todayISO()} /></Field>
              <Field label="Descrição" htmlFor="tr-desc" optional className="sm:col-span-2"><Input id="tr-desc" name="description" maxLength={200} /></Field>
            </ActionForm>
          ) : (
            <p className="text-sm text-muted-foreground">
              {write ? "Crie pelo menos duas contas para registrar transferências." : "Seu perfil não permite registrar transferências."}
            </p>
          )}
          {!!transfers?.length && (
            <ul className="divide-y rounded-md border text-sm">
              {transfers.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="flex-1">{accName.get(t.from_account_id) ?? "?"} → {accName.get(t.account_id) ?? "?"}<span className="block text-xs text-muted-foreground">{t.description} · {t.competence_date}</span></span>
                  {t.status === "cancelled" || t.status === "reversed" ? <Badge variant="outline">Desfeita</Badge> : null}
                  <span className="font-medium tabular-nums">{formatBRL(t.amount_cents ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Tags className="size-5 text-primary" aria-hidden /> Categorias</CardTitle>
          <CardDescription>As categorias padrão não podem ser removidas. Arquivar uma categoria esconde ela dos novos lançamentos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="flex flex-wrap gap-2">
            {(categories ?? []).map((c) => (
              <li key={c.id} className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm", c.archived_at && "opacity-60 line-through")}>
                {c.name}
                {c.is_system && <span className="sr-only">(padrão)</span>}
                {manage && !c.is_system && (
                  <ActionButton
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={c.archived_at ? `Reativar ${c.name}` : `Arquivar ${c.name}`}
                    action={setCategoryArchivedAction.bind(null, c.id, !c.archived_at)}
                  >
                    {c.archived_at ? <ArchiveRestore /> : <Archive />}
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
          {manage && (
            <ActionForm action={createCategoryAction} submitLabel="Adicionar categoria" className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Nova categoria" htmlFor="cat-name" className="flex-1"><Input id="cat-name" name="name" required maxLength={60} placeholder="Ex.: Paisagismo" /></Field>
            </ActionForm>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
