# Planos e cobrança — Fase 8 (seção 30)

**Status: implementado e testado localmente com eventos simulados. NÃO testado contra o Asaas real** (sem conta/credenciais neste ambiente). Sem `ASAAS_API_KEY` + `ASAAS_WEBHOOK_TOKEN` + `SUPABASE_SECRET_KEY`, a tela mostra "Contratação online: em breve" e nenhuma cobrança é criada.

## Regras
- Preços, limites e dias de teste são **dados** (`plans`), editáveis no painel do superadmin, com auditoria. Valores atuais são provisórios.
- Limites (obras ativas, pessoas, armazenamento, créditos de IA) são aplicados no banco (triggers/RPCs). A interface só reflete.
- **A assinatura só é ativada por evento confirmado do gateway** (`PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED`) recebido no webhook autenticado. Criar a cobrança, voltar da página de pagamento ou falha/atraso do gateway não ativa nada (cenário 18, testado).
- O valor cobrado é calculado no banco (`start_checkout`), com cupom validado no banco. Evento com valor menor que o cobrado é recusado (`amount_mismatch`).
- Cancelamento, inadimplência ou expiração **não apagam dados**: os limites do Free passam a valer; a exportação continua disponível em Mais › Privacidade.
- O CPF/CNPJ do pagador é enviado só ao Asaas; o Obraí não guarda.

## Fluxo
1. Proprietário escolhe plano, forma de pagamento (Pix, boleto, cartão), CPF/CNPJ e cupom em *Mais › Plano e limites*.
2. `start_checkout` cria a cobrança `pending` (preço/desconto do banco; checkouts pendentes anteriores são cancelados; máx. 10 por hora).
3. O servidor cria cliente + assinatura mensal (ou pagamento único no plano por obra) no Asaas com `externalReference = id da cobrança` e grava os ids devolvidos (`attach_checkout`, somente chave secreta). A pessoa é levada à fatura do Asaas (dados de cartão nunca passam pelo Obraí).
4. Webhook `POST /api/webhooks/asaas` (cabeçalho `asaas-access-token`) → `apply_billing_event` (idempotente pelo id do evento):

| Evento | Efeito |
|---|---|
| PAYMENT_CONFIRMED / PAYMENT_RECEIVED | cobrança paga; assinatura `active` no plano; período +1 mês (ou +12 meses no plano por obra); cupom contabilizado |
| PAYMENT_OVERDUE | cobrança vencida; assinatura `past_due` (continua com os limites do plano por 7 dias após o fim do período) |
| PAYMENT_REFUNDED / CHARGEBACK | cobrança estornada; assinatura `unpaid` (limites do Free) |
| PAYMENT_DELETED | cobrança cancelada |
| SUBSCRIPTION_DELETED / INACTIVATED | cancela no fim do período |
| Parcela nova de assinatura conhecida | entra no histórico e estende o período |
| Referência desconhecida | nada muda (`unknown_reference`, visível no painel) |

5. Job diário `GET /api/jobs/billing` (`expire_subscriptions`): fim de teste → `expired`; cancelamento no fim do período → `cancelled`; `past_due` há mais de 7 dias após o período → `unpaid`; plano por obra vencido → `expired`.

## Recursos
- Período de teste configurável por plano (0 = sem teste; uma vez por workspace).
- Upgrade/downgrade: nova contratação; a última cobrança confirmada define o plano. Limitação: a assinatura anterior no Asaas precisa ser cancelada (botão Cancelar) para não gerar nova cobrança; automatizar isso fica para depois de validar com o Asaas real.
- Cupons (percentual ou valor fixo, planos aceitos, máximo de usos, validade) — aplicados a todas as parcelas da assinatura.
- Créditos de IA adicionais por mês (concedidos pelo superadmin; compra pelo cliente: em breve).
- Histórico de cobranças com link da fatura.

## Para ativar (responsável)
1. Criar conta Asaas (sandbox primeiro), gerar API key, configurar `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT=sandbox`.
2. Em Integrações › Webhooks do Asaas: URL `https://<domínio>/api/webhooks/asaas`, token = `ASAAS_WEBHOOK_TOKEN` (texto aleatório ≥ 32 caracteres), eventos de cobrança e assinatura.
3. Agendar `GET /api/jobs/billing` diariamente com `Authorization: Bearer <CRON_SECRET>`.
4. Testar no sandbox: Pix, boleto, cartão, vencimento, estorno, cancelamento; conferir se o Asaas copia o `externalReference` da assinatura para as parcelas (o código também resolve pela assinatura).
5. Só então produção (contratação de serviço pago e publicação exigem autorização do responsável).
