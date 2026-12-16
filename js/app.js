/* Interface do Faro. Os dados ficam só neste navegador (localStorage). */
(function () {
  "use strict";
  const F = window.Faro;
  const CHAVE = "faro-leads-v1";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cor = (v) => (v >= 70 ? "var(--ok)" : v >= 50 ? "var(--warn)" : "var(--bad)");
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ETAPAS = [["novo", "Novo"], ["contatado", "Contatado"], ["negociando", "Negociando"], ["ganho", "Ganho"], ["perdido", "Perdido"]];
  const NOME_ETAPA = Object.fromEntries(ETAPAS);
  const aberto = (l) => !["ganho", "perdido"].includes(l.situacao);

  // ---------- estado ----------
  let seq = 1;
  const novoId = () => "l" + Date.now().toString(36) + (seq++);
  function exemplos() {
    const agora = Date.now();
    return clone(window.FARO_EXEMPLOS).map((l) => {
      const { haMin, ...resto } = l;
      return Object.assign(resto, { id: novoId(), exemplo: true, recebido: new Date(agora - haMin * 60000).toISOString() });
    });
  }
  function novoEstado() {
    return { leads: exemplos(), respostas: {}, criterios: clone(F.CRITERIOS_PADRAO), perfil: clone(F.PERFIL_PADRAO), aba: "leads", filtro: "abertos", sel: null };
  }
  let st;
  try { st = Object.assign(novoEstado(), JSON.parse(localStorage.getItem(CHAVE) || "{}")); } catch (e) { st = novoEstado(); }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) { /* modo privado */ } };

  const nota = (l) => F.pontuar(l, st.criterios);
  const textoResposta = (l) => (st.respostas[l.id] != null ? st.respostas[l.id] : F.resposta(l, st.perfil, st.criterios));

  function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2400); }

  // ---------- render ----------
  function render() {
    document.querySelectorAll("[data-aba]").forEach((b) => b.classList.toggle("on", b.dataset.aba === st.aba));
    document.querySelectorAll("[data-tela]").forEach((s) => (s.hidden = s.dataset.tela !== st.aba));
    $("#nNovo").textContent = st.leads.filter((l) => l.situacao === "novo").length;
    $("#nota-exemplo").hidden = !st.leads.some((l) => l.exemplo);
    ({ leads, importar: () => {}, criterios })[st.aba]();
    salvar();
  }

  const FILTROS = {
    abertos: (l) => aberto(l),
    quentes: (l, r) => aberto(l) && r.quente,
    novos: (l) => l.situacao === "novo",
    negociando: (l) => l.situacao === "negociando",
    encerrados: (l) => !aberto(l)
  };

  function leads() {
    const comNota = st.leads.map((l) => ({ l, r: nota(l) }));
    const lista = comNota.filter(({ l, r }) => FILTROS[st.filtro](l, r))
      .sort((a, b) => (aberto(a.l) === aberto(b.l) ? b.r.nota - a.r.nota : aberto(a.l) ? -1 : 1));
    if (!st.sel || !lista.some((x) => x.l.id === st.sel)) st.sel = lista[0] ? lista[0].l.id : null;

    const ganhos = st.leads.filter((l) => l.situacao === "ganho").length;
    const perdidos = st.leads.filter((l) => l.situacao === "perdido").length;
    $("#kFila").textContent = st.leads.filter(aberto).length;
    $("#kNovo").textContent = `${st.leads.filter((l) => l.situacao === "novo").length} sem resposta`;
    $("#kQuente").textContent = comNota.filter(({ l, r }) => aberto(l) && r.quente).length;
    $("#kNeg").textContent = st.leads.filter((l) => l.situacao === "negociando").length;
    $("#kGanho").textContent = ganhos;
    $("#kTaxa").textContent = ganhos + perdidos ? `${Math.round((ganhos / (ganhos + perdidos)) * 100)}% de conversão` : "conversão: sem dados";
    $("#funil").innerHTML = ETAPAS.map(([k, n]) => `<span class="et ${k}"><b>${st.leads.filter((l) => l.situacao === k).length}</b>${n}</span>`).join("");

    document.querySelectorAll("[data-f]").forEach((c) => c.setAttribute("aria-pressed", c.dataset.f === st.filtro));
    $("#list").innerHTML = lista.length ? lista.map(({ l, r }) => `<li><button class="job${l.id === st.sel ? " sel" : ""}" data-id="${esc(l.id)}" aria-current="${l.id === st.sel}">
        <span class="ring" style="--v:${r.nota};--c:${cor(r.nota)}"><span>${r.nota}</span></span>
        <span><h3>${esc(l.nome || l.telefone || l.email)}${r.quente && aberto(l) ? ' <i class="fogo" title="Lead quente">quente</i>' : ""}</h3>
        <small>${esc([l.canal, l.regiao, r.minutos != null ? "há " + F.tempo(r.minutos) : ""].filter(Boolean).join(" · "))}</small></span>
        <span class="st ${l.situacao}">${NOME_ETAPA[l.situacao]}</span></button></li>`).join("")
      : `<li class="vazio">Nenhum lead aqui. <button class="link" data-aba="importar">Importe seus leads</button>.</li>`;
    detalhe();
  }

  function detalhe() {
    const l = st.leads.find((x) => x.id === st.sel);
    if (!l) { $("#det").innerHTML = `<p class="vazio">Escolha um lead na lista.</p>`; return; }
    const r = nota(l);
    const zap = !l.exemplo && F.linkWhatsApp(l.telefone, textoResposta(l));
    $("#det").innerHTML = `<div class="lbl">${esc(l.canal || "Sem canal")}${l.exemplo ? " · exemplo fictício" : ""}${r.minutos != null ? ` · chegou há ${F.tempo(r.minutos)}` : ""}</div>
      <h2>${esc(l.nome || "Sem nome")}</h2>
      <div class="meta">${l.telefone ? `<span>${esc(l.telefone)}</span>` : ""}${l.email ? `<span>${esc(l.email)}</span>` : ""}${l.regiao ? `<span>${esc(l.regiao)}</span>` : ""}${r.orcamento ? `<span>Orçamento: ${esc(F.dinheiro(r.orcamento.max || r.orcamento.min, r.orcamento.moeda))}</span>` : ""}${l.prazo ? `<span>Prazo: ${esc(l.prazo)}</span>` : ""}</div>
      ${l.mensagem ? `<blockquote class="msg">${esc(l.mensagem)}</blockquote>` : ""}
      <div class="why${r.quente ? "" : r.nota >= 50 ? " mid" : " low"}"><b>Nota ${r.nota}/100${r.quente ? " · lead quente" : ""}</b>
        <ul class="motivos">${r.motivos.map((m) => `<li><span class="pts ${m.pontos > 0 ? "mais" : m.pontos < 0 ? "menos" : ""}">${m.pontos > 0 ? "+" : ""}${m.pontos || "·"}</span>${esc(m.texto)}</li>`).join("")}</ul></div>
      <div class="lbl">Etapa</div>
      <div class="etapas" role="group" aria-label="Etapa do lead">${ETAPAS.map(([k, n]) => `<button class="chip" data-etapa="${k}" aria-pressed="${l.situacao === k}">${n}</button>`).join("")}</div>
      <label class="lbl" for="resp">Resposta sugerida <span class="dica">pode editar; fica salva neste lead</span></label>
      <textarea id="resp" class="prop" rows="9">${esc(textoResposta(l))}</textarea>
      <div class="acts">
        <button class="btn pri" data-a="copiar">Copiar resposta</button>
        ${zap ? `<a class="btn zap" href="${esc(zap)}" target="_blank" rel="noopener" data-a="zap">Abrir no WhatsApp</a>` : l.exemplo ? `<span class="dica">No lead de exemplo o WhatsApp fica desligado.</span>` : ""}
        ${st.respostas[l.id] != null ? `<button class="btn" data-a="refazer">Refazer sugestão</button>` : ""}
        <button class="btn ghost" data-a="apagar">Apagar</button>
      </div>
      ${l.obs ? `<p class="dica">Observação: ${esc(l.obs)}</p>` : ""}`;
  }

  function criterios() {
    const c = st.criterios, p = st.perfil;
    $("#ints").innerHTML = c.interesses.map((h, i) => `<div class="hab">
      <input aria-label="Interesse" value="${esc(h.termo)}" data-int="${i}" data-k="termo">
      <input aria-label="Pontos de ${esc(h.termo)}" type="number" min="0" max="40" value="${h.peso}" data-int="${i}" data-k="peso">
      <button class="btn ghost" data-delint="${i}" aria-label="Remover ${esc(h.termo)}">×</button></div>`).join("");
    $("#regioes").value = c.regioes.join(", ");
    $("#evitar").value = c.evitar.join(", ");
    $("#minBRL").value = c.orcamentoMinimo.BRL;
    $("#notaQuente").value = c.notaQuente;
    $("#canais").innerHTML = Object.entries(c.canais).map(([k, v]) => `<label>${esc(k)}<input type="number" min="-20" max="20" value="${v}" data-canal="${esc(k)}"></label>`).join("");
    $("#empresa").value = p.empresa;
    $("#atendente").value = p.atendente;
    $("#modelo").value = p.modelo;
    $("#pOrc").value = p.perguntas.orcamento;
    $("#pPrazo").value = p.perguntas.prazo;
    $("#pVisita").value = p.perguntas.visita;
  }

  // ---------- ações ----------
  function adicionar(novos, canalPadrao) {
    const agora = new Date().toISOString();
    for (const l of novos) {
      let recebido = l.recebido && !isNaN(new Date(l.recebido)) ? new Date(l.recebido).toISOString() : agora;
      st.leads.unshift(Object.assign({}, l, { id: novoId(), canal: l.canal || canalPadrao || "", situacao: "novo", recebido }));
    }
    if (novos.length) st.sel = st.leads[0].id;
  }

  function copiar(texto) {
    (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(() => toast("Resposta copiada"), () => toast("Selecione o texto e copie com Ctrl+C"));
  }

  function contatou(l) { if (l.situacao === "novo") { l.situacao = "contatado"; setTimeout(render, 300); } }

  function baixar(nome, conteudo, tipo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button, a[data-a]");
    if (!b) return;
    const d = b.dataset;
    if (d.aba) { st.aba = d.aba; render(); $("main").focus(); return; }
    if (d.id) { st.sel = d.id; render(); if (innerWidth < 1000) $("#det").scrollIntoView({ behavior: "smooth" }); return; }
    if (d.f) { st.filtro = d.f; st.sel = null; render(); return; }
    if (d.delint) { st.criterios.interesses.splice(+d.delint, 1); render(); return; }
    const l = st.leads.find((x) => x.id === st.sel);
    if (d.etapa && l) { l.situacao = d.etapa; render(); toast(`Etapa: ${NOME_ETAPA[d.etapa]}`); return; }
    switch (d.a) {
      case "copiar": copiar($("#resp").value); contatou(l); break;
      case "zap": contatou(l); break;
      case "refazer": delete st.respostas[l.id]; render(); break;
      case "apagar":
        if (confirm(`Apagar o lead "${l.nome || l.telefone}"?`)) { st.leads = st.leads.filter((x) => x !== l); delete st.respostas[l.id]; st.sel = null; render(); }
        break;
    }
    if (b.id === "addInt") { st.criterios.interesses.push({ termo: "", peso: 10 }); render(); document.querySelector(`[data-int="${st.criterios.interesses.length - 1}"]`).focus(); }
    if (b.id === "padrao" && confirm("Voltar os critérios e a resposta para o padrão?")) { st.criterios = clone(F.CRITERIOS_PADRAO); st.perfil = clone(F.PERFIL_PADRAO); render(); toast("Critérios restaurados"); }
    if (b.id === "exportar") baixar("faro-leads.csv", F.paraCSV(st.leads.map((l) => Object.assign({}, l, { nota: nota(l).nota }))), "text/csv");
    if (b.id === "exemplos") { st.leads = st.leads.filter((x) => !x.exemplo).concat(exemplos()); render(); toast("Exemplos adicionados"); }
    if (b.id === "limparEx") { st.leads = st.leads.filter((x) => !x.exemplo); render(); toast("Exemplos removidos"); }
    if (b.id === "zerar" && confirm("Apagar todos os leads, respostas e critérios deste navegador?")) { localStorage.removeItem(CHAVE); st = novoEstado(); st.leads = []; render(); }
  });

  // edição da resposta e dos critérios
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "resp") { st.respostas[st.sel] = t.value; salvar(); return; }
    if (t.dataset.int != null) {
      const h = st.criterios.interesses[+t.dataset.int];
      h[t.dataset.k] = t.dataset.k === "peso" ? Math.max(0, Math.min(40, +t.value || 0)) : t.value;
      salvar(); return;
    }
    if (t.dataset.canal) { st.criterios.canais[t.dataset.canal] = Math.max(-20, Math.min(20, +t.value || 0)); salvar(); return; }
    const c = st.criterios, p = st.perfil, num = (x) => Math.max(0, +x.value || 0);
    const lista = (x) => x.value.split(",").map((s) => s.trim()).filter(Boolean);
    const mapa = {
      regioes: () => (c.regioes = lista(t)), evitar: () => (c.evitar = lista(t)),
      minBRL: () => (c.orcamentoMinimo.BRL = num(t)), notaQuente: () => (c.notaQuente = Math.min(100, num(t))),
      empresa: () => (p.empresa = t.value), atendente: () => (p.atendente = t.value), modelo: () => (p.modelo = t.value),
      pOrc: () => (p.perguntas.orcamento = t.value), pPrazo: () => (p.perguntas.prazo = t.value), pVisita: () => (p.perguntas.visita = t.value)
    };
    if (mapa[t.id]) { mapa[t.id](); salvar(); }
  });

  // importar
  $("#formTexto").addEventListener("submit", (e) => {
    e.preventDefault();
    const l = F.deTexto($("#txtLead").value);
    if (!l) { $("#impMsg").textContent = "Cole os dados do lead primeiro."; return; }
    if (!l.nome && !l.telefone && !l.email) { $("#impMsg").textContent = "Não achei nome, telefone nem e-mail. Use linhas como \"Nome: Ana\"."; return; }
    adicionar([l], $("#txtCanal").value);
    e.target.reset();
    $("#impMsg").textContent = "";
    st.aba = "leads"; st.filtro = "abertos";
    render();
    toast(`Lead importado: nota ${nota(st.leads[0]).nota}`);
  });
  $("#arquivo").addEventListener("change", async (e) => {
    const arq = e.target.files[0];
    if (!arq) return;
    try {
      const txt = await arq.text();
      const novos = /\.json$/i.test(arq.name) ? [].concat(JSON.parse(txt)).filter((l) => l && (l.nome || l.telefone || l.email)) : F.deCSV(txt);
      adicionar(novos, $("#arqCanal").value);
      st.aba = "leads"; st.filtro = "abertos";
      render();
      toast(`${novos.length} lead(s) importado(s)`);
    } catch (err) {
      $("#arqMsg").textContent = `Não consegui ler o arquivo: ${err.message}`;
    }
    e.target.value = "";
  });

  // a nota depende da hora (lead recente vale mais): atualiza a cada minuto
  setInterval(() => { if (st.aba === "leads" && !document.activeElement.matches("textarea,input")) render(); }, 60000);
  render();
})();
