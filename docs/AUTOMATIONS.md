# Automações e avisos — Fase 7 (seção 27)

**Status: implementado e testado localmente (canal: no app).** WhatsApp e e-mail como canais de aviso aparecem como "em breve": avisos iniciados pelo Obraí no WhatsApp exigem modelos aprovados pela Meta e consentimento (seção 27), e e-mail exige SMTP de produção.

## Como funciona
- `public.generate_notifications(p_now)` (somente chave secreta) é chamado pelo job `GET /api/jobs/notifications` com `Authorization: Bearer <CRON_SECRET>`. Sugestão: a cada 15 minutos (Vercel Cron no plano Pro, ou `pg_cron` + `pg_net` no Supabase).
- É **idempotente**: cada aviso tem `dedupe_key` única por pessoa; rodar duas vezes não duplica.
- Destinatários: membros ativos com acesso à obra; avisos financeiros só para quem não tem o módulo `finance` bloqueado.

| Aviso | Regra | Repetição |
|---|---|---|
| Pagamento perto do vencimento | despesa em aberto vencendo em até N dias (padrão 3, configurável) | 1 vez por vencimento |
| Pagamento vencido | despesa em aberto com vencimento passado (até 60 dias) | 1 vez por vencimento |
| Entrega prevista / atrasada | pedido aberto ou parcial com entrega em até 2 dias / já passada | 1 vez por data prevista |
| Estoque abaixo do mínimo | saldo < mínimo do material (definido em Obra › Materiais) | no máximo 1 por semana |
| Tarefa atrasada | tarefa não concluída/cancelada com prazo passado | 1 vez por prazo |
| Orçamento perto do limite / ultrapassado | comprometido ≥ 90% / > 100% do orçamento | 1 vez por valor de orçamento (nova revisão = novo aviso) |
| Lembrete personalizado | data/hora local; repete diário/semanal/mensal | a cada ocorrência |
| Resumo semanal | segunda-feira, a partir do horário escolhido | 1 por semana ISO |
| Resumo mensal | dia 1º, a partir do horário escolhido | 1 por mês |

## Preferências (Mais › Avisos e lembretes)
Fuso horário (todos os fusos do Brasil; padrão America/Manaus), horário dos resumos, antecedência dos vencimentos, tipos de aviso, silenciar por 1/7/30 dias e voltar a receber. Canal: no app (WhatsApp/e-mail em breve).

## Segurança e LGPD
- Pessoas só leem/marcam como lidas/apagam as próprias notificações; não conseguem criar nem alterar o texto.
- Lembretes: só o dono vê; só pode cancelar (não alterar data depois de criado).
- Avisos lidos há mais de 90 dias são apagados.

## Testes
`tests/db/notifications.test.ts`: todos os tipos, idempotência, permissões do financeiro, RLS, tipos desativados, silenciamento, fuso inválido, lembrete no fuso local com repetição semanal, lembrete no passado/de terceiros/cancelado, estoque mínimo. E2E: `tests/e2e/avisos-whatsapp.spec.ts`.
