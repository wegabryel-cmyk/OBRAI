# Registro de decisões (ADR resumido)

| # | Data | Decisão | Motivo |
|---|---|---|---|
| D-001 | 2026-12-01 | Monólito modular Next.js 16 + Supabase | Requisito da seção 6; menor custo operacional |
| D-002 | 2026-12-01 | Componentes shadcn/ui escritos no repositório com `radix-ui` | O registry `ui.shadcn.com` estava bloqueado no ambiente; o padrão shadcn é copiar o código mesmo |
| D-003 | 2026-12-01 | Papéis fixos via enum + funções SQL, em vez de tabelas `roles/permissions` | Produto tem 7 papéis definidos; menos joins nas políticas RLS e menor risco de erro |
| D-004 | 2026-12-01 | `cacheComponents` desativado | Área autenticada é dinâmica; evita complexidade de Suspense obrigatório para cada leitura de sessão. Reavaliar na landing (fase 9) |
| D-005 | 2026-12-01 | Lançamento (obrigação) separado de pagamento (caixa) | Separa pago × comprometido, permite pagamentos parciais e estornos sem perder histórico |
| D-006 | 2026-12-01 | Parcelas como lançamentos individuais ligados por `installment_group_id` | Controle individual exigido pela seção 13 |
| D-007 | 2026-12-01 | Totais derivados em views `security_invoker` | Fonte única de verdade; RLS aplicado automaticamente |
| D-008 | 2026-12-01 | Limites de plano em `plans.limits` (JSON) aplicados por trigger | Seção 30: preços/limites não fixos no código; bloqueio no backend |
| D-009 | 2026-12-01 | Workspace ativo em cookie httpOnly, revalidado a cada requisição | Seção 7: nunca confiar no workspace enviado pelo cliente |
| D-010 | 2026-12-01 | Convite por link gerado (sem envio de e-mail próprio por enquanto) | Sem SMTP transacional configurado; link é seguro (hash) e de uso único |
| D-011 | 2026-12-01 | Fila futura em Postgres (`SKIP LOCKED`) + cron autenticado | Evita novo serviço pago; suficiente para o volume inicial |
| D-012 | 2026-12-01 | Imagens Docker do Supabase local via Docker Hub (`SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`) | ghcr.io bloqueado no ambiente de desenvolvimento |
- **Checkout usa a chave secreta em uma Server Action (exceção documentada):** depois de validar o proprietário com a sessão dele, o servidor grava os ids devolvidos pelo Asaas via `attach_checkout` (somente `service_role`). Assim nenhum cliente consegue associar ids de pagamento de terceiros à própria conta. A ativação continua exclusivamente pelo webhook.
- **WhatsApp roda como a pessoa vinculada:** o worker abre uma sessão Supabase da pessoa (link mágico gerado no servidor, sem e-mail) para que assistente e comandos usem RLS, em vez de usar a chave secreta com filtros manuais.
- **Avisos proativos só no app:** WhatsApp exige modelos aprovados e e-mail exige SMTP de produção; ambos aparecem como "em breve".
- **Superadmin por tabela `platform_admins` + RPCs SECURITY DEFINER** com justificativa obrigatória e auditoria; nenhuma política dá ao superadmin leitura de dados das obras.
