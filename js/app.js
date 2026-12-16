/* Interface do Faro. Os dados ficam só neste navegador (localStorage). */
(function () {
  "use strict";
  const F = window.Faro;
  const CHAVE = "faro-v1";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cor = (v) => (v >= 70 ? "var(--ok)" : v >= 50 ? "var(--warn)" : "var(--bad)");
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ---------- estado ----------
  function novoEstado() {
    return { vagas: clone(window.FARO_EXEMPLOS), situacao: {}, propostas: {}, criterios: clone(F.CRITERIOS_PADRAO), perfil: clone(F.PERFIL_PADRAO),
      aba: "oportunidades", filtro: "todas", sel: null, seq: 1 };
  }
  let st;
  try { st = Object.assign(novoEstado(), JSON.parse(localStorage.getItem(CHAVE) || "{}")); } catch (e) { st = novoEstado(); }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) { /* modo privado */ } };

  const nota = (v) => F.pontuar(v, st.criterios);
  const situ = (v) => st.situacao[v.id] || "nova"; // nova | aprovada | descartada | enviada
  const ROTULO = { nova: ["novo", "Nova"], aprovada: ["ok", "Aprovada"], enviada: ["env", "Enviada"], descartada: ["no", "Descartada"] };

  function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2200); }

  // ---------- render ----------
  function render() {
    document.querySelectorAll("[data-aba]").forEach((b) => b.classList.toggle("on", b.dataset.aba === st.aba));
    document.querySelectorAll("[data-tela]").forEach((s) => (s.hidden = s.dataset.tela !== st.aba));
    $("#nNovo").textContent = st.vagas.filter((v) => situ(v) === "nova").length;
    $("#nProp").textContent = Object.keys(st.propostas).filter((id) => st.vagas.some((v) => v.id === id)).length;
    $("#nota-exemplo").hidden = !st.vagas.some((v) => v.exemplo);
    ({ oportunidades, propostas, importar, criterios })[st.aba]();
    salvar();
  }

  function oportunidades() {
    const comNota = st.vagas.map((v) => ({ v, r: nota(v) })).sort((a, b) => b.r.nota - a.r.nota);
    const lista = comNota.filter(({ v, r }) => st.filtro === "boas" ? r.boa && situ(v) !== "descartada"
      : st.filtro === "aprovadas" ? ["aprovada", "enviada"].includes(situ(v)) : st.filtro === "descartadas" ? situ(v) === "descartada" : situ(v) !== "descartada");
    if (!st.sel || !st.vagas.some((v) => v.id === st.sel)) st.sel = lista[0] ? lista[0].v.id : null;
    $("#kTot").textContent = st.vagas.length;
    $("#kBom").textContent = comNota.filter((x) => x.r.boa).length;
    $("#kOk").textContent = st.vagas.filter((v) => ["aprovada", "enviada"].includes(situ(v))).length;
    $("#kEnv").textContent = st.vagas.filter((v) => situ(v) === "enviada").length;
    document.querySelectorAll("[data-f]").forEach((c) => c.setAttribute("aria-pressed", c.dataset.f === st.filtro));
    $("#list").innerHTML = lista.length ? lista.map(({ v, r }) => {
      const [c, n] = ROTULO[situ(v)];
      return `<li><button class="job${v.id === st.sel ? " sel" : ""}" data-id="${esc(v.id)}" aria-current="${v.id === st.sel}">
        <span class="ring" style="--v:${r.nota};--c:${cor(r.nota)}"><span>${r.nota}</span></span>
        <span><h3>${esc(v.titulo)}</h3><small>${esc([v.fonte, v.orcamento, v.propostas != null ? v.propostas + " propostas" : ""].filter(Boolean).join(" · ")) || "sem detalhes"}</small></span>
        <span class="st ${c}">${n}</span></button></li>`;
    }).join("") : `<li class="vazio">Nada por aqui. <button class="link" data-aba="importar">Importe uma vaga</button>.</li>`;
    detalhe();
  }

  function detalhe() {
    const v = st.vagas.find((x) => x.id === st.sel);
    if (!v) { $("#det").innerHTML = `<p class="vazio">Escolha uma vaga na fila.</p>`; return; }
    const r = nota(v), s = situ(v), [c, n] = ROTULO[s], p = st.propostas[v.id];
    $("#det").innerHTML = `<div class="lbl">${esc(v.fonte || "Sem fonte")}${v.exemplo ? " · exemplo" : ""} · <span class="st ${c}">${n}</span></div>
      <h2>${esc(v.titulo)}</h2>
      <div class="meta">${v.orcamento ? `<span>Orçamento: ${esc(v.orcamento)}</span>` : ""}${v.prazo ? `<span>Prazo: ${esc(v.prazo)}</span>` : ""}${v.propostas != null ? `<span>${v.propostas} propostas</span>` : ""}${v.link ? `<a href="${esc(v.link)}" target="_blank" rel="noopener">Abrir a vaga ↗</a>` : ""}</div>
      ${v.descricao ? `<p class="desc">${esc(v.descricao)}</p>` : ""}
      <div class="why${r.boa ? "" : r.nota >= 50 ? " mid" : " low"}"><b>Encaixe ${r.nota}/100</b>
        <ul class="motivos">${r.motivos.map((m) => `<li><span class="pts ${m.pontos > 0 ? "mais" : m.pontos < 0 ? "menos" : ""}">${m.pontos > 0 ? "+" : ""}${m.pontos || "·"}</span>${esc(m.texto)}</li>`).join("")}</ul></div>
      <div class="lbl">Rascunho de proposta</div>
      ${p != null ? `<textarea id="prop" class="prop" rows="12" aria-label="Rascunho de proposta">${esc(p.texto)}</textarea>`
        : `<div class="prop empty">${s === "nova" ? "Aprove a vaga para montar o rascunho." : s === "descartada" ? "Vaga descartada." : "Clique em Montar proposta."}</div>`}
      <div class="acts">
        ${s === "nova" || s === "descartada" ? `<button class="btn pri" data-a="aprovar">Aprovar</button>` : ""}
        ${["aprovada", "enviada"].includes(s) ? `<button class="btn ${p ? "" : "pri"}" data-a="montar">${p ? "Montar de novo" : "Montar proposta"}</button>` : ""}
        ${p ? `<button class="btn pri" data-a="copiar">Copiar</button>` : ""}
        ${s === "aprovada" && p ? `<button class="btn" data-a="enviada">Marcar como enviada</button>` : ""}
        ${s !== "descartada" ? `<button class="btn" data-a="descartar">Descartar</button>` : ""}
        <button class="btn ghost" data-a="apagar" aria-label="Apagar esta vaga">Apagar</button>
      </div>`;
  }

  function propostas() {
    const itens = st.vagas.filter((v) => st.propostas[v.id]);
    $("#listaProp").innerHTML = itens.length ? itens.map((v) => {
      const [c, n] = ROTULO[situ(v)];
      return `<article class="panel pcard"><div class="ph"><h2>${esc(v.titulo)}</h2><span class="st ${c}">${n}</span></div>
        <pre>${esc(st.propostas[v.id].texto)}</pre>
        <div class="acts"><button class="btn pri" data-copiar="${esc(v.id)}">Copiar</button><button class="btn" data-abrir="${esc(v.id)}">Editar</button></div></article>`;
    }).join("") : `<p class="vazio">Nenhuma proposta ainda. Aprove uma vaga e clique em Montar proposta.</p>`;
  }

  function importar() { /* formulário estático; nada a montar */ }

  function criterios() {
    const c = st.criterios;
    $("#habs").innerHTML = c.habilidades.map((h, i) => `<div class="hab">
      <input aria-label="Habilidade" value="${esc(h.termo)}" data-hab="${i}" data-k="termo">
      <input aria-label="Peso de ${esc(h.termo)}" type="number" min="0" max="45" value="${h.peso}" data-hab="${i}" data-k="peso">
      <button class="btn ghost" data-delhab="${i}" aria-label="Remover ${esc(h.termo)}">×</button></div>`).join("");
    $("#evitar").value = c.evitar.join(", ");
    $("#minBRL").value = c.orcamentoMinimo.BRL;
    $("#minUSD").value = c.orcamentoMinimo.USD;
    $("#maxProp").value = c.maxPropostas;
    $("#notaBoa").value = c.notaBoa;
    $("#assin").value = st.perfil.assinatura;
    $("#perg").value = st.perfil.pergunta;
    $("#modelo").value = st.perfil.modelo;
  }

  // ---------- ações ----------
  function adicionar(vagas) {
    for (const v of vagas) st.vagas.unshift(Object.assign({ id: "v" + Date.now().toString(36) + (st.seq++) }, v));
    st.sel = vagas.length ? st.vagas[0].id : st.sel;
  }

  function montar(v, animar) {
    const texto = F.rascunho(v, st.perfil, st.criterios);
    st.propostas[v.id] = { texto };
    render();
    const el = $("#prop");
    if (!animar || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    el.value = "";
    const t = setInterval(() => { i += 5; el.value = texto.slice(0, i); if (i >= texto.length) clearInterval(t); }, 14);
  }

  function copiar(texto) {
    (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(() => toast("Proposta copiada"), () => toast("Selecione o texto e copie com Ctrl+C"));
  }

  function baixar(nome, conteudo, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.aba) { st.aba = d.aba; render(); $("main").focus(); return; }
    if (d.id) { st.sel = d.id; render(); if (innerWidth < 1000) $("#det").scrollIntoView({ behavior: "smooth" }); return; }
    if (d.f) { st.filtro = d.f; render(); return; }
    if (d.copiar) { copiar(st.propostas[d.copiar].texto); return; }
    if (d.abrir) { st.aba = "oportunidades"; st.sel = d.abrir; st.filtro = "todas"; render(); return; }
    if (d.delhab) { st.criterios.habilidades.splice(+d.delhab, 1); render(); return; }
    const v = st.vagas.find((x) => x.id === st.sel);
    switch (d.a) {
      case "aprovar": st.situacao[v.id] = "aprovada"; render(); toast("Vaga aprovada"); break;
      case "descartar": st.situacao[v.id] = "descartada"; render(); toast("Vaga descartada"); break;
      case "enviada": st.situacao[v.id] = "enviada"; render(); toast("Boa! Marcada como enviada"); break;
      case "montar": montar(v, true); break;
      case "copiar": copiar($("#prop").value); break;
      case "apagar":
        if (confirm(`Apagar a vaga "${v.titulo}"?`)) { st.vagas = st.vagas.filter((x) => x !== v); delete st.propostas[v.id]; delete st.situacao[v.id]; st.sel = null; render(); }
        break;
    }
    if (b.id === "addHab") { st.criterios.habilidades.push({ termo: "", peso: 15 }); render(); document.querySelector(`[data-hab="${st.criterios.habilidades.length - 1}"]`).focus(); }
    if (b.id === "padrao" && confirm("Voltar os critérios e o modelo de proposta para o padrão?")) { st.criterios = clone(F.CRITERIOS_PADRAO); st.perfil = clone(F.PERFIL_PADRAO); render(); toast("Critérios restaurados"); }
    if (b.id === "exportar") baixar("faro-vagas.csv", F.paraCSV(st.vagas.map((v) => Object.assign({}, v, { nota: nota(v).nota, situacao: situ(v) }))), "text/csv");
    if (b.id === "exemplos") { st.vagas = st.vagas.filter((x) => !x.exemplo).concat(clone(window.FARO_EXEMPLOS)); render(); toast("Exemplos adicionados"); }
    if (b.id === "limparEx") { st.vagas = st.vagas.filter((x) => !x.exemplo); render(); toast("Exemplos removidos"); }
    if (b.id === "zerar" && confirm("Apagar todas as vagas, propostas e critérios deste navegador?")) { localStorage.removeItem(CHAVE); st = novoEstado(); st.vagas = []; render(); }
  });

  // edição do rascunho e dos critérios
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "prop") { st.propostas[st.sel].texto = t.value; salvar(); return; }
    if (t.dataset.hab != null) {
      const h = st.criterios.habilidades[+t.dataset.hab];
      h[t.dataset.k] = t.dataset.k === "peso" ? Math.max(0, Math.min(45, +t.value || 0)) : t.value;
      salvar(); return;
    }
    const c = st.criterios, num = (x) => Math.max(0, +x.value || 0);
    const mapa = {
      evitar: () => (c.evitar = t.value.split(",").map((x) => x.trim()).filter(Boolean)),
      minBRL: () => (c.orcamentoMinimo.BRL = num(t)), minUSD: () => (c.orcamentoMinimo.USD = num(t)),
      maxProp: () => (c.maxPropostas = num(t)), notaBoa: () => (c.notaBoa = Math.min(100, num(t))),
      assin: () => (st.perfil.assinatura = t.value), perg: () => (st.perfil.pergunta = t.value), modelo: () => (st.perfil.modelo = t.value)
    };
    if (mapa[t.id]) { mapa[t.id](); salvar(); }
  });

  // importar
  $("#formTexto").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = F.deTexto($("#txtVaga").value, { fonte: $("#txtFonte").value.trim(), ...($("#txtLink").value.trim() ? { link: $("#txtLink").value.trim() } : {}) });
    if (!v) { $("#impMsg").textContent = "Cole o texto da vaga primeiro."; return; }
    adicionar([v]);
    e.target.reset();
    st.aba = "oportunidades"; st.filtro = "todas";
    render();
    toast(`Vaga importada: nota ${nota(v).nota}`);
  });
  $("#arquivo").addEventListener("change", async (e) => {
    const arq = e.target.files[0];
    if (!arq) return;
    try {
      const txt = await arq.text();
      const vagas = /\.json$/i.test(arq.name) ? [].concat(JSON.parse(txt)).filter((v) => v && v.titulo) : F.deCSV(txt);
      adicionar(vagas);
      st.aba = "oportunidades"; st.filtro = "todas";
      render();
      toast(`${vagas.length} vaga(s) importada(s)`);
    } catch (err) {
      $("#impMsg").textContent = `Não consegui ler o arquivo: ${err.message}`;
    }
    e.target.value = "";
  });

  render();
})();
