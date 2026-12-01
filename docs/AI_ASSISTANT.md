# Assistente de IA — Fase 5 (seções 22, 23, 24 e 31)

**Status: implementado e testado localmente com IA simulada. NÃO testado contra a API real** (sem `ANTHROPIC_API_KEY` neste ambiente). Sem a chave, a tela *Assistente* mostra "em breve" e nada é enviado a provedores.

## Como ativar
`AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY=...` e, opcionalmente, `AI_TEXT_MODEL` (padrão `claude-opus-5-5`; um modelo mais econômico pode ser configurado para reduzir custo). OpenAI: adaptador não implementado (o código registra aviso).

## Arquitetura
- `src/domains/assistant/engine.ts`: `AssistantEngine` (interface) e `ClaudeEngine` (SDK oficial `@anthropic-ai/sdk`, tool runner com ferramentas Zod, até 8 iterações, esforço baixo, fallback do servidor, tratamento de recusa).
- `src/domains/assistant/tools.ts`: ferramentas tipadas que rodam **com o cliente Supabase da pessoa (RLS)**: `list_accessible_projects`, `get_project_summary`, `list_pending_payments`, `list_recent_expenses`, `search_suppliers`, `get_supplier_price_history`, `get_pending_confirmations`, `cancel_pending_action`, `prepare_expense`, `prepare_income`, `prepare_payment`, `prepare_shopping_item`, `prepare_daily_report`, `prepare_task`.
- `src/domains/assistant/service.ts`: `runAssistantTurn` (mesmo serviço para o chat web e o WhatsApp) e `confirmPendingAction`.

## Regras de segurança
- A IA **nunca grava**: as ferramentas `prepare_*` criam `ai_pending_actions`. Só a pessoa confirma (`confirm_pending_action(id, hash)`): uso único, expira em 24h, idempotente, conteúdo imutável; correções geram nova versão (`revise_pending_action`).
- O hash da versão exibida é exigido na confirmação: um botão antigo ou forjado não confirma outra coisa.
- Ordem de verificação a cada mensagem: consentimento `ai_processing` → limite de requisições (30/hora) → franquia mensal do plano + créditos extras (`consume_ai_credit`) → IA.
- Falha do provedor não deixa gravação parcial (cenário 17).
- Conteúdo vindo de documentos/mensagens é tratado como dado, nunca como instrução; o assistente não acessa obras não autorizadas (cenários 15 e 16, testados nas ferramentas com RLS).

## Custos (seção 31)
- `ai_usage` por workspace e mês: créditos (mensagens) e tokens de entrada/saída. Visível no painel do superadmin.
- Franquia por plano em `plans.limits.ai_monthly_credits`; créditos extras em `ai_credit_grants`.
- Em breve: custo estimado em R$, limites diários, áudio (transcrição), leitura de imagens/documentos, compra de créditos pelo cliente.

## Testes
`tests/db/assistant.test.ts` (ações pendentes, hash, expiração, versões, idempotência, créditos) e `tests/db/assistant-tools.test.ts` (ferramentas com clientes reais e RLS). O WhatsApp reutiliza o mesmo serviço (`tests/db/whatsapp.test.ts`).
