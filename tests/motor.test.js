const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const F = require("../js/motor.js");

const AGORA = new Date("2026-12-16T12:00:00Z");
const ha = (min) => new Date(AGORA - min * 60000).toISOString();
const pontos = (r, trecho) => (r.motivos.find((m) => m.texto.includes(trecho)) || {}).pontos;

test("lê orçamento em mil, milhão e faixas", () => {
  assert.deepEqual(F.lerOrcamento("R$ 450 mil"), { moeda: "BRL", min: 450000, max: 450000 });
  assert.deepEqual(F.lerOrcamento("até 1,2 milhão"), { moeda: "BRL", min: null, max: 1200000 });
  assert.deepEqual(F.lerOrcamento("a partir de 300k"), { moeda: "BRL", min: 300000, max: null });
  assert.deepEqual(F.lerOrcamento("R$ 400.000 a R$ 550.000"), { moeda: "BRL", min: 400000, max: 550000 });
  assert.equal(F.lerOrcamento("US$ 80 mil").moeda, "USD");
  assert.equal(F.lerOrcamento("não sei"), null);
  assert.equal(F.orcamentoNaMensagem("Quero casa, tenho até 650 mil aprovado").max, 650000);
});

test("contem ignora acento, maiúscula e aceita plural", () => {
  assert.ok(F.contem("Procuro APARTAMENTOS no centro", "apartamento"));
  assert.ok(F.contem("pagamento a vista", "à vista"));
  assert.ok(!F.contem("casamento", "casa"));
});

test("lead quente de indicação passa da nota de corte", () => {
  const r = F.pontuar({ nome: "Ana", telefone: "11988887777", canal: "Indicação", recebido: ha(10),
    mensagem: "Quero comprar apartamento de 3 quartos no Centro, financiamento aprovado até 650 mil. Preciso mudar este mês." }, null, AGORA);
  assert.ok(r.quente, `nota ${r.nota}`);
  assert.equal(r.nota, 100);
  assert.equal(pontos(r, "região atendida"), 10);
  assert.equal(pontos(r, "tem pressa"), 15);
  assert.equal(pontos(r, "indicação"), 10);
  assert.equal(pontos(r, "responda agora"), 10);
});

test("mensagem genérica, sem contato e antiga fica fria", () => {
  const r = F.pontuar({ nome: "Carlos", canal: "Instagram", recebido: ha(5000), mensagem: "Quanto custa?" }, null, AGORA);
  assert.equal(pontos(r, "genérica"), -10);
  assert.equal(pontos(r, "sem telefone"), -10);
  assert.equal(pontos(r, "esfriado"), -10);
  assert.equal(r.nota, 0);
  assert.ok(!r.quente);
});

test("regras de evitar, região de fora e orçamento baixo", () => {
  const r = F.pontuar({ telefone: "11900000000", regiao: "Praia Grande", mensagem: "Casa para temporada, até 200 mil" }, null, AGORA);
  assert.equal(pontos(r, "temporada"), -30);
  assert.equal(pontos(r, "fora das regiões"), -15);
  assert.equal(pontos(r, "abaixo do mínimo"), -20);
  const alto = F.pontuar({ telefone: "1", mensagem: "Casa à vista, R$ 900 mil" }, null, AGORA);
  assert.equal(pontos(alto, "orçamento alto"), 10);
  const frio = F.pontuar({ telefone: "1", mensagem: "Só estou pesquisando casa" }, null, AGORA);
  assert.equal(pontos(frio, "pesquisando"), -15);
});

test("critérios do usuário mudam a nota", () => {
  const crit = JSON.parse(JSON.stringify(F.CRITERIOS_PADRAO));
  crit.interesses = [{ termo: "sala comercial", peso: 30 }];
  crit.regioes = [];
  const r = F.pontuar({ telefone: "1", mensagem: "Preciso de sala comercial" }, crit, AGORA);
  assert.equal(pontos(r, "procura"), 30);
});

test("resposta faz a pergunta do que falta saber", () => {
  const sem = F.resposta({ nome: "mariana costa", canal: "Site", mensagem: "Quero apartamento no Centro" });
  assert.match(sem, /^Olá, Mariana!/);
  assert.match(sem, /de apartamento no Centro/);
  assert.match(sem, /até quanto/);
  const comOrc = F.resposta({ nome: "Rui", mensagem: "Casa até 500 mil" });
  assert.match(comOrc, /para quando/);
  const tudo = F.resposta({ nome: "Rui", mensagem: "Casa até 500 mil, urgente" });
  assert.match(tudo, /visita/);
  const perfil = { empresa: "Casa Boa", atendente: "Léo", modelo: "{nome}, {atendente} da {empresa}. {pergunta}" };
  assert.match(F.resposta({ nome: "Ivo" }, perfil), /^Ivo, Léo da Casa Boa\. Para eu filtrar/);
});

test("link do WhatsApp põe o 55 e codifica o texto", () => {
  assert.equal(F.linkWhatsApp("(11) 98888-7777", "Olá, Ana!"), "https://wa.me/5511988887777?text=Ol%C3%A1%2C%20Ana!");
  assert.equal(F.linkWhatsApp("+55 11 98888-7777", ""), "https://wa.me/5511988887777?text=");
  assert.equal(F.linkWhatsApp("123", "x"), "");
});

test("lê lead colado com rótulos e sem rótulos", () => {
  const l = F.deTexto("Nome: Ana Pereira\nTelefone: (11) 98888-7777\nBairro: Centro\nMensagem: Quero 2 quartos\nAté 500 mil");
  assert.equal(l.nome, "Ana Pereira");
  assert.equal(l.telefone, "(11) 98888-7777");
  assert.equal(l.regiao, "Centro");
  assert.equal(l.mensagem, "Quero 2 quartos\nAté 500 mil");
  const solto = F.deTexto("João Silva\nOi, vi o anúncio. Meu zap é 11 97777-6666, email joao@ex.com");
  assert.equal(solto.nome, "João Silva");
  assert.equal(solto.telefone, "11 97777-6666");
  assert.equal(solto.email, "joao@ex.com");
  assert.equal(F.deTexto("   "), null);
});

test("importa a exportação de leads do Meta e CSV com ponto e vírgula", () => {
  const meta = "id,created_time,full_name,phone_number,email,platform\n" +
    "1,2026-12-15T10:00:00-0300,Ana Lima,p:+5511988887777,ana@ex.com,ig\n2,2026-12-15T11:00:00-0300,,,,fb\n";
  const leads = F.deCSV(meta);
  assert.equal(leads.length, 1);
  assert.equal(leads[0].nome, "Ana Lima");
  assert.equal(leads[0].telefone, "5511988887777");
  assert.equal(leads[0].canal, "ig");
  assert.ok(!isNaN(new Date(leads[0].recebido)));
  const br = F.deCSV('Nome;Telefone;Mensagem\nRui;11 9000-0000;"Casa; 3 quartos"\n');
  assert.equal(br[0].mensagem, "Casa; 3 quartos");
  assert.throws(() => F.deCSV("cidade,valor\nx,1"), /nome, telefone ou e-mail/);
});

test("exporta CSV que volta igual", () => {
  const csv = F.paraCSV([{ nome: 'Ana "A"', telefone: "11", mensagem: "linha 1\nlinha 2, com vírgula", nota: 80 }]);
  const [l] = F.deCSV(csv);
  assert.equal(l.nome, 'Ana "A"');
  assert.equal(l.mensagem, "linha 1\nlinha 2, com vírgula");
});

test("exemplos são fictícios, variados, e a página carrega tudo", () => {
  const raiz = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
  for (const src of html.match(/(?:src|href)="(?:js|css|img)\/[^"]+"/g)) {
    const arq = src.split('"')[1];
    assert.ok(fs.existsSync(path.join(raiz, arq)), `falta ${arq}`);
  }
  const ctx = {};
  new Function("window", fs.readFileSync(path.join(raiz, "js/exemplos.js"), "utf8"))(ctx);
  assert.ok(ctx.FARO_EXEMPLOS.length >= 6);
  for (const l of ctx.FARO_EXEMPLOS) assert.match(l.telefone || "(11) 90000-0000", /90000-/, "telefone de exemplo deve ser falso");
  const notas = ctx.FARO_EXEMPLOS.map((l) => F.pontuar(Object.assign({}, l, { recebido: ha(l.haMin) }), null, AGORA).nota);
  assert.ok(notas.some((n) => n >= 70) && notas.some((n) => n < 50), `notas pouco variadas: ${notas}`);
});
