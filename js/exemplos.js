/* Vagas fictícias, só para a demonstração. Ficam marcadas como "exemplo". */
window.FARO_EXEMPLOS = [
  { titulo: "Landing page para clínica odontológica", fonte: "Workana", orcamento: "R$ 1.500 – 2.500", propostas: 4, prazo: "15 dias",
    descricao: "Precisamos de uma landing page com agendamento de consultas, que funcione bem no celular. Seções de tratamentos, equipe e convênios." },
  { titulo: "Chatbot de WhatsApp para pizzaria", fonte: "99Freelas", orcamento: "R$ 2.000 – 3.500", propostas: 7, prazo: "20 dias",
    descricao: "Quero um chatbot com inteligência artificial no WhatsApp que mostre o cardápio, monte o pedido e passe para um atendente quando o cliente pedir." },
  { titulo: "Painel de vendas em planilha automatizada", fonte: "Freelancer", orcamento: "US$ 300 – 600", propostas: 11, prazo: "10 dias",
    descricao: "Automação de planilha do Google com relatórios diários de vendas e gráficos. Os dados vêm de duas abas e de um export do sistema." },
  { titulo: "Logo e identidade visual para cafeteria", fonte: "Workana", orcamento: "R$ 800 – 1.200", propostas: 18, prazo: "7 dias",
    descricao: "Logo, paleta e aplicações em copo e cardápio para uma cafeteria de bairro." },
  { titulo: "Site institucional em WordPress com 12 páginas", fonte: "99Freelas", orcamento: "R$ 900", propostas: 23, prazo: "5 dias",
    descricao: "Site em WordPress com 12 páginas, blog e formulário de contato. Prazo curto." },
  { titulo: "App de delivery completo (iOS e Android)", fonte: "Freelancer", orcamento: "US$ 250", propostas: 41, prazo: "14 dias",
    descricao: "App nativo de delivery para iOS e Android com painel do restaurante, pagamentos e rastreio do entregador." }
].map((v, i) => Object.assign({ id: "ex" + (i + 1), exemplo: true, link: "" }, v));
