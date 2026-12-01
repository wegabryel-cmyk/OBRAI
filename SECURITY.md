# Segurança

## Implementado
| Requisito (seção 36) | Como |
|---|---|
| Controle de acesso server-side | DAL (`requireWorkspace`) + checagem de permissão em toda Server Action/Route Handler |
| RLS | Todas as tabelas privadas; testado em `tests/db/rls.test.ts` |
| IDOR | Consultas sempre filtradas pelo workspace validado + RLS; FKs compostas impedem vínculos cruzados; e2e confirma acesso negado por URL |
| XSS | React escapa por padrão; nenhum `dangerouslySetInnerHTML`; e-mails com templates estáticos |
| CSRF | Server Actions do Next.js (verificação de Origin) e cookies `SameSite=Lax`; Route Handlers mutáveis ainda não existem |
| SQL Injection | Somente PostgREST/RPC parametrizados; funções com `search_path=''` |
| Validação de entradas | Zod no servidor (e no cliente para UX); constraints no banco |
| Segredos somente no servidor | `src/lib/env.server.ts` com `server-only`; `.env*` fora do Git; só `NEXT_PUBLIC_*` vão ao navegador |
| Sessões seguras | Cookies do Supabase SSR renovados no `proxy.ts`; JWT verificado com `getClaims()`; "sair de todos os aparelhos" |
| MFA | TOTP opcional (recomendado a proprietários/administradores) |
| Menor privilégio | Cliente admin só para webhooks/jobs; perfis granulares; bloqueio por obra/módulo |
| Auditoria | Triggers registram antes/depois em `audit_logs` (somente leitura para owner/admin) |
| Logs | JSON estruturado com mascaramento de chaves sensíveis |
| Cabeçalhos | HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy |
| Open redirect | `safeNext` aceita apenas caminhos internos |
| Enumeração de usuários | Recuperação de senha responde igual para e-mails existentes ou não |
| CSV injection | Exportação prefixa células iniciadas por `= + - @` |
| Escalada de privilégio | Trigger impede o usuário de alterar `is_platform_admin`; ninguém convida como proprietário; proprietário não pode ser revogado |
| Convites | Token de 256 bits; só o hash SHA-256 é armazenado; vinculado ao e-mail; uso único; expira em 7 dias |

## Pendente antes da produção (bloqueadores)
- Rate limiting persistente para rotas da aplicação (exportações, webhooks, APIs futuras).
- Content-Security-Policy com nonce.
- Exigir MFA (aal2) para superadministradores e, opcionalmente, para owners.
- Painel de superadministrador sem acesso silencioso a dados (fase 8), com trilha de auditoria de acesso.
- Webhooks: validação de assinatura `X-Hub-Signature-256` (Meta) e token Asaas, idempotência por `event_id` (fases 6 e 8).
- Sentry/monitoramento e alertas de segurança.
- Revisão jurídica das políticas e pentest externo.

## Reportar vulnerabilidades
Enquanto não houver canal oficial, reporte diretamente ao responsável pelo projeto, sem divulgar publicamente.
