# Privacidade e LGPD

## Implementado
- Aceite de Termos e Política registrado no cadastro (`user_consents`, com versão).
- Autorizações por finalidade (WhatsApp, IA, marketing) com concessão/revogação e histórico (Mais › Privacidade).
- Exportação dos dados do titular em JSON (`/api/export/meus-dados`), respeitando RLS.
- Correção de dados (Mais › Meus dados).
- Logs sem segredos e com mascaramento.
- Dados de clientes isolados por workspace; arquivos em bucket privado.
- Páginas públicas `/privacidade` e `/termos` (rascunhos — **exigem revisão jurídica**).

## Pendente
- Fluxo de solicitação de exclusão de conta (com prazos legais e retenção de registros obrigatórios).
- Definir controlador, encarregado (DPO) e canal de contato.
- Política de retenção detalhada por tipo de dado.
- Lista final de subprocessadores e transferências internacionais: Supabase (EUA/região escolhida), Vercel, provedor de IA (OpenAI/Anthropic), Meta (WhatsApp), Asaas, Sentry.
- Não usar dados de clientes para treinar modelos; usar opções de "zero retention" dos provedores de IA quando disponíveis.
