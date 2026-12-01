# Assistente de IA — Fase 5

**Status: não implementado (sem chaves de API).**

## Princípios
- Interface `AiProvider` independente de fornecedor (OpenAI inicial; Anthropic suportado). Variáveis: `AI_PROVIDER`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `AI_TEXT_MODEL`, `AI_TRANSCRIPTION_MODEL`, `AI_VISION_MODEL`.
- A IA **nunca grava diretamente**: propõe ações via tool calling com saída estruturada (Zod); o backend valida e cria uma ação pendente que o usuário confirma.
- Ferramentas executam com o cliente Supabase do próprio usuário (RLS) — o assistente não enxerga obras não autorizadas.
- Conteúdo de documentos/imagens é tratado como dado, nunca como instrução (proteção contra prompt injection).
- Minimização: enviar ao provedor só o necessário (ex.: texto extraído, não o documento inteiro).
- Controle de custos: `ai_usage_records` por workspace, franquia mensal (`plans.limits.ai_monthly_credits`), bloqueio ao exceder.
- Falha do provedor não gera gravação parcial (ação pendente só é criada após validação completa).
- Requer consentimento `ai_processing` (já registrado/revogável na interface).

## Ferramentas planejadas
`registrar_despesa`, `consultar_saldo_obra`, `listar_contas_a_pagar`, `registrar_pagamento`, `adicionar_item_lista_compras`, `registrar_diario`, `resumo_da_semana`.
