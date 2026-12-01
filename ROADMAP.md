# Roadmap — Obraí

Legenda: ✅ concluído · 🟡 parcial · ⏳ pendente · ⛔ bloqueado por dependência externa

| Fase | Escopo | Status |
|---|---|---|
| 0 — Fundação | Ambiente, Next.js, Supabase local, design system, documentação, testes | ✅ |
| 1 — Autenticação e SaaS | Cadastro, login, confirmação, recuperação, MFA, workspaces, perfis, convites, revogação, RLS, onboarding, shell responsivo | ✅ (login social ⏳ — requer credenciais OAuth) |
| 2 — Obras e financeiro | Obras, dashboard, orçamento por etapa e revisões, despesas, aportes, contas a pagar, pagamentos parciais, parcelas, estornos, categorias, CSV | 🟡 falta: importação de planilhas, comprovantes (upload), transferências entre contas na UI, calendário financeiro, relatórios PDF, histórico de alterações na UI, CRUD de categorias/contas |
| 3 — Compras e mão de obra | Fornecedores, lista de compras, cotações, pedidos, recebimento, estoque, trabalhadores, presença, pagamentos | ⏳ (fornecedores/trabalhadores já existem no banco) |
| 4 — Cronograma e diário | Tarefas, dependências, calendário, diário com fotos, documentos | ⏳ |
| 5 — IA | Adaptadores OpenAI/Anthropic, chat, tool calling, ações pendentes com confirmação, áudio, imagens, custos | ⛔ chaves de API |
| 6 — WhatsApp | Webhook assinado, vinculação de telefone, filas, confirmações interativas, mídias | ⛔ conta Meta Business + número |
| 7 — Automações | Lembretes, alertas, resumos, templates | ⏳ |
| 8 — Comercialização | Planos (✅ dados e limites), assinaturas Asaas, webhooks, cupons, painel superadmin | 🟡 ⛔ conta Asaas |
| 9 — Landing page | Site comercial completo, SEO, central de ajuda | 🟡 página inicial simples |
| 10 — Validação | Auditoria, revisão financeira e de UX, obras piloto, monitoramento | ⏳ |
| 11 — Expansão | Investidores, offline avançado, marketplace | ⏳ |

## Próximas entregas sugeridas (ordem do MVP — seção 41)
1. Completar Fase 2: upload de comprovantes e foto de capa (Storage), CRUD de categorias e contas, transferências, importação CSV, relatório financeiro PDF.
2. Fase 3 (lista de compras, fornecedores, pagamento de trabalhadores) e Fase 4 básica (cronograma, diário com fotos).
3. Fase 5/6 assim que houver credenciais: assistente por texto e WhatsApp por texto com confirmação de despesas.
