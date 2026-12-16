/*
 * Motor do Faro: lê vagas, dá a nota de encaixe explicando cada ponto e monta o rascunho da proposta.
 * Não depende da página, por isso roda (e é testado) também no Node.
 */
(function (raiz) {
  "use strict";

  const CRITERIOS_PADRAO = {
    habilidades: [
      { termo: "landing page", peso: 25 },
      { termo: "site", peso: 12 },
      { termo: "chatbot", peso: 25 },
      { termo: "whatsapp", peso: 15 },
      { termo: "automação", peso: 20 },
      { termo: "python", peso: 18 },
      { termo: "planilha", peso: 12 },
      { termo: "inteligência artificial", peso: 15 },
      { termo: "agendamento", peso: 10 }
    ],
    evitar: ["wordpress", "app nativo", "ios", "urgente para hoje"],
    orcamentoMinimo: { BRL: 1000, USD: 200 },
    maxPropostas: 20,
    notaBoa: 70
  };

  const PERFIL_PADRAO = {
    assinatura: "Edgar · Lince Tech",
    pergunta: "Posso te fazer duas perguntas rápidas sobre o projeto antes de começar?",
    modelo:
      "Olá! Li seu projeto \"{titulo}\" e é exatamente o tipo de trabalho que eu faço{habilidades}.\n\n" +
      "Como eu faria:\n1. Entender os detalhes e fechar o escopo com você.\n" +
      "2. Desenvolver em etapas, com entregas parciais para você acompanhar.\n" +
      "3. Testar tudo e entregar com as instruções de uso.\n\n" +
      "Prazo: {prazo}.\nValor: {valor}.\n\n{pergunta}\n\n{assinatura}"
  };

  // ---------- texto ----------

  function normalizar(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  }

  function contem(texto, termo) {
    const t = normalizar(termo).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return t ? new RegExp(`(^|[^a-z0-9])${t}(s|es)?([^a-z0-9]|$)`).test(normalizar(texto)) : false; // aceita plural
  }

  /** '1.500' -> 1500, '2,5' -> 2.5, '1,299.90' -> 1299.9 */
  function numero(s) {
    let t = String(s).replace(/[^\d.,]/g, "");
    if (/[.,]/.test(t) && t.includes(",") && t.includes(".")) {
      const dec = t.lastIndexOf(",") > t.lastIndexOf(".") ? "," : ".";
      t = t.split(dec === "," ? "." : ",").join("").replace(",", ".");
    } else if (t.includes(",")) {
      const p = t.split(",");
      t = p.length === 2 && p[1].length <= 2 ? t.replace(",", ".") : p.join("");
    } else if ((t.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(t)) {
      t = t.replace(/\./g, "");
    }
    const n = parseFloat(t);
    return isNaN(n) ? null : n;
  }

  /** 'R$ 1.500 – 2.500' -> {moeda:'BRL', min:1500, max:2500}; 'até US$ 50' -> {moeda:'USD', min:null, max:50} */
  function lerOrcamento(texto) {
    const s = String(texto || "");
    if (!/\d/.test(s)) return null;
    const moeda = /us\$|usd|\$\s*\d|dólar|dolar/i.test(s) && !/r\$/i.test(s) ? "USD" : /€|eur/i.test(s) ? "EUR" : "BRL";
    const mil = (v, suf) => (v != null && /^\s*(mil|k)\b/i.test(suf || "") ? v * 1000 : v);
    const nums = [...s.matchAll(/(\d[\d.,]*)(\s*(?:mil|k)\b)?/gi)].map((m) => mil(numero(m[1]), m[2])).filter((v) => v != null);
    if (!nums.length) return null;
    if (/at[eé]|menos de|max/i.test(s) && nums.length === 1) return { moeda, min: null, max: nums[0] };
    if (/mais de|a partir|acima/i.test(s) && nums.length === 1) return { moeda, min: nums[0], max: null };
    return { moeda, min: Math.min(...nums), max: Math.max(...nums) };
  }

  function dinheiro(v, moeda) {
    const s = { BRL: "R$", USD: "US$", EUR: "€" }[moeda] || moeda;
    return `${s} ${Math.round(v).toLocaleString("pt-BR")}`;
  }

  // ---------- nota ----------

  function pontuar(vaga, crit) {
    crit = crit || CRITERIOS_PADRAO;
    const texto = `${vaga.titulo || ""}\n${vaga.descricao || ""}\n${(vaga.tags || []).join(" ")}`;
    const motivos = [];
    let nota = 40;
    const add = (pontos, txt) => { nota += pontos; motivos.push({ pontos, texto: txt }); };

    let soma = 0;
    const achadas = [];
    for (const h of crit.habilidades || []) {
      if (h.termo && contem(texto, h.termo)) { soma += Number(h.peso) || 0; achadas.push(h.termo); }
    }
    if (achadas.length) add(Math.min(soma, 45), `pede ${achadas.join(", ")}`);
    else add(-15, "não cita nenhuma das suas habilidades");

    for (const termo of crit.evitar || []) {
      if (termo && contem(texto, termo)) add(-30, `cita "${termo}", que você prefere evitar`);
    }

    const orc = vaga.orcamento ? lerOrcamento(vaga.orcamento) : null;
    const minimo = orc && crit.orcamentoMinimo ? crit.orcamentoMinimo[orc.moeda] : null;
    if (!orc) motivos.push({ pontos: 0, texto: "orçamento não informado" });
    else if (minimo) {
      const teto = orc.max != null ? orc.max : orc.min;
      if (teto < minimo) add(-20, `orçamento até ${dinheiro(teto, orc.moeda)}, abaixo do seu mínimo de ${dinheiro(minimo, orc.moeda)}`);
      else if ((orc.min || 0) >= minimo * 2) add(10, `orçamento bom: a partir de ${dinheiro(orc.min, orc.moeda)}`);
      else add(3, "orçamento dentro do seu mínimo");
    }

    const n = vaga.propostas;
    if (n != null && n !== "") {
      if (n > (crit.maxPropostas || 20)) add(-25, `já tem ${n} propostas: concorrência alta`);
      else if (n <= 5) add(15, `só ${n} ${n === 1 ? "proposta" : "propostas"} até agora`);
      else if (n <= 12) add(5, `${n} propostas: concorrência moderada`);
    }

    nota = Math.max(0, Math.min(100, Math.round(nota)));
    return { nota, motivos, habilidades: achadas, orcamento: orc, boa: nota >= (crit.notaBoa || 70) };
  }

  // ---------- proposta ----------

  function valorSugerido(orc) {
    if (!orc) return null;
    if (orc.min != null && orc.max != null) return orc.min + (orc.max - orc.min) * 0.4;
    return orc.max != null ? orc.max : orc.min;
  }

  function arredondar(v) {
    const passo = v >= 1000 ? 50 : 10;
    return Math.round(v / passo) * passo;
  }

  function rascunho(vaga, perfil, crit) {
    perfil = Object.assign({}, PERFIL_PADRAO, perfil || {});
    const r = pontuar(vaga, crit);
    const v = valorSugerido(r.orcamento);
    const campos = {
      titulo: vaga.titulo || "seu projeto",
      habilidades: r.habilidades.length ? ` (${r.habilidades.slice(0, 3).join(", ")})` : "",
      prazo: vaga.prazo || "a combinar, conforme o escopo",
      valor: v ? dinheiro(arredondar(v), r.orcamento.moeda) : "a combinar, depois de entender o escopo",
      pergunta: perfil.pergunta,
      assinatura: perfil.assinatura
    };
    return perfil.modelo.replace(/\{(\w+)\}/g, (m, k) => (k in campos ? campos[k] : m));
  }

  // ---------- importação ----------

  /** Transforma um texto colado (anúncio da vaga) em uma vaga. A primeira linha vira o título. */
  function deTexto(texto, extra) {
    const linhas = String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!linhas.length) return null;
    const corpo = linhas.join("\n");
    const orc = corpo.match(/(?:or[cç]amento|budget|valor)[^\n:]*:?\s*([^\n]*\d[^\n]*)/i) || corpo.match(/((?:R\$|US\$|USD)\s*[\d.,]+(?:\s*(?:-|–|a|até)\s*(?:R\$|US\$|USD)?\s*[\d.,]+)?)/i);
    const prop = corpo.match(/(\d+)\s+propostas?/i) || corpo.match(/propostas?:?\s*(\d+)/i);
    const prazo = corpo.match(/prazo[^\n:]*:?\s*([^\n]{1,40})/i);
    return Object.assign({
      titulo: linhas[0].slice(0, 140),
      // as linhas que viraram campos (orçamento, prazo, propostas, link) saem da descrição
      descricao: linhas.slice(1).filter((l) => !/^(or[cç]amento|budget|valor|prazo|propostas?\b|\d+\s+propostas?$|https?:\/\/\S+$)/i.test(l)).join("\n"),
      orcamento: orc ? orc[1].trim() : "",
      propostas: prop ? parseInt(prop[1], 10) : null,
      prazo: prazo ? prazo[1].trim() : "",
      fonte: "",
      link: (corpo.match(/https?:\/\/\S+/) || [""])[0]
    }, extra || {});
  }

  function lerCSV(texto) {
    const linhas = [];
    let campo = "", linha = [], aspas = false;
    const s = String(texto || "").replace(/^﻿/, "");
    const sep = (s.split("\n")[0].match(/;/g) || []).length > (s.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (aspas) {
        if (c === '"' && s[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') aspas = false;
        else campo += c;
      } else if (c === '"') aspas = true;
      else if (c === sep) { linha.push(campo); campo = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && s[i + 1] === "\n") i++;
        linha.push(campo); campo = "";
        if (linha.some((x) => x !== "")) linhas.push(linha);
        linha = [];
      } else campo += c;
    }
    linha.push(campo);
    if (linha.some((x) => x !== "")) linhas.push(linha);
    return linhas;
  }

  const COLUNAS = { titulo: ["titulo", "title", "vaga"], descricao: ["descricao", "description"], orcamento: ["orcamento", "budget", "valor"],
    propostas: ["propostas", "proposals", "bids"], prazo: ["prazo", "deadline"], fonte: ["fonte", "site", "source", "plataforma"], link: ["link", "url"] };

  function deCSV(texto) {
    const [cab, ...resto] = lerCSV(texto);
    if (!cab) return [];
    const idx = {};
    cab.forEach((c, i) => {
      const n = normalizar(c);
      for (const [campo, nomes] of Object.entries(COLUNAS)) if (nomes.includes(n)) idx[campo] = i;
    });
    if (idx.titulo == null) throw new Error("O CSV precisa de uma coluna \"titulo\".");
    return resto.map((l) => {
      const v = {};
      for (const [campo, i] of Object.entries(idx)) v[campo] = (l[i] || "").trim();
      v.propostas = v.propostas ? parseInt(v.propostas, 10) : null;
      return v;
    }).filter((v) => v.titulo);
  }

  function paraCSV(vagas) {
    const cols = ["titulo", "fonte", "orcamento", "propostas", "prazo", "nota", "situacao", "link"];
    const q = (v) => { const s = v == null ? "" : String(v); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return "﻿" + [cols.join(","), ...vagas.map((v) => cols.map((c) => q(v[c])).join(","))].join("\r\n");
  }

  const api = { CRITERIOS_PADRAO, PERFIL_PADRAO, normalizar, contem, numero, lerOrcamento, dinheiro, pontuar, rascunho, deTexto, lerCSV, deCSV, paraCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Faro = api;
})(typeof window !== "undefined" ? window : globalThis);
