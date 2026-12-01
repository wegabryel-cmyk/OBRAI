# Integração com WhatsApp (Meta Cloud API) — Fase 6

**Status: não implementada. Nenhuma prova de conceito foi possível — não há credenciais da Meta.** Nada aqui deve ser lido como integração funcionando.

## O que é necessário do responsável
1. Conta Meta Business verificada e app no developers.facebook.com com o produto WhatsApp.
2. Número de telefone dedicado (não pode estar em uso no app WhatsApp comum).
3. `WHATSAPP_ACCESS_TOKEN` (token de sistema permanente), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `META_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_API_VERSION`.
4. Templates de mensagem aprovados (lembretes de pagamento, resumo semanal, código de vinculação).
5. Validação dos termos comerciais e preços por conversa da Meta.

## Desenho planejado
- `GET /api/webhooks/whatsapp`: verificação (`hub.verify_token`).
- `POST /api/webhooks/whatsapp`: valida `X-Hub-Signature-256` (HMAC SHA-256 com `META_APP_SECRET`) sobre o corpo bruto; grava o evento em `whatsapp_webhook_events` com unicidade em `wamid` (idempotência) e responde 200 rapidamente; processamento em fila.
- Vinculação de telefone: código de 6 dígitos gerado no app (`whatsapp_link_codes`, expira em 10 min), enviado pelo usuário ao número da Obraí. Número desvinculado não acessa nada.
- Contexto: cada telefone vinculado → usuário → workspace/obra padrão; ações passam pela mesma camada de serviço com as permissões do usuário.
- Confirmação: despesas extraídas viram `ai_pending_actions` com botões interativos "Confirmar/Corrigir/Cancelar"; expiram; só o autor confirma; `idempotency_key = wamid`.
- Consentimento: registrado em `user_consents` (`whatsapp_messages`); revogável em Mais › Privacidade (já implementado).
