# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.1.0] — 2026-12-01
### Adicionado
- Fase 0: projeto Next.js 16 + TypeScript strict + Tailwind 4, design tokens, componentes base, PWA, logger estruturado, cabeçalhos de segurança, Supabase local, Vitest e Playwright.
- Fase 1: cadastro com aceite LGPD, confirmação de e-mail, login, recuperação de senha, MFA TOTP, workspaces multiusuário, 7 perfis, restrição por obra e por módulo, convites com token hasheado, revogação de acesso, auditoria, onboarding em 5 etapas, shell responsivo (navegação inferior no celular, menu lateral recolhível no desktop), tema claro/escuro.
- Fase 2 (parcial): obras, etapas, orçamento versionado, transferência entre etapas, alertas de orçamento, despesas/aportes/receitas/reembolsos, parcelas, pagamentos parciais, cancelamento e estorno, detecção de duplicidade, exportação CSV, painel com indicadores reais.
- Planos e limites como dados, com aplicação no banco.
- Migrations: `20261201000100_core_tenancy`, `20261201000200_projects_budget`, `20261201000300_finance`, `20261201000400_plans_onboarding_storage`.
