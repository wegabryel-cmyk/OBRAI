# PROGRESS.md — Estado do projeto

_Última atualização: 2026-12-01 (fim da Fase 10 local)._

## Resumo
Todas as fases de 0 a 9 estão implementadas e testadas **localmente**. Nada foi publicado em produção, nenhum serviço pago foi contratado e nenhuma mensagem real foi enviada. As integrações externas (IA, WhatsApp, pagamentos) têm adaptadores, filas, webhooks, telas e testes com dublês, mas **não foram testadas contra os serviços reais** porque não há credenciais neste ambiente. Sem credenciais, cada uma aparece como "em breve" na interface.

## Fases
| Fase | Status |
|---|---|
| 0 Fundação | ✅ |
| 1 Autenticação e SaaS | ✅ (login social bloqueado: OAuth) |
| 2 Obras e financeiro | ✅ |
| 3 Compras e mão de obra | ✅ |
| 4 Cronograma, diário e documentos | ✅ |
| 5 Assistente de IA | ✅ local · ⛔ chave Anthropic |
| 6 WhatsApp | ✅ local · ⛔ conta Meta |
| 7 Automações | ✅ no app · ⏳ WhatsApp/e-mail |
| 8 Planos, cobrança e superadmin | ✅ local · ⛔ conta Asaas |
| 9 Site comercial e SEO | ✅ |
| 10 Validação | 🟡 suítes locais ✅ · ⛔ produção, piloto, pentest, revisão jurídica |

Detalhes por fase: `ROADMAP.md` e `CHANGELOG.md`. Documentação técnica: `ARCHITECTURE.md`, `DATABASE.md`, `SECURITY.md`, `TESTING.md`, `DEPLOYMENT.md`, `docs/*.md`.

## Funcionalidades (resumo)
- **Conta e equipe:** cadastro com aceite LGPD, confirmação de e-mail, MFA, workspaces, 7 perfis, acesso por obra e por módulo, convites, revogação imediata, auditoria.
- **Obras e financeiro:** orçamento por etapa com versões, despesas/aportes/receitas/reembolsos, parcelas, pagamentos parciais, cancelamento e estorno, categorias, contas e transferências, comprovantes, importação CSV com prévia e dedupe, exportação, relatório imprimível, painel com indicadores reais.
- **Compras e mão de obra:** lista de compras, cotações, pedido de compra (gera a despesa), recebimento parcial, estoque (não fica negativo) e estoque mínimo, fornecedores e histórico de preços, trabalhadores, presença e pagamento de diárias.
- **Cronograma e diário:** tarefas em 4 visões, dependências sem ciclo, linha de base, diário com fotos/vídeos/áudios, central de documentos com limite de armazenamento por plano.
- **Assistente:** ferramentas sob RLS, ações pendentes com confirmação (hash, prazo, uso único, versões), franquia por plano e créditos extras.
- **WhatsApp:** webhook assinado, vínculo por código, fila com novas tentativas e dead letter, comandos, confirmação por botões, tela Mais › WhatsApp.
- **Avisos:** vencimentos, entregas, estoque, tarefas, orçamento, lembretes personalizados, resumos semanal/mensal; preferências (fuso, horário, tipos, silenciar); sino com não lidos.
- **Cobrança:** checkout Asaas (Pix, boleto, cartão na página do Asaas), cupons, período de teste, cancelamento no fim do período, histórico, expiração diária; ativação só por webhook confirmado.
- **Superadmin (`/admin`):** métricas (MRR, ARR, churn, conversão, IA, WhatsApp, filas), planos, cupons, assinaturas e créditos, tudo com justificativa e auditoria.
- **Site:** início, funcionalidades, planos (do banco), sobre, contato, central de ajuda, termos, privacidade; SEO, Open Graph, sitemap, robots, dados estruturados.

## Testes executados (resultados reais — 2026-12-01)
| Suite | Resultado |
|---|---|
| Unitários (`pnpm test`) | 74/74 ✅ |
| Banco/RLS (`pnpm test:db`) | 105/105 ✅ |
| E2E (Pixel 7 + Desktop Chrome) | 14/14 ✅ |
| Typecheck, lint, build | ✅ |
| CI no GitHub (fases 5–9) | ✅ verde |

Cobertura dos 22 cenários obrigatórios (seção 39): ver `TESTING.md` (21 com teste automatizado; o cenário 17 é garantido pelo desenho, sem teste dedicado).

## ⛔ Bloqueios (dependem do responsável)
Nenhum destes itens foi feito porque exige contratar serviço, publicar em produção, enviar mensagens reais ou credenciais que não existem neste ambiente.

| Item | Por que está bloqueado | O que o responsável precisa fazer |
|---|---|---|
| Supabase Cloud (staging e produção) | Contratação/criação de projeto | Criar projetos (região São Paulo), aplicar migrations (`supabase db push`), configurar Auth, SMTP e URLs |
| Vercel (ou outra hospedagem) | Publicação em produção exige autorização | Criar projeto, variáveis do `.env.example`, domínio, agendar os 3 jobs (`DEPLOYMENT.md`) |
| IA (Anthropic) | Chave de API paga | `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`; validar em staging |
| WhatsApp (Meta Cloud API) | Conta Business verificada, número, app, custos por conversa | Seguir `docs/WHATSAPP_INTEGRATION.md`; validar elegibilidade do produto nos termos da Meta |
| Avisos por WhatsApp | Modelos de mensagem aprovados pela Meta | Criar e aprovar modelos (lembretes, resumos) |
| Avisos por e-mail | SMTP de produção | Configurar provedor (ex.: Resend/SES) |
| Pagamentos (Asaas) | Conta e contratação | Seguir `docs/BILLING.md` (sandbox primeiro) |
| Login social (Google) | Credenciais OAuth | Client ID/Secret no Supabase Auth |
| Sentry | DSN | Criar projeto e definir `SENTRY_DSN` |
| Contato público | E-mail oficial | Definir `NEXT_PUBLIC_CONTACT_EMAIL` |
| Revisão jurídica | Profissional externo | Revisar Termos e Privacidade (marcados como preliminares) |
| Pentest e obras piloto | Ação externa | Após staging |

## Limitações conhecidas
- Integrações (IA, Meta, Asaas) não testadas contra os serviços reais; formatos de payload e erros podem exigir ajustes.
- Áudio, leitura de imagens/documentos pela IA, compra de créditos pelo cliente, suspensão de contas, feature flags, chamados e comunicados: "em breve".
- Troca de plano cria nova cobrança; cancelar a assinatura anterior no Asaas ainda é um passo manual (botão Cancelar).
- Analytics não implementado (quando entrar, só com consentimento).
- Páginas com `notFound()` dentro de rota com `loading.tsx` respondem HTTP 200 exibindo "Página não encontrada" (nenhum dado exposto).

## Próximas atividades
1. Com as credenciais: staging, validação real de IA, WhatsApp e Asaas (sandbox).
2. CSP com nonce, MFA obrigatório para superadmin, Sentry.
3. Obras piloto, revisão jurídica, pentest e autorização para produção.
