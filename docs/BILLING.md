# Planos e cobrança — Fase 8

## Implementado
- Tabela `plans` com preços e limites como dados (Free R$0, Essencial R$29,90, Inteligente R$59,90, Investidor R$129,90, Por obra 12 meses R$399,00 — valores provisórios).
- `subscriptions` por workspace (status: trialing, active, past_due, unpaid, cancelled, expired). Todo workspace nasce no Free.
- Limites aplicados no banco: obras ativas e pessoas. Inadimplência/cancelamento → limites do Free, **sem apagar dados**.
- Tela Mais › Plano e limites (somente leitura).

## Pendente (bloqueado: conta Asaas)
- Interface `BillingGateway` + adaptador Asaas (clientes, assinaturas Pix/cartão/boleto, cobrança única para plano por obra).
- Webhook `POST /api/webhooks/asaas` autenticado por `asaas-access-token` (= `ASAAS_WEBHOOK_TOKEN`), idempotente por id do evento (`billing_webhook_events`), que é o **único** caminho para ativar/alterar assinatura (cliente admin restrito).
- Falha ou atraso do gateway não ativa assinatura indevidamente (estado só muda por evento confirmado).
- Trial configurável, upgrade/downgrade, cupons, créditos de IA, histórico de cobranças.
- Variáveis: `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, `ASAAS_ENVIRONMENT`.
