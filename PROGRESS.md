# PROGRESS.md — Estado do projeto

_Última atualização: 2026-12-01 (sessão inicial)._

## Fases concluídas
- **Fase 0 — Planejamento e fundação** ✅
- **Fase 1 — Autenticação e SaaS** ✅ (exceto login social, que depende de credenciais OAuth)

## Fases em desenvolvimento
- **Fase 2 — Obras e financeiro** 🟡 (núcleo funcionando; ver pendências)

## Funcionalidades implementadas (interface + backend + banco + validação + permissões + testes)
### Fundação
- Next.js 16 + TypeScript strict + Tailwind 4; design tokens (paleta da seção 10, tema claro/escuro); componentes base acessíveis.
- Supabase local via Docker; 4 migrations versionadas; tipos TS gerados do banco.
- Logger estruturado com mascaramento de dados sensíveis; cabeçalhos de segurança (HSTS, X-Frame-Options etc.).
- PWA: manifest, ícones, service worker com página offline (sem cache de dados financeiros).
### Autenticação e contas
- Cadastro por e-mail com aceite de Termos/Privacidade (registrado em `user_consents`), confirmação de e-mail (template próprio), login, recuperação/redefinição de senha, sair, sair de todos os aparelhos.
- MFA TOTP (ativar/desativar) em Mais › Segurança.
- Proteção contra open redirect (`safeNext`) e enumeração de usuários na recuperação de senha.
### Workspaces, perfis e permissões
- Workspaces (pessoa, família, sociedade, investidor, pequena empresa); usuário em vários workspaces com troca de workspace ativo.
- 7 perfis (proprietário, administrador, familiar/sócio, colaborador, mestre de obras, engenheiro, visualizador) aplicados no banco (funções `private.*`) e no servidor (`src/domains/access/roles.ts`).
- Restrição por obra (`member_project_access`) e por módulo (`blocked_modules`, ex.: financeiro) no banco.
- Convites com token aleatório (só o hash SHA-256 é salvo), expiração de 7 dias, vinculado ao e-mail convidado; revogação de convite; alteração de perfil; revogação de acesso (efeito imediato).
- Auditoria automática (triggers) de workspaces, membros, convites, obras, etapas, lançamentos, pagamentos e assinaturas.
### Onboarding (seção 9)
- 5 etapas (perfil, tipo, situação, dados básicos, configuração) com apenas nome e nome da obra obrigatórios; RPC atômica `complete_onboarding`; etapas padrão/personalizadas/depois; consentimento de WhatsApp; próximo passo (primeira despesa, convidar, painel).
### Obras e orçamento
- Lista (ativas/encerradas), cadastro, edição, status (7), avanço físico manual opcional.
- Etapas com valor planejado, comprometido, pago, saldo e avanço físico (editável por quem pode registrar).
- Revisão de orçamento versionada (`budget_revisions`), reserva para imprevistos, transferência entre etapas (RPC), alertas 75/90/100%/estouro.
### Financeiro
- Despesas, aportes, receitas e reembolsos; parcelamento (divisão exata em centavos); "já paguei" ou "vou pagar depois"; pagamentos parciais; cancelamento (sem pagamentos) e estorno (preserva histórico); fornecedor criado on-the-fly; detecção de possível duplicidade; idempotency key por envio de formulário.
- Lista com filtros (obra, situação, tipo, categoria, período), totais, exportação CSV (protegida contra CSV injection).
- Fonte única de verdade: views `v_entries`, `v_project_finance`, `v_stage_finance` (security_invoker).
### Painel (seção 11)
- Indicadores reais com fórmula visível (ver `docs/METRICS.md`), alertas, próximos pagamentos, últimos registros, evolução mensal (Recharts), obras ativas com avanço físico x financeiro separados, filtro por obra.
### Planos e LGPD
- Planos e limites como dados (Free, Essencial, Inteligente, Investidor, Por obra 12m); assinatura Free criada automaticamente; limites de obras ativas e de pessoas aplicados por trigger; inadimplência volta aos limites do Free sem apagar dados.
- Página de privacidade: autorizações revogáveis, histórico de aceites, exportação de dados (JSON). Páginas públicas de Termos e Privacidade (rascunho para revisão jurídica).

## Testes executados (resultados reais — 2026-12-01)
| Suite | Comando | Resultado |
|---|---|---|
| Unitários | `pnpm test` | 38/38 ✅ |
| Banco/RLS | `pnpm test:db` | 36/36 ✅ |
| E2E (Pixel 7 + Desktop Chrome) | `pnpm test:e2e` | 6/6 ✅ |
| Typecheck | `pnpm typecheck` | ✅ sem erros |
| Lint | `pnpm lint` | ✅ sem erros |
| Build de produção | `pnpm build` | ✅ |

Cenários obrigatórios da seção 39 cobertos até agora: 1, 2, 3, 4 e 5 (no nível do banco, via idempotency key), 8, 9, 10 (unicidade pedido→despesa no banco), 14 (storage), 19, 20, 21, 22 (e2e em celular e desktop). Pendentes: 6, 7, 11, 12, 13, 15, 16, 17, 18 (dependem das fases 3, 5, 6 e 8).

## Erros conhecidos / limitações
- Páginas com `notFound()` dentro de rota com `loading.tsx` respondem HTTP 200 (streaming) exibindo "Página não encontrada"; nenhum dado é exposto (verificado em e2e).
- Convites geram um link para o proprietário compartilhar; o envio automático por e-mail depende de SMTP de produção.
- Rate limiting próprio da aplicação ainda não implementado (o Supabase Auth limita login/cadastro/e-mails). Necessário antes da produção para rotas de exportação e futuras APIs públicas.
- Foto de capa da obra e comprovantes: bucket privado e políticas prontos; falta a interface de upload.
- Filtros do painel: apenas por obra (período/categoria/etapa/status estão na tela Financeiro).
- Itens do painel que dependem de fases futuras (entregas previstas, tarefas pendentes, fotos recentes) ainda não aparecem.

## Integrações pendentes / dependências externas
| Integração | Situação | O que falta |
|---|---|---|
| Supabase Cloud (produção) | ⛔ | Criar projeto, aplicar migrations, configurar SMTP, URLs de redirecionamento |
| Vercel (ou equivalente) | ⛔ | Projeto e variáveis de ambiente |
| OpenAI / Anthropic | ⛔ | Chaves de API e definição de modelos |
| Meta WhatsApp Cloud API | ⛔ | Conta Business verificada, número, app, tokens e templates aprovados |
| Asaas | ⛔ | Conta (sandbox e produção), API key, token de webhook |
| Sentry | ⛔ | DSN |
| Login social (Google) | ⛔ | Client ID/Secret OAuth |

## Próximas atividades
1. Upload de comprovantes/fotos (Storage) e CRUD de categorias/contas; transferências entre contas.
2. Importação de planilhas (CSV) com pré-visualização e deduplicação.
3. Relatório financeiro PDF.
4. Rate limiting persistente (tabela + função) para rotas sensíveis.
5. Fase 3 (lista de compras, fornecedores, trabalhadores e pagamentos).

## Critérios de conclusão (por funcionalidade — seção 43)
Interface + backend + banco + validações + permissões + loading + erros tratados + testes executados + documentação atualizada.

## Decisões inferidas do prompt
- A mensagem original chegou cortada na seção 15; depois o prompt completo (seções 01–46) foi recebido e salvo em `docs/PROMPT_MESTRE.md`.
- Conforme a seção 46, o foco desta sessão foi Fase 0 e Fase 1; o financeiro básico foi adiantado porque o onboarding precisa permitir "registrar a primeira despesa em poucos minutos".
