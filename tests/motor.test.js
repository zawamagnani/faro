const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const F = require("../js/motor.js");

test("lê orçamentos escritos de vários jeitos", () => {
  assert.deepEqual(F.lerOrcamento("R$ 1.500 – 2.500"), { moeda: "BRL", min: 1500, max: 2500 });
  assert.deepEqual(F.lerOrcamento("US$ 300 - 600"), { moeda: "USD", min: 300, max: 600 });
  assert.deepEqual(F.lerOrcamento("Menos de USD 50"), { moeda: "USD", min: null, max: 50 });
  assert.deepEqual(F.lerOrcamento("até R$ 900,00"), { moeda: "BRL", min: null, max: 900 });
  assert.deepEqual(F.lerOrcamento("R$ 2 mil a 3,5 mil"), { moeda: "BRL", min: 2000, max: 3500 });
  assert.deepEqual(F.lerOrcamento("a partir de R$ 5.000"), { moeda: "BRL", min: 5000, max: null });
  assert.equal(F.lerOrcamento("a combinar"), null);
});

test("encontra termos inteiros, sem acento e sem confundir palavras", () => {
  assert.ok(F.contem("Preciso de AUTOMAÇÃO de planilhas", "automacao"));
  assert.ok(F.contem("Landing-page responsiva", "landing"));
  assert.ok(!F.contem("Estúdios de gravação", "ios"));
  assert.ok(F.contem("App para iOS e Android", "ios"));
  assert.ok(F.contem("Automação de planilhas", "planilha"), "plural");
});

test("vaga boa ganha nota alta e cada ponto é explicado", () => {
  const r = F.pontuar({ titulo: "Landing page com agendamento", descricao: "funcionar bem no celular", orcamento: "R$ 2.000 – 3.000", propostas: 3 });
  assert.ok(r.boa, `nota ${r.nota}`);
  const textos = r.motivos.map((m) => m.texto).join(" | ");
  assert.match(textos, /pede landing page, agendamento/);
  assert.match(textos, /orçamento bom/);
  assert.match(textos, /só 3 propostas/);
  assert.equal(r.nota, 40 + 35 + 10 + 15);
});

test("vaga ruim perde pontos: evitar, orçamento baixo e muita concorrência", () => {
  const r = F.pontuar({ titulo: "App nativo de delivery para iOS", orcamento: "US$ 150", propostas: 41 });
  const textos = r.motivos.map((m) => m.texto).join(" | ");
  assert.match(textos, /app nativo/);
  assert.match(textos, /abaixo do seu mínimo de US\$ 200/);
  assert.match(textos, /41 propostas/);
  assert.equal(r.nota, 0);
  assert.ok(!r.boa);
});

test("os critérios mudam a nota", () => {
  const vaga = { titulo: "Site em WordPress para loja", orcamento: "R$ 3.000" };
  const antes = F.pontuar(vaga).nota;
  const crit = JSON.parse(JSON.stringify(F.CRITERIOS_PADRAO));
  crit.evitar = [];
  crit.habilidades.push({ termo: "wordpress", peso: 30 });
  assert.ok(F.pontuar(vaga, crit).nota > antes + 50);
});

test("habilidades somam no máximo 45 pontos", () => {
  const r = F.pontuar({ titulo: "chatbot whatsapp automação python landing page site planilha" });
  assert.equal(r.motivos[0].pontos, 45);
});

test("rascunho usa o modelo, as habilidades e um valor dentro do orçamento", () => {
  const t = F.rascunho({ titulo: "Chatbot de WhatsApp", orcamento: "R$ 2.000 – 3.500", prazo: "20 dias" });
  assert.match(t, /"Chatbot de WhatsApp"/);
  assert.match(t, /\(chatbot, whatsapp\)/);
  assert.match(t, /Prazo: 20 dias\./);
  assert.match(t, /Valor: R\$ 2\.600\./);
  assert.match(t, /Edgar · Lince Tech$/);
  const sem = F.rascunho({ titulo: "Algo" }, { modelo: "{titulo} | {valor} | {campo_inexistente}" });
  assert.equal(sem, "Algo | a combinar, depois de entender o escopo | {campo_inexistente}");
});

test("importa o anúncio colado", () => {
  const v = F.deTexto(`Landing page para clínica
Orçamento: R$ 1.500 – 2.500
Prazo de entrega: 15 dias
Propostas: 4
https://www.workana.com/job/exemplo
Precisamos de agendamento.`, { fonte: "Workana" });
  assert.equal(v.titulo, "Landing page para clínica");
  assert.equal(v.orcamento, "R$ 1.500 – 2.500");
  assert.equal(v.prazo, "15 dias");
  assert.equal(v.propostas, 4);
  assert.equal(v.link, "https://www.workana.com/job/exemplo");
  assert.equal(v.fonte, "Workana");
  assert.equal(v.descricao, "Precisamos de agendamento.");
  assert.equal(F.deTexto("   \n  "), null);
});

test("importa CSV com aspas, ponto e vírgula e acentos no cabeçalho", () => {
  const vagas = F.deCSV('﻿Título;Descrição;Orçamento;Propostas\n"Site; com ponto e vírgula";"linha 1\nlinha 2";R$ 900;12\nChatbot;;;\n');
  assert.equal(vagas.length, 2);
  assert.equal(vagas[0].titulo, "Site; com ponto e vírgula");
  assert.equal(vagas[0].descricao, "linha 1\nlinha 2");
  assert.equal(vagas[0].propostas, 12);
  assert.equal(vagas[1].propostas, null);
  assert.throws(() => F.deCSV("nome,valor\na,1"), /titulo/);
});

test("exporta CSV que volta igual na importação", () => {
  const csv = F.paraCSV([{ titulo: 'Bot "esperto", rápido', fonte: "Workana", orcamento: "R$ 1.000", propostas: 3, nota: 80, situacao: "aprovada" }]);
  const [v] = F.deCSV(csv);
  assert.equal(v.titulo, 'Bot "esperto", rápido');
  assert.equal(v.propostas, 3);
});

test("os exemplos e a página estão consistentes", () => {
  const raiz = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
  for (const [, arq] of html.matchAll(/(?:src|href)="((?:css|js|img)\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(raiz, arq)), arq);
  const window = {};
  new Function("window", fs.readFileSync(path.join(raiz, "js/exemplos.js"), "utf8"))(window);
  const notas = window.FARO_EXEMPLOS.map((v) => F.pontuar(v).nota);
  assert.ok(notas[0] >= 70 && notas[1] >= 70, `exemplos bons: ${notas}`);
  assert.ok(notas[5] < 30, `exemplo ruim: ${notas}`);
});
