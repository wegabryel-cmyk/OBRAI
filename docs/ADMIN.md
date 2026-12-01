# Painel do superadministrador — seção 32

Rota `/admin` (fora da área do cliente). Quem não é superadmin recebe "Página não encontrada".

## Como dar acesso
Somente por SQL, por quem administra o banco (não há autocadastro):
```sql
insert into public.platform_admins (user_id) select id from auth.users where email = 'pessoa@empresa.com';
```

## Disponível
- Visão geral: usuários, workspaces, obras (ativas), assinantes por plano, MRR, ARR, receita em 30 dias, ticket médio, novas assinaturas, cancelamentos e churn aproximado, conversão de testes, consumo de IA (créditos e tokens), mensagens WhatsApp, filas pendentes e com falha, eventos de pagamento sem correspondência, status das integrações (credenciais presentes ≠ testadas).
- Planos: preço, limites, dias de teste, disponibilidade.
- Cupons: criar, atualizar, desativar.
- Assinaturas: lista com uso; conceder créditos de IA.
- Toda ação exige justificativa e gera registro em `admin_audit_logs` (somente superadmins leem).

## Em breve (não clicável)
Custo estimado e margem por cliente, suspensão de contas, feature flags, logs técnicos, chamados, comunicados, modelos de IA, usuários administrativos.

## Privacidade
O painel não mostra dados das obras dos clientes (lançamentos, documentos, diário). Acesso excepcional para suporte não existe na interface; se for necessário, deve ser autorizado pelo cliente, justificado e registrado.
