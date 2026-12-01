# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Não publicado]
### Adicionado
- Fase 10: validação local completa (74 unitários, 105 de banco/RLS, 14 e2e), revisão de segurança (link de aviso restrito a caminhos internos, fonte única de superadmin em `platform_admins`) e documentação atualizada com a lista de bloqueios externos em PROGRESS.md.
- Fase 9: site comercial com início (dores, solução, demonstração ilustrativa do assistente, módulos, benefícios, planos do banco, perguntas frequentes, chamada final), páginas Funcionalidades, Planos, Sobre, Contato e Central de ajuda; SEO com metadados, Open Graph (imagem gerada), sitemap, robots e dados estruturados (Organization, SoftwareApplication, FAQPage). Sem depoimentos ou números inventados; sem analytics.
- Fase 8: cobrança com adaptador Asaas (assinatura mensal e pagamento único), checkout com preço e cupom calculados no banco, webhook autenticado e idempotente como único caminho de ativação, histórico de cobranças, período de teste, cancelamento no fim do período, expiração diária, créditos de IA extras e painel de superadministrador (métricas, planos, cupons, assinaturas) com auditoria. Não testado contra o Asaas real.
- Fase 7: motor de avisos no app (vencimentos, entregas, estoque mínimo, tarefas atrasadas, orçamento 90%/estouro, resumos semanal e mensal), lembretes personalizados com repetição e fuso local, preferências (fuso, horário, antecedência, tipos, silenciar), sino com contagem de não lidos e job agendado protegido por CRON_SECRET.
- Fase 6: WhatsApp (Meta Cloud API) com webhook assinado (HMAC), fila com dedupe por wamid, novas tentativas com espera exponencial e dead letter, vínculo de número por código de 6 dígitos (hash, 10 min, uso único, bloqueio contra força bruta), comandos (minhas obras, obra atual, trocar obra, menu, desconectar, confirmar, cancelar), assistente com confirmação por botões e tela Mais › WhatsApp. Não testado contra a Meta real (sem credenciais).
- Fase 5: assistente Obraí (Claude) com ferramentas tipadas sob RLS, ações pendentes com confirmação por hash, prazo de 24h, uso único e versões; franquia mensal de IA por plano.
- Fase 4: cronograma (lista, quadro, calendário, linha do tempo, linha de base), diário de obra com fotos/vídeos/áudios e relatório, central de documentos com limite de armazenamento.
- Fase 3: lista de compras, cotações, pedidos de compra, recebimento, estoque, fornecedores, trabalhadores, presença e pagamento de diárias.
- Fase 2 (conclusão): categorias, contas e transferências, comprovantes, importação CSV com pré-visualização, relatório financeiro imprimível, limite de requisições persistente.

## [0.1.0] — 2026-12-01
### Adicionado
- Fase 0: projeto Next.js 16 + TypeScript strict + Tailwind 4, design tokens, componentes base, PWA, logger estruturado, cabeçalhos de segurança, Supabase local, Vitest e Playwright.
- Fase 1: cadastro com aceite LGPD, confirmação de e-mail, login, recuperação de senha, MFA TOTP, workspaces multiusuário, 7 perfis, restrição por obra e por módulo, convites com token hasheado, revogação de acesso, auditoria, onboarding em 5 etapas, shell responsivo (navegação inferior no celular, menu lateral recolhível no desktop), tema claro/escuro.
- Fase 2 (parcial): obras, etapas, orçamento versionado, transferência entre etapas, alertas de orçamento, despesas/aportes/receitas/reembolsos, parcelas, pagamentos parciais, cancelamento e estorno, detecção de duplicidade, exportação CSV, painel com indicadores reais.
- Planos e limites como dados, com aplicação no banco.
- Migrations: `20261201000100_core_tenancy`, `20261201000200_projects_budget`, `20261201000300_finance`, `20261201000400_plans_onboarding_storage`.
