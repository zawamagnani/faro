/*
 * Motor do Faro: lê os leads, dá a nota explicando cada ponto e sugere a resposta.
 * Não depende da página, por isso roda (e é testado) também no Node.
 */
(function (raiz) {
  "use strict";

  const CRITERIOS_PADRAO = {
    interesses: [
      { termo: "comprar", peso: 10 },
      { termo: "apartamento", peso: 8 },
      { termo: "casa", peso: 8 },
      { termo: "financiamento aprovado", peso: 20 },
      { termo: "à vista", peso: 20 },
      { termo: "visita", peso: 10 },
      { termo: "3 quartos", peso: 5 }
    ],
    regioes: ["Centro", "Jardim América", "Vila Nova", "Bela Vista"],
    evitar: ["temporada", "permuta"],
    orcamentoMinimo: { BRL: 300000, USD: 60000 },
    canais: { "Indicação": 10, "WhatsApp": 5, "Site": 5, "Instagram": 0, "Portal": 0 },
    notaQuente: 70
  };

  const PERFIL_PADRAO = {
    empresa: "Imobiliária Exemplo",
    atendente: "Ana",
    modelo:
      "Olá, {nome}! Aqui é {atendente}, da {empresa}. Obrigada pelo contato{canal}.\n\n" +
      "Já separei algumas opções{interesse}{regiao} que combinam com o que você procura.\n\n{pergunta}",
    perguntas: {
      orcamento: "Para eu filtrar melhor: até quanto você pretende investir?",
      prazo: "E você pensa em se mudar para quando?",
      visita: "Que tal agendarmos uma visita esta semana? Qual dia fica melhor para você?"
    }
  };

  const QUENTE = /urgente|urg[eê]ncia|o quanto antes|este m[eê]s|esse m[eê]s|pr[oó]xim[ao] semana|em (at[eé] )?(\d+|trinta|quinze) dias|j[aá] tenho|imediat|quero fechar|preciso mudar/;
  const FRIO = /s[oó] (estou |to |t[oô] )?(pesquisando|olhando|curiosidade)|futuramente|ano que vem|sem pressa|daqui a (uns )?\d+ anos|s[oó] cotando/;

  // ---------- texto ----------

  function normalizar(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }

  function contem(texto, termo) {
    const t = normalizar(termo).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return t ? new RegExp(`(^|[^a-z0-9])${t}(s|es)?([^a-z0-9]|$)`).test(normalizar(texto)) : false;
  }

  /** '1.500' -> 1500, '2,5' -> 2.5, '1,299.90' -> 1299.9 */
  function numero(s) {
    let t = String(s).replace(/[^\d.,]/g, "");
    if (t.includes(",") && t.includes(".")) {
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

  /** 'R$ 450 mil' -> {moeda:'BRL', min:450000, max:450000}; 'até 1,2 milhão' -> {min:null, max:1200000} */
  function lerOrcamento(texto) {
    const s = String(texto || "");
    if (!/\d/.test(s)) return null;
    const moeda = /us\$|usd|d[oó]lar/i.test(s) ? "USD" : "BRL";
    const vezes = (suf) => (/^\s*milh/i.test(suf || "") ? 1e6 : /^\s*(mil|k)\b/i.test(suf || "") ? 1e3 : 1);
    const nums = [...s.matchAll(/(\d[\d.,]*)(\s*(?:milh[oõ]es|milh[aã]o|mil|k)\b)?/gi)]
      .map((m) => { const n = numero(m[1]); return n == null ? null : n * vezes(m[2]); }).filter((v) => v != null);
    if (!nums.length) return null;
    if (/at[eé]|no m[aá]ximo|menos de/i.test(s) && nums.length === 1) return { moeda, min: null, max: nums[0] };
    if (/a partir|acima de|mais de|no m[ií]nimo/i.test(s) && nums.length === 1) return { moeda, min: nums[0], max: null };
    return { moeda, min: Math.min(...nums), max: Math.max(...nums) };
  }

  /** Procura um valor em dinheiro no meio da mensagem ("tenho até 450 mil"). */
  function orcamentoNaMensagem(msg) {
    const m = String(msg || "").match(/((?:at[eé]|no m[aá]ximo|uns|cerca de|em torno de)?\s*(?:R\$|US\$)?\s*\d[\d.,]*\s*(?:milh[oõ]es|milh[aã]o|mil|k)\b|(?:R\$|US\$)\s*\d[\d.,]*)/i);
    return m ? lerOrcamento(m[1]) : null;
  }

  function dinheiro(v, moeda) {
    const s = { BRL: "R$", USD: "US$" }[moeda] || moeda;
    if (v >= 1e6) return `${s} ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
    if (v >= 1e3) return `${s} ${Math.round(v / 1e3).toLocaleString("pt-BR")} mil`;
    return `${s} ${Math.round(v)}`;
  }

  function tempo(min) {
    if (min < 60) return `${Math.max(1, Math.round(min))} min`;
    if (min < 48 * 60) return `${Math.round(min / 60)} h`;
    return `${Math.round(min / 1440)} dias`;
  }

  // ---------- nota ----------

  function pontuar(lead, crit, agora) {
    crit = crit || CRITERIOS_PADRAO;
    agora = agora || new Date();
    const msg = `${lead.mensagem || ""}\n${lead.interesse || ""}`;
    const motivos = [];
    let nota = 30;
    const add = (pontos, texto) => { nota += pontos; motivos.push({ pontos, texto }); };

    // o que procura
    let soma = 0;
    const achados = [];
    for (const i of crit.interesses || []) if (i.termo && contem(msg, i.termo)) { soma += Number(i.peso) || 0; achados.push(i.termo); }
    if (achados.length) add(Math.min(soma, 40), `procura: ${achados.join(", ")}`);
    else add(-10, "mensagem genérica, sem dizer o que procura");

    for (const t of crit.evitar || []) if (t && contem(msg, t)) add(-30, `fala em "${t}", que vocês não atendem`);

    // região
    const regioes = crit.regioes || [];
    if (regioes.length) {
      const reg = regioes.find((r) => contem(`${msg}\n${lead.regiao || ""}`, r));
      if (reg) add(10, `região atendida: ${reg}`);
      else if (lead.regiao) add(-15, `${lead.regiao} fica fora das regiões atendidas`);
      else motivos.push({ pontos: 0, texto: "não disse a região" });
    }

    // orçamento
    const orc = lerOrcamento(lead.orcamento) || orcamentoNaMensagem(lead.mensagem);
    const minimo = orc && crit.orcamentoMinimo ? crit.orcamentoMinimo[orc.moeda] : null;
    if (!orc) motivos.push({ pontos: 0, texto: "não disse o orçamento" });
    else if (minimo) {
      const teto = orc.max != null ? orc.max : orc.min;
      if (teto < minimo) add(-20, `orçamento de ${dinheiro(teto, orc.moeda)}, abaixo do mínimo de ${dinheiro(minimo, orc.moeda)}`);
      else if ((orc.min || orc.max) >= minimo * 2) add(10, `orçamento alto: ${dinheiro(orc.min || orc.max, orc.moeda)}`);
      else add(5, `orçamento dentro do esperado: ${dinheiro(teto, orc.moeda)}`);
    }

    // urgência
    const n = normalizar(msg);
    const urgente = !!(lead.prazo && QUENTE.test(normalizar(lead.prazo))) || QUENTE.test(n);
    if (urgente) add(15, "tem pressa");
    else if (FRIO.test(n)) add(-15, "ainda está só pesquisando");

    // canal
    const pc = crit.canais ? crit.canais[lead.canal] : 0;
    if (pc) add(pc, `veio por ${String(lead.canal).toLowerCase()}`);

    // contato
    if (lead.telefone || lead.email) add(5, lead.telefone ? "deixou telefone" : "deixou e-mail");
    else add(-10, "sem telefone nem e-mail");

    // tempo desde que chegou
    let minutos = null;
    if (lead.recebido) {
      const t = new Date(lead.recebido);
      if (!isNaN(t)) {
        minutos = Math.max(0, (agora - t) / 60000);
        if (minutos <= 60) add(10, `chegou há ${tempo(minutos)}: responda agora`);
        else if (minutos > 72 * 60) add(-10, `chegou há ${tempo(minutos)}: pode ter esfriado`);
      }
    }

    nota = Math.max(0, Math.min(100, Math.round(nota)));
    return { nota, motivos, interesses: achados, orcamento: orc, urgente, minutos, quente: nota >= (crit.notaQuente || 70) };
  }

  // ---------- resposta ----------

  function primeiroNome(nome) {
    const p = String(nome || "").trim().split(/\s+/)[0] || "";
    return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : "tudo bem";
  }

  function resposta(lead, perfil, crit) {
    perfil = Object.assign({}, PERFIL_PADRAO, perfil || {});
    const perguntas = Object.assign({}, PERFIL_PADRAO.perguntas, perfil.perguntas || {});
    const r = pontuar(lead, crit);
    const reg = (crit || CRITERIOS_PADRAO).regioes.find((x) => contem(`${lead.mensagem || ""}\n${lead.regiao || ""}`, x));
    const tipo = r.interesses.find((t) => /apartamento|casa|sala|terreno|loja|cobertura/.test(normalizar(t)));
    const campos = {
      nome: primeiroNome(lead.nome),
      atendente: perfil.atendente,
      empresa: perfil.empresa,
      canal: ({ "Indicação": " e pela confiança na indicação", "Site": " pelo site", "Portal": " pelo portal" })[lead.canal] || (lead.canal ? ` pelo ${lead.canal}` : ""),
      interesse: tipo ? ` de ${tipo}` : "",
      regiao: reg ? ` no ${reg}` : "",
      pergunta: !r.orcamento ? perguntas.orcamento : !r.urgente && !lead.prazo ? perguntas.prazo : perguntas.visita
    };
    return perfil.modelo.replace(/\{(\w+)\}/g, (m, k) => (k in campos ? campos[k] : m));
  }

  function linkWhatsApp(telefone, texto) {
    let d = String(telefone || "").replace(/\D/g, "");
    if (d.length < 10) return "";
    if (d.length <= 11) d = "55" + d;
    return `https://wa.me/${d}?text=${encodeURIComponent(texto || "")}`;
  }

  // ---------- importação ----------

  const ROTULOS = {
    nome: /^(nome|name|full[ _]?name|cliente)$/, telefone: /^(telefone|tel|celular|whatsapp|phone|phone[ _]?number|fone)$/,
    email: /^(e-?mail|email)$/, mensagem: /^(mensagem|message|observa[cç][oõ]es|obs|descri[cç][aã]o|interesse|comments?)$/,
    orcamento: /^(or[cç]amento|budget|valor|faixa de pre[cç]o)$/, regiao: /^(regi[aã]o|bairro|cidade|city|localiza[cç][aã]o)$/,
    canal: /^(canal|origem|source|platform|plataforma|fonte)$/, prazo: /^(prazo|quando)$/, recebido: /^(recebido|data|created[ _]?time|date)$/
  };
  const campoDe = (rotulo) => Object.keys(ROTULOS).find((k) => ROTULOS[k].test(normalizar(rotulo).replace(/[^a-z_ -]/g, "").trim()));

  /** Lead colado do e-mail ou do formulário: linhas "Campo: valor". O que não tiver rótulo vira a mensagem. */
  function deTexto(texto, extra) {
    const linhas = String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!linhas.length) return null;
    const lead = { nome: "", telefone: "", email: "", mensagem: "", orcamento: "", regiao: "", canal: "", prazo: "" };
    const soltas = [];
    for (const l of linhas) {
      const m = l.match(/^([^:]{2,30}):\s*(.+)$/);
      const campo = m && campoDe(m[1]);
      if (campo) lead[campo] = m[2].trim();
      else soltas.push(l);
    }
    if (!lead.telefone) { const t = soltas.join(" ").match(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/); if (t) lead.telefone = t[0]; }
    if (!lead.email) { const e = soltas.join(" ").match(/[\w.+-]+@[\w-]+\.[\w.]+/); if (e) lead.email = e[0]; }
    if (!lead.nome && soltas.length > 1 && soltas[0].length <= 40 && !/\d/.test(soltas[0])) lead.nome = soltas.shift();
    lead.mensagem = [lead.mensagem, ...soltas].filter(Boolean).join("\n");
    return Object.assign(lead, extra || {});
  }

  function lerCSV(texto) {
    const linhas = [];
    let campo = "", linha = [], aspas = false;
    const s = String(texto || "").replace(/^\uFEFF/, "");
    const cab = s.split("\n")[0];
    const sep = (cab.match(/;/g) || []).length > (cab.match(/,/g) || []).length ? ";" : (cab.match(/\t/g) || []).length > (cab.match(/,/g) || []).length ? "\t" : ",";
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

  /** CSV de formulário, planilha ou exportação de anúncios (Meta Lead Ads: full_name, phone_number, email, created_time). */
  function deCSV(texto) {
    const [cab, ...resto] = lerCSV(texto);
    if (!cab) return [];
    const idx = {};
    cab.forEach((c, i) => { const k = campoDe(c); if (k && idx[k] == null) idx[k] = i; });
    if (idx.nome == null && idx.telefone == null && idx.email == null) throw new Error("O arquivo precisa de uma coluna de nome, telefone ou e-mail.");
    return resto.map((l) => {
      const v = {};
      for (const [campo, i] of Object.entries(idx)) v[campo] = (l[i] || "").trim().replace(/^p:\+?/, "");
      return v;
    }).filter((v) => v.nome || v.telefone || v.email);
  }

  function paraCSV(leads) {
    const cols = ["nome", "telefone", "email", "canal", "regiao", "orcamento", "mensagem", "nota", "situacao", "recebido"];
    const q = (v) => { const s = v == null ? "" : String(v); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return "\uFEFF" + [cols.join(","), ...leads.map((v) => cols.map((c) => q(v[c])).join(","))].join("\r\n");
  }

  const api = { CRITERIOS_PADRAO, PERFIL_PADRAO, normalizar, contem, numero, lerOrcamento, orcamentoNaMensagem, dinheiro, tempo,
    pontuar, resposta, primeiroNome, linkWhatsApp, deTexto, lerCSV, deCSV, paraCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Faro = api;
})(typeof window !== "undefined" ? window : globalThis);
