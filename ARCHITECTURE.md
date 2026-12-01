# Arquitetura

## Visão geral
Monólito modular em Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage). Sem microsserviços.

```
Navegador / PWA ──► Next.js (proxy.ts renova sessão) ──► Server Components / Server Actions / Route Handlers
                                                         │
                                                         ├─► src/lib/auth/dal.ts  (identidade + workspace ativo validado)
                                                         ├─► src/domains/*/service.ts (regras de negócio compartilhadas)
                                                         └─► Supabase (cliente com sessão do usuário → RLS)
Webhooks (WhatsApp, Asaas) ──► Route Handlers autenticados ──► cliente admin restrito + filtros explícitos por workspace  [fases 6 e 8]
```

## Camadas
| Camada | Local | Responsabilidade |
|---|---|---|
| UI | `src/app`, `src/components` | Renderização, formulários, estados de carregamento/erro. Sem regras de negócio complexas. |
| Ações | `src/domains/*/actions.ts` | Server Actions: autenticação (DAL), checagem de permissão, validação Zod, chamada ao serviço, revalidação. |
| Serviço | `src/domains/*/service.ts` | Regras compartilhadas entre web, IA e WhatsApp. Recebe cliente Supabase do usuário. |
| Schemas | `src/domains/*/schemas.ts` | Validação Zod (servidor e cliente). |
| Dados | Postgres | RLS, constraints, triggers de integridade, RPCs transacionais, views de agregação. |
| Integrações | `src/integrations/*` (fases 5, 6, 8) | Adaptadores por fornecedor atrás de interfaces. |

## Domínios
| Domínio | Situação | Pasta |
|---|---|---|
| Autenticação | ✅ | `domains/auth` |
| Contas e permissões | ✅ | `domains/access`, `domains/workspaces`, `domains/account` |
| Gestão de obras | ✅ | `domains/projects` |
| Orçamentos | ✅ (revisões, transferências) | `domains/projects` + RPCs |
| Financeiro | 🟡 | `domains/finance`, `domains/money` |
| Painel/indicadores | ✅ | `domains/dashboard` |
| Onboarding | ✅ | `domains/onboarding` |
| Compras, materiais, mão de obra, fornecedores, cronograma, diário, documentos, relatórios | ⏳ | — |
| IA, WhatsApp, assinaturas, notificações, admin, suporte | ⏳ | — |
| Auditoria | ✅ (triggers) | `private.audit_row` |

## Autenticação e autorização (defesa em profundidade)
1. `src/proxy.ts`: renova a sessão (cookies) e redireciona rotas protegidas (verificação otimista).
2. DAL (`requireWorkspace`): `auth.getClaims()` (JWT verificado), perfil, associações ativas; workspace ativo do cookie **validado** contra as associações.
3. Server Actions: permissão por perfil (`can(role, permission)`) com mensagens claras.
4. Banco: RLS em todas as tabelas privadas + triggers que impedem mudança de tenant, escalada de privilégio e alterações de orçamento por perfis sem permissão.

## Fonte única de verdade financeira
Saldos e totais nunca são armazenados; são derivados em views (`v_entries`, `v_project_finance`, `v_stage_finance`). Ver `DATABASE.md`.

## Integrações externas
Adaptadores independentes de fornecedor (credenciais em variáveis de ambiente; sem credenciais, a interface mostra "em breve"):
- IA: `AssistantEngine` / `ClaudeEngine` (`src/domains/assistant`) — `docs/AI_ASSISTANT.md`.
- WhatsApp Cloud API: `src/domains/whatsapp` (assinatura, parser, comandos, processador, envio Graph) — `docs/WHATSAPP_INTEGRATION.md`.
- Cobrança: `BillingGateway` / `AsaasGateway` (`src/domains/billing`) — `docs/BILLING.md`.

Tarefas assíncronas: filas em Postgres (`whatsapp_inbound`/`whatsapp_outbound` com `FOR UPDATE SKIP LOCKED`, novas tentativas exponenciais e dead letter) e geradores idempotentes (`generate_notifications`, `expire_subscriptions`), acionados por rotas `/api/jobs/*` protegidas por `CRON_SECRET`.

## Áreas da aplicação
- `(site)` e `(legal)`: site público e documentos.
- `(auth)`: login e cadastro.
- `(app)`: área do cliente.
- `(admin)/admin`: painel do superadministrador (404 para os demais).
