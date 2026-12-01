# Banco de dados

Postgres 17 (Supabase). Migrations em `supabase/migrations/` (aplicadas em ordem). Tipos TS: `pnpm db:types`.

## Convenções
- UUIDs (`gen_random_uuid()`), `timestamptz` para eventos, `date` para competência/vencimento.
- Dinheiro em `bigint` (centavos). Nunca float.
- Toda tabela privada: `workspace_id` + RLS. Filhas de obra usam FK composta `(project_id, workspace_id) → projects(id, workspace_id)`, impedindo vínculo entre clientes diferentes.
- Trigger `private.immutable_tenant` impede mudar `workspace_id` após a criação.
- Funções de autorização no schema `private` (não exposto pela API), `SECURITY DEFINER` com `search_path=''`.

## Migrations
| Arquivo | Conteúdo |
|---|---|
| `20261201000100_core_tenancy.sql` | Perfis, workspaces, membros, convites, auditoria, funções de autorização, RPCs `create_workspace`, `accept_workspace_invite`, `revoke_workspace_member` |
| `20261201000200_projects_budget.sql` | Obras, acesso por obra, etapas, revisões de orçamento, categorias, fornecedores, trabalhadores, contas; RPCs `revise_budget`, `transfer_stage_budget` |
| `20261201000300_finance.sql` | Lançamentos, pagamentos, regras de consistência, views financeiras, RPCs `record_entry`, `find_possible_duplicates` |
| `20261201000400_plans_onboarding_storage.sql` | Planos, assinaturas, limites por trigger, consentimentos, RPC `complete_onboarding`, bucket privado `workspace-files` |
| `20261202000100_finance_accounts_ratelimit.sql` | Contas e transferências, comprovantes, limite de requisições persistente (`private.rate_limits`) |
| `20261202000200_purchases_inventory_labor.sql` | Materiais, lista de compras, cotações, pedidos (`create_purchase_order`), recebimentos, estoque, presença e diárias |
| `20261203000100_schedule_diary_documents.sql` | Tarefas, dependências (sem ciclos), linha de base, diário (rascunho/publicado), documentos com limite de armazenamento |
| `20261204000100_assistant_pending_actions.sql` | Ações pendentes da IA (`confirm_pending_action`, `revise_pending_action`), histórico de mensagens, uso de IA, histórico de preços |
| `20261205000100_whatsapp.sql` | Códigos de vínculo (hash), vínculos número↔pessoa, fila de entrada (dedupe por wamid) e saída com novas tentativas e dead letter |
| `20261206000100_notifications.sql` | Preferências, notificações, lembretes, estoque mínimo, gerador idempotente `generate_notifications` |
| `20261207000100_billing_admin.sql` | Cobranças, eventos do gateway, cupons, créditos de IA, teste, cancelamento, expiração, superadmin com auditoria |

## Entidades atuais
`profiles`, `workspaces`, `workspace_members`, `workspace_invites`, `member_project_access`, `audit_logs`, `projects`, `project_stages`, `budget_revisions`, `finance_categories`, `suppliers`, `workers`, `finance_accounts`, `financial_entries`, `entry_payments`, `plans`, `subscriptions`, `user_consents`,
`materials`, `shopping_items`, `quotations`, `quotation_items`, `purchase_orders`, `purchase_order_items`, `material_receipts`, `material_receipt_items`, `inventory_movements`, `worker_attendance`,
`project_tasks`, `task_dependencies`, `diary_entries`, `documents`,
`ai_pending_actions`, `ai_messages`, `ai_usage`, `ai_credit_grants`,
`whatsapp_link_codes`, `whatsapp_links`, `whatsapp_link_attempts`, `whatsapp_inbound`, `whatsapp_outbound`,
`notification_preferences`, `notifications`, `reminders`,
`billing_charges`, `billing_events`, `coupons`, `platform_admins`, `admin_audit_logs`.

Tabelas de fila/integração (`whatsapp_*`, `billing_events`) têm RLS ativo sem políticas para clientes: só RPCs `SECURITY DEFINER` e o servidor (chave secreta) acessam.

### Normalização em relação ao modelo conceitual (seção 35)
- `roles`/`permissions`/`role_permissions` → enum `member_role` + funções `private.can_*` + matriz `src/domains/access/roles.ts` (papéis fixos do produto; menos superfície de erro). Reavaliar se surgirem papéis customizáveis.
- `project_members` → `workspace_members.all_projects` + `member_project_access`.
- `financial_transactions` + `financial_installments` → `financial_entries` (cada parcela é um lançamento com `installment_group_id`).
- `financial_payments` → `entry_payments`. `financial_reversals` → colunas `reversed_at/reversal_reason` (lançamento e pagamentos), preservando o registro.
- `budgets`/`budget_items` → `projects.budget_cents` + `project_stages.planned_cents`, com histórico imutável em `budget_revisions`.

## Perfis e permissões (RLS)
| Perfil | Ler | Registrar (lançamentos, fornecedores, progresso) | Gerenciar obras/orçamento | Membros/convites/auditoria |
|---|---|---|---|---|
| owner | ✅ | ✅ | ✅ | ✅ (+ assinatura) |
| admin | ✅ | ✅ | ✅ | ✅ |
| partner | ✅ | ✅ | ✅ | ❌ |
| collaborator, foreman | ✅ | ✅ | ❌ (só progresso físico) | ❌ |
| engineer, viewer | ✅ | ❌ | ❌ | ❌ |
Além disso: restrição por obra e bloqueio do módulo financeiro por membro.

## Regras financeiras (garantidas no banco)
- Pagamento não pode exceder o valor em aberto (`payment_exceeds_entry`).
- Pagamentos são imutáveis, exceto estorno (final).
- Lançamento cancelado/estornado não pode ser alterado; cancelamento exige não haver pagamentos (senão, estorno).
- Valor do lançamento não pode ficar abaixo do já pago.
- `purchase_order_id` único entre lançamentos ativos (uma compra não gera duas despesas).
- `(workspace_id, idempotency_key)` único (mensagens/webhooks repetidos não duplicam).
- Sem política de DELETE em lançamentos: histórico preservado.
- Parcelas: divisão exata, resto na 1ª parcela; vencimentos mensais.

## Views
- `v_entries`: lançamento + `paid_cents`, `open_cents`, `status` derivado (`pending`, `overdue`, `partially_paid`, `paid`, `settled`, `cancelled`, `reversed`).
- `v_project_finance`: por obra — comprometido, pago, a pagar, atrasado, reembolsos, receitas, aportes.
- `v_stage_finance`: por etapa — planejado, comprometido, pago, a pagar, avanço físico.

## Limites de plano
`private.workspace_limit(ws, chave)` lê `plans.limits` da assinatura em dia (ou Free). Triggers `enforce_project_limit` (obras ativas) e `enforce_member_limit` (pessoas).
