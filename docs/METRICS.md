# Indicadores — origem e fórmulas

Fonte: views `v_project_finance` e `v_stage_finance` (banco) e `src/domains/dashboard/metrics.ts` (agregação). Valores em centavos.

| Indicador | Fórmula | Observação |
|---|---|---|
| Obras ativas | obras com status planejamento, em andamento, pausada ou em finalização | |
| Orçamento total | Σ `projects.budget_cents` das obras ativas | Muda só por revisão registrada |
| Total pago | Σ pagamentos não estornados de despesas ativas | Dinheiro que efetivamente saiu |
| Comprometido | Σ valor das despesas não canceladas/estornadas | Inclui pagas e a pagar |
| Contas a pagar | Comprometido − Pago | "Atrasado" = parte em aberto com vencimento < hoje |
| Saldo do orçamento | Orçamento − Comprometido | Negativo = orçamento ultrapassado |
| Execução financeira (%) | Pago ÷ Orçamento | **Não** é avanço físico |
| % comprometido | Comprometido ÷ Orçamento | Base dos alertas 75/90/100/estouro |
| Avanço físico (%) | Σ(planejado da etapa × avanço) ÷ Σ planejado; sem valores planejados: média simples; override manual da obra prevalece | |
| Previsão de custo final | Σ por etapa max(planejado, comprometido) + comprometido sem etapa | Exibida só se alguma etapa tiver valor planejado |
| Aportes | Σ recebido de lançamentos tipo aporte | Não é receita nem lucro |
| Evolução das despesas | por mês de competência (6 meses): comprometido e pago | |
