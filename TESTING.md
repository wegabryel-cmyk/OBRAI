# Testes

## Suites
| Suite | Local | Comando | Requisitos |
|---|---|---|---|
| Unitários | `src/**/*.test.ts` | `pnpm test` | — |
| Banco/RLS | `tests/db/*.test.ts` | `pnpm test:db` | `pnpm db:start` + `pnpm db:reset` |
| E2E | `tests/e2e/*.spec.ts` | `pnpm build && pnpm test:e2e` | Supabase local (Mailpit em :54324), app em :3000 |

Os testes de banco conectam como `postgres` e executam trechos como usuários autenticados (`SET ROLE authenticated` + `request.jwt.claims`), igual ao PostgREST.

Se o download de navegadores do Playwright estiver bloqueado: `PW_CHROME_PATH=/usr/bin/google-chrome pnpm test:e2e`.

## Resultados reais (2026-12-01)
- Unitários: **38/38** ✅ (dinheiro, parcelas, indicadores, schemas, open redirect)
- Banco/RLS: **36/36** ✅
- E2E: **6/6** ✅ (mobile Pixel 7 e Desktop Chrome)
- Typecheck, lint e build: ✅

## Cobertura dos cenários obrigatórios (seção 39)
| # | Cenário | Teste |
|---|---|---|
| 1 | A não acessa dados de B | db: "Isolamento entre clientes"; e2e: IDOR |
| 2 | Colaborador não executa ações administrativas | db: "Permissões por perfil" |
| 3 | Free não ultrapassa limites | db: "Limites de plano" |
| 4/5 | Webhook/mensagem duplicada não duplica | db: idempotency key (adaptadores nas fases 6/8) |
| 8 | Parcelado com total consistente | unit + db |
| 9 | Pagamento parcial | db + e2e |
| 10 | Compra × financeiro sincronizados | db: unicidade pedido→despesa (fluxo completo na fase 3) |
| 14 | Documentos privados | db: storage |
| 19 | Estornos preservam histórico | db |
| 20 | Valores monetários corretos | unit: parseBRL/formatBRL |
| 21 | Permissões alteradas têm efeito | db: revogação imediata |
| 22 | Celular/tablet/desktop | e2e em 2 viewports |
| 6, 7, 11–13, 15–18 | Dependem das fases 3, 5, 6 e 8 | ⏳ |

## CI
`.github/workflows/ci.yml`: instala dependências, typecheck, lint, unitários, sobe Supabase local, aplica migrations, testes de banco e build.
