# Publicação, backup e recuperação

> Nenhuma publicação em produção foi feita. Publicar exige autorização explícita do responsável.

## Ambientes
| Ambiente | App | Banco |
|---|---|---|
| Local | `pnpm dev` | Supabase local (Docker) |
| Staging | Vercel Preview | Projeto Supabase separado |
| Produção | Vercel Production (região `gru1`) | Supabase Cloud (região São Paulo), plano com backups/PITR |

## Passo a passo (quando autorizado)
1. Criar projetos Supabase (staging e produção). `supabase link --project-ref <ref>` e `supabase db push` (aplica migrations).
2. Auth: Site URL e Redirect URLs (`https://<domínio>/**`), confirmação de e-mail ativa, senha mínima 8 com letras e números, SMTP próprio (ex.: Resend/SES) e templates de `supabase/templates/`.
3. MFA TOTP habilitado.
4. Vercel: importar o repositório, definir variáveis do `.env.example` (sem `SUPABASE_SECRET_KEY` em Preview, se possível).
5. Domínio + HTTPS. Conferir cabeçalhos de segurança.
6. Sentry (DSN) e alertas.
7. Executar `pnpm check` e e2e contra staging antes de promover.

## Backup e recuperação (seção 37)
- Postgres: backups diários do Supabase + PITR (plano Pro ou superior). RPO alvo: ≤ 5 min com PITR; RTO alvo: ≤ 4 h.
- Exportação lógica semanal adicional (`pg_dump`) para armazenamento externo criptografado, retenção de 90 dias.
- Storage (bucket `workspace-files`): sincronização periódica para bucket externo (rclone/S3), retenção de 90 dias.
- Restauração: testar mensalmente em projeto de staging, registrando data, duração e resultado em `docs/INCIDENTS.md`. **Backup só é considerado válido após restauração testada.**
- Incidentes: registrar em `docs/INCIDENTS.md` (o que, quando, impacto, causa, correção).

## Migrations em produção
- Somente aditivas por padrão. Migrations destrutivas exigem autorização, backup verificado e plano de rollback.
