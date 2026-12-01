/** Conteúdo do site público. Sem depoimentos, números de clientes ou promessas de economia inventados (seção 33). */

export const SITE_NAV = [
  { href: "/funcionalidades", label: "Funcionalidades" },
  { href: "/planos", label: "Planos" },
  { href: "/sobre", label: "Sobre" },
  { href: "/ajuda", label: "Ajuda" },
  { href: "/contato", label: "Contato" },
];

export const PAINS = [
  { title: "Gastos espalhados", text: "Notas no bolso, Pix no celular, recibos no WhatsApp. No fim do mês ninguém sabe quanto a obra já custou." },
  { title: "Orçamento que estoura sem aviso", text: "Você só descobre que passou do limite quando o dinheiro já acabou." },
  { title: "Compras e entregas no improviso", text: "Material comprado duas vezes, entrega que não chegou, preço que ninguém comparou." },
  { title: "Diárias e combinados de cabeça", text: "Quem trabalhou, quantos dias, quanto já foi pago. Tudo depende da memória." },
];

export const FAQ = [
  { q: "O Obraí é para construtoras?", a: "Não. O Obraí foi feito para quem é dono da obra: quem está construindo ou reformando a própria casa, um imóvel para investir ou um pequeno comércio. A linguagem é simples e sem termos técnicos." },
  { q: "Preciso pagar para começar?", a: "Não. O plano Free permite acompanhar uma obra com financeiro básico, lista de compras e cronograma, sem cartão de crédito." },
  { q: "Meus dados ficam seguros?", a: "Cada conta só enxerga os próprios dados, com controle de acesso aplicado no banco de dados. Você escolhe o que cada pessoa convidada pode ver e pode exportar seus dados quando quiser." },
  { q: "Posso dividir a obra com minha família ou sócio?", a: "Sim. Você convida pessoas e escolhe o perfil de cada uma: sócio, colaborador, mestre de obras, engenheiro ou apenas visualização. Dá para esconder o financeiro de quem não precisa ver." },
  { q: "Como funciona o assistente?", a: "Você escreve do seu jeito, por exemplo “paguei 350 de areia hoje no Pix”. O assistente entende, prepara o registro e pede a sua confirmação. Nada é gravado sem você confirmar." },
  { q: "O assistente pelo WhatsApp já está disponível?", a: "O assistente no app e a conexão com o WhatsApp oficial estão prontos e em fase de ativação com a Meta. Quando estiver liberado para a sua conta, aparecerá em Mais › WhatsApp." },
  { q: "Se eu cancelar, perco meus dados?", a: "Não. Ao cancelar ou se um pagamento atrasar, seus dados continuam guardados e passam a valer os limites do plano Free. Você também pode exportar tudo." },
  { q: "Funciona no celular?", a: "Sim. O Obraí foi pensado primeiro para o celular e pode ser instalado na tela inicial como um aplicativo." },
];

export const HELP_TOPICS = [
  {
    title: "Primeiros passos",
    items: [
      { q: "Como cadastrar minha primeira obra?", a: "Depois de criar a conta, o Obraí faz cinco perguntas rápidas. Só o seu nome e o nome da obra são obrigatórios; o resto você completa depois em Obras › Editar." },
      { q: "Como registrar um gasto?", a: "Toque no botão Registrar (+) e escolha Despesa. Informe a descrição e o valor. Se já pagou, marque “já paguei”; se não, informe o vencimento para receber avisos." },
    ],
  },
  {
    title: "Financeiro",
    items: [
      { q: "Qual a diferença entre comprometido e pago?", a: "Comprometido é tudo o que você já assumiu (inclusive parcelas futuras). Pago é o dinheiro que efetivamente saiu. O Obraí mostra os dois separados." },
      { q: "Errei um lançamento. Posso apagar?", a: "Para manter o histórico, lançamentos não são apagados: se ainda não foram pagos, você cancela; se já tiveram pagamento, você estorna. Os dois ficam registrados." },
      { q: "Posso importar uma planilha?", a: "Sim. Em Financeiro › Importar, envie um arquivo CSV. Você vê uma prévia, o Obraí aponta possíveis duplicidades e só grava depois da sua confirmação." },
    ],
  },
  {
    title: "Compras, materiais e equipe",
    items: [
      { q: "Como comparar preços?", a: "Na obra, abra Compras, monte a lista e registre as cotações de cada fornecedor. O Obraí mostra a mais barata e gera o pedido." },
      { q: "Como controlar diárias?", a: "Em Mão de obra cadastre os trabalhadores; na obra, em Equipe, marque presença por dia e pague as diárias em um clique." },
    ],
  },
  {
    title: "Avisos e assistente",
    items: [
      { q: "Como recebo lembretes?", a: "O sino no topo mostra avisos de vencimentos, entregas, estoque, tarefas e orçamento. Em Mais › Avisos e lembretes você escolhe o que receber, o horário e o fuso." },
      { q: "O assistente pode registrar algo sozinho?", a: "Não. O assistente só prepara. Cada registro aparece para você confirmar ou cancelar." },
    ],
  },
  {
    title: "Conta, planos e privacidade",
    items: [
      { q: "Como mudo de plano?", a: "Em Mais › Plano e limites (somente o proprietário). O plano muda quando o pagamento é confirmado." },
      { q: "Como exporto ou excluo meus dados?", a: "Em Mais › Privacidade você exporta seus dados e gerencia autorizações. Para excluir a conta, siga as orientações da Política de Privacidade." },
    ],
  },
];

export const FEATURE_GROUPS = [
  { id: "financeiro", title: "Gestão financeira", points: ["Despesas, aportes, receitas e reembolsos", "Parcelas, pagamentos parciais, cancelamento e estorno com histórico", "Comprometido x pago sempre separados", "Comprovantes, importação de planilha e relatório para imprimir"] },
  { id: "orcamento", title: "Orçamento por etapa", points: ["Orçamento aprovado com versões e reserva para imprevistos", "Transferência de valor entre etapas", "Avisos em 75%, 90% e quando estoura"] },
  { id: "compras", title: "Compras e materiais", points: ["Lista de compras com prioridade", "Cotações lado a lado e pedido de compra", "Recebimento parcial, estoque da obra e estoque mínimo"] },
  { id: "mao-de-obra", title: "Mão de obra", points: ["Cadastro de profissionais", "Presença por dia (dia inteiro, meio período, falta)", "Pagamento de diárias integrado ao financeiro"] },
  { id: "cronograma", title: "Cronograma e diário", points: ["Lista, quadro, calendário e linha do tempo", "Tarefas atrasadas e linha de base", "Diário com fotos, vídeos e áudios"] },
  { id: "assistente", title: "Assistente inteligente", points: ["Escreva do seu jeito e confirme antes de gravar", "Consulta de gastos, pendências e preços", "WhatsApp oficial em fase de ativação"] },
  { id: "equipe", title: "Família, sócios e equipe", points: ["Convites com perfis de acesso", "Acesso por obra e esconder o financeiro", "Registro de quem fez o quê"] },
];
