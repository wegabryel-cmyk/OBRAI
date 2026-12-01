# Testes

## Suites
| Suite | Local | Comando | Requisitos |
|---|---|---|---|
| Unitários | `src/**/*.test.ts` | `pnpm test` | — |
| Banco/RLS | `tests/db/*.test.ts` | `pnpm test:db` | `pnpm db:start` + `pnpm db:reset` |
| E2E | `tests/e2e/*.spec.ts` | `pnpm build && pnpm test:e2e` | Supabase local (Mailpit em :54324), app em :3000 |

Os testes de banco conectam como `postgres` e executam trechos como usuários autenticados (`SET ROLE authenticated` + `request.jwt.claims`), igual ao PostgREST.

Se o download de navegadores do Playwright estiver bloqueado: `PW_CHROME_PATH=/usr/bin/google-chrome pnpm test:e2e`.

## Resultados reais (2026-12-01, fim da Fase 10)
- Unitários: **74/74** ✅ (dinheiro, parcelas, indicadores, schemas, importação CSV, quantidades, cronograma, assinatura da Meta, parser do WhatsApp, comandos, CPF/CNPJ, token do Asaas)
- Banco/RLS: **105/105** ✅ (isolamento, permissões, limites, financeiro, compras, estoque, cronograma, diário, documentos, assistente, WhatsApp, avisos, cobrança, superadmin)
- E2E: **14/14** ✅ (7 cenários × celular Pixel 7 e Desktop Chrome)
- Typecheck, lint e build: ✅

Integrações externas (Anthropic, Meta, Asaas) são testadas com dublês (IA simulada, envio simulado, eventos simulados). **Nenhuma foi testada contra o serviço real.**

## Cobertura dos cenários obrigatórios (seção 39)
| # | Cenário | Teste |
|---|---|---|
| 1 | A não acessa dados de B | db: isolamento; e2e: IDOR; WhatsApp/avisos: RLS |
| 2 | Colaborador não executa ações administrativas | db: permissões por perfil; cobrança (só proprietário) |
| 3 | Free não ultrapassa limites | db: limites de plano |
| 4 | Webhook duplicado não duplica | db: `apply_billing_event` (id do evento), WhatsApp (wamid) |
| 5 | Mensagem duplicada não duplica | db: WhatsApp dedupe por wamid; confirmação dupla não duplica |
| 6 | IA não grava sem confirmação | db: assistente e WhatsApp |
| 7 | Confirmação expirada/forjada não grava | db: hash, expiração, botão forjado |
| 8 | Parcelado com total consistente | unit + db |
| 9 | Pagamento parcial | db + e2e |
| 10 | Compra × financeiro sincronizados | db + e2e (pedido → despesa) |
| 11 | Recebimento parcial atualiza estoque | db + e2e |
| 12 | Estoque não fica negativo | db + e2e |
| 13 | Número desconectado não acessa | db: WhatsApp (desconectar, membro removido) |
| 14 | Documentos privados | db: storage e documentos |
| 15 | Assistente não acessa obras não autorizadas | db: ferramentas com RLS |
| 16 | Instruções maliciosas não alteram permissões | db: ferramentas sob RLS (a IA não tem privilégios além da pessoa) |
| 17 | Falha da IA sem gravação inconsistente | Garantido pelo desenho (a IA só cria ações pendentes; erro do provedor é capturado em `runAssistantTurn`). Sem teste automatizado dedicado ⏳ |
| 18 | Falha do gateway não ativa assinatura | db: cobrança (criação, valor menor, referência desconhecida) |
| 19 | Estornos preservam histórico | db |
| 20 | Valores monetários corretos | unit: parseBRL/formatBRL, BigInt nas quantidades |
| 21 | Alterações de permissão têm efeito | db: revogação imediata; WhatsApp desliga membro removido |
| 22 | Celular/tablet/desktop | e2e em 2 viewports |

## Como rodar tudo
```bash
SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io pnpm db:start && pnpm db:reset
pnpm check                                   # typecheck + lint + unit + db + build
PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --trace off
```

## CI
`.github/workflows/ci.yml`: instala dependências, typecheck, lint, unitários, sobe Supabase local, aplica migrations, testes de banco e build.
