# Roadmap — Obraí

Legenda: ✅ concluído · 🟡 parcial · ⏳ pendente · ⛔ bloqueado por dependência externa

| Fase | Escopo | Status |
|---|---|---|
| 0 — Fundação | Ambiente, Next.js, Supabase local, design system, documentação, testes | ✅ |
| 1 — Autenticação e SaaS | Cadastro, login, confirmação, recuperação, MFA, workspaces, perfis, convites, revogação, RLS, onboarding, shell responsivo | ✅ (login social ⛔ credenciais OAuth) |
| 2 — Obras e financeiro | Obras, painel, orçamento por etapa e revisões, lançamentos, parcelas, pagamentos parciais, estornos, categorias, contas, transferências, comprovantes, importação CSV, relatório imprimível | ✅ |
| 3 — Compras e mão de obra | Fornecedores, lista de compras, cotações, pedidos, recebimento, estoque, trabalhadores, presença, diárias | ✅ |
| 4 — Cronograma e diário | Tarefas (lista, quadro, calendário, linha do tempo), dependências, linha de base, diário com mídia, documentos | ✅ |
| 5 — IA | Motor Claude, ferramentas sob RLS, ações pendentes com confirmação, franquia | ✅ código e testes · ⛔ chave de API para uso real · ⏳ áudio, imagens, documentos |
| 6 — WhatsApp | Webhook assinado, vínculo por código, fila com novas tentativas, comandos, botões de confirmação | ✅ código e testes · ⛔ conta Meta Business, número e app · ⏳ mídias |
| 7 — Automações | Avisos no app, lembretes, resumos, preferências, job agendado | ✅ no app · ⏳ WhatsApp/e-mail (modelos Meta e SMTP) |
| 8 — Comercialização | Planos, Asaas, webhook, cupons, teste, cancelamento, créditos de IA, painel superadmin | ✅ código e testes · ⛔ conta Asaas · ⏳ suspensão, feature flags, chamados, comunicados |
| 9 — Site | Início, funcionalidades, planos, sobre, contato, ajuda, SEO, sitemap, Open Graph | ✅ (analytics ⏳: só com consentimento) |
| 10 — Validação | Suítes completas, revisão de segurança, documentação de bloqueios | 🟡 local ✅ · ⛔ produção, obras piloto, pentest, revisão jurídica |
| 11 — Expansão | Investidores (rentabilidade), offline avançado, marketplace | ⏳ |

## Próximos passos (dependem do responsável)
1. Contas e credenciais: Supabase Cloud, Vercel, Anthropic, Meta WhatsApp, Asaas, Sentry, SMTP (ver `PROGRESS.md › Bloqueios`).
2. Staging com dados de teste; validar IA, WhatsApp e Asaas (sandbox) contra os serviços reais.
3. Revisão jurídica de Termos/Privacidade; pentest; obras piloto.
4. Autorização para publicar em produção.
