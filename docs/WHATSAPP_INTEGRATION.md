# Integração com WhatsApp (Meta Cloud API) — Fase 6

**Status: implementada e testada localmente. NÃO testada contra o serviço real da Meta** (não há credenciais neste ambiente). Enquanto as variáveis abaixo não existirem, a tela *Mais › WhatsApp* mostra "Em breve", o webhook responde 503 e nenhuma mensagem é enviada.

## O que o responsável precisa providenciar
1. Conta Meta Business verificada e app em developers.facebook.com com o produto WhatsApp.
2. Número de telefone dedicado (não pode estar em uso no app WhatsApp comum).
3. Variáveis: `WHATSAPP_ACCESS_TOKEN` (token de sistema permanente), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `META_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (qualquer texto longo aleatório), `WHATSAPP_API_VERSION` (padrão `v23.0`), `WHATSAPP_DISPLAY_NUMBER` (exibido na tela), `SUPABASE_SECRET_KEY` e `CRON_SECRET` (≥ 16 caracteres).
4. No painel da Meta: URL de callback `https://<domínio>/api/webhooks/whatsapp`, token de verificação igual a `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, assinar o campo `messages`.
5. Agendar o job `GET /api/jobs/whatsapp` (ex.: Vercel Cron a cada minuto) com `Authorization: Bearer <CRON_SECRET>`.
6. Templates aprovados **só** serão necessários para mensagens iniciadas pelo Obraí (lembretes, resumo semanal). Hoje o Obraí apenas *responde* mensagens (janela de 24h), então nenhum template é usado.
7. Validar preços por conversa da Meta (serviço pago: precisa de autorização do responsável).

## Como funciona
```
Meta ──POST──▶ /api/webhooks/whatsapp
                 1. valida X-Hub-Signature-256 (HMAC-SHA256 do corpo bruto com META_APP_SECRET, tempo constante)
                 2. extrai mensagens (texto, botão, mídia); ignora status de entrega
                 3. grava em whatsapp_inbound (wamid único → reenvios da Meta não duplicam)
                 4. responde 200 e processa depois da resposta (after) ─┐
/api/jobs/whatsapp (cron) ── reprocessa a fila ────────────────────────┤
                                                                       ▼
                    runWhatsAppWorker: claim (FOR UPDATE SKIP LOCKED) → handleInbound → whatsapp_outbound → Graph API
```
- **Novas tentativas:** falha → `failed` com espera exponencial (1, 2, 4, 8 min); na 5ª falha → `dead` (dead letter). Jobs presos em `processing` por 10 min voltam à fila.
- **Envio:** `whatsapp_outbound` com as mesmas regras. Erros 429/5xx tentam de novo; 4xx (ex.: fora da janela de 24h) vão direto para `dead`. Sem credenciais, as respostas ficam na fila e nada é enviado.
- **Retenção (LGPD):** mensagens processadas são apagadas após 30 dias; tentativas e códigos após 1 dia (`purge_whatsapp_history`).

## Vínculo do número
1. Em *Mais › WhatsApp* a pessoa (com a autorização "Mensagens pelo WhatsApp" ativa) toca em **Gerar código**.
2. `create_whatsapp_link_code` gera 6 dígitos aleatórios, guarda só o **hash SHA-256**, vale **10 minutos**, uso único; gerar outro invalida o anterior; máx. 5 por hora.
3. A pessoa envia `conectar 123456` ao número do Obraí. `consume_whatsapp_link_code` (somente chave secreta) cria o vínculo número ↔ pessoa ↔ workspace e escolhe a primeira obra ativa.
4. Contra força bruta: 5 códigos errados por número por hora → bloqueio.
5. Um número pertence a uma pessoa (reconectar substitui o vínculo). Se a pessoa sai do workspace, o vínculo é apagado em cascata. Auditoria registra só os 4 últimos dígitos.

## Segurança das ações
- Cada mensagem de um número vinculado abre uma **sessão Supabase como a própria pessoa** (link mágico gerado no servidor, nenhum e-mail enviado; sessão encerrada ao final). O assistente e os comandos rodam com **RLS**, exatamente como no app: ninguém acessa obra que não poderia acessar pelo app.
- O assistente é o mesmo serviço do chat web (`runAssistantTurn`, canal `whatsapp`): consentimento de IA, limite de requisições e créditos do plano valem igualmente.
- Registros nunca são gravados direto: viram `ai_pending_actions` e chegam com botões **Confirmar / Cancelar**. O botão leva o id e o **hash da versão exibida**; um botão forjado ou de versão antiga não confirma nada. Confirmar duas vezes não duplica.
- Para corrigir, a pessoa escreve o que mudar; o assistente prepara uma nova versão.

## Comandos (sem IA)
`menu`/`ajuda`, `minhas obras`, `obra atual`, `trocar obra 2` (ou parte do nome), `confirmar`/`sim`, `cancelar`/`não`, `desconectar`. Áudio, foto e documento recebem a resposta "em breve" (transcrição/visão ainda não ligadas).

## Testes
- Unitários (`src/domains/whatsapp/whatsapp.test.ts`): assinatura HMAC, parser do payload, comandos, ids de botão.
- Banco (`tests/db/whatsapp.test.ts`): código (hash, uso único, invalidação, força bruta, permissão), RLS do vínculo, conversa completa com IA simulada, confirmação por botão sem duplicar, botão forjado, dedupe por wamid, novas tentativas → dead letter, envio simulado.

## Limitações conhecidas
- Não testado com a Meta: formato real de payloads, limites e erros podem exigir ajustes.
- Números brasileiros antigos sem o 9º dígito podem chegar em formato diferente do cadastrado; o vínculo usa exatamente o `from` recebido, então funciona, mas a tela mostra o número como a Meta envia.
- Mensagens proativas (lembretes) pelo WhatsApp exigem templates aprovados: hoje os lembretes aparecem só no app (Fase 7).
