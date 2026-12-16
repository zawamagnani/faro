# Faro: painel de leads para pequenos negócios

[![testes](https://github.com/zawamagnani/faro/actions/workflows/testes.yml/badge.svg)](https://github.com/zawamagnani/faro/actions/workflows/testes.yml)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

**Use agora: https://zawamagnani.github.io/faro/**

Pequenos negócios recebem contatos de todo lado: site, WhatsApp, Instagram, indicação, anúncios. Muitas vezes o cliente bom espera horas enquanto a equipe responde quem só estava curioso. O Faro mostra **quem responder primeiro**:
- cada lead ganha uma **nota de 0 a 100 que explica cada ponto**;
- uma **resposta sugerida** já faz a pergunta certa (orçamento, prazo ou visita);
- um botão **abre a conversa no WhatsApp** com o texto pronto.

<p align="center"><img src="img/preview.png" alt="Painel do Faro: fila de leads ordenados pela nota, funil de vendas e o detalhe de um lead quente com nota 100, a explicação de cada ponto e a resposta sugerida" width="900"></p>

> **Projeto de portfólio da Lince Tech.** A primeira visita mostra leads fictícios de uma imobiliária fictícia, marcados como "exemplo". Os seus leads ficam só no seu navegador.

## O que ele faz

- **Nota explicada, sem caixa-preta.** Cada lead mostra de onde veio a nota: `+15 tem pressa`, `+10 veio por indicação`, `−20 orçamento abaixo do mínimo`, `+10 chegou há 12 min: responda agora`.
- **Resposta sugerida que pergunta o que falta.** Se o cliente não disse o orçamento, a resposta pergunta o orçamento. Se já disse, pergunta o prazo. Se já sabemos tudo, convida para uma visita. O texto segue o modelo da empresa e pode ser editado.
- **WhatsApp com um clique**: abre a conversa com a resposta já escrita. Ao copiar ou abrir, o lead passa sozinho para "Contatado".
- **Funil de vendas**: novo, contatado, negociando, ganho ou perdido, com a taxa de conversão.
- **Importação**: cole o lead que chegou por e-mail ou formulário (`Nome: ...`, `Telefone: ...`), ou suba uma planilha CSV/JSON. Lê direto a **exportação de leads dos anúncios do Facebook e do Instagram** (`full_name`, `phone_number`, `created_time`). Tudo exporta para CSV.
- **Critérios de cada negócio**: palavras que contam ponto e quanto valem, regiões atendidas, o que a empresa não faz, orçamento mínimo, peso de cada canal e a nota de "lead quente". As notas se recalculam na hora.
- **Privado e grátis**: sem cadastro e sem servidor. Os dados ficam no `localStorage` do navegador.

O exemplo é de imobiliária, mas os critérios servem para qualquer negócio que recebe pedidos de orçamento: clínica, escola, oficina, estúdio, agência.

## Como a nota é calculada

| Regra | Pontos |
|---|---|
| Ponto de partida | 30 |
| Cada palavra de interesse na mensagem (peso configurável) | até +40 no total |
| Mensagem genérica ("quanto custa?") | −10 |
| Cada coisa que a empresa não faz | −30 |
| Região atendida / fora das regiões | +10 / −15 |
| Orçamento abaixo do mínimo / dentro / a partir do dobro | −20 / +5 / +10 |
| Tem pressa ("este mês", "urgente") / só pesquisando | +15 / −15 |
| Canal (indicação, WhatsApp, site...) | configurável |
| Deixou telefone ou e-mail / nenhum dos dois | +5 / −10 |
| Chegou há menos de 1 hora / há mais de 3 dias | +10 / −10 |

A nota fica sempre entre 0 e 100. A partir de 70 (configurável), o lead conta como "quente".

## Rodar e publicar

Não precisa instalar nada: abra o `index.html` no navegador. Para publicar, use o GitHub Pages (é o que está no ar), a Netlify ou a Vercel.

## Testes

```bash
npm test
```

Os testes cobrem o motor (`js/motor.js`):
- a leitura de orçamentos escritos de vários jeitos (`450 mil`, `até 1,2 milhão`, `300k`, faixas);
- cada regra da nota e o efeito dos critérios;
- a escolha da pergunta na resposta sugerida;
- o link do WhatsApp;
- a importação de leads colados, de CSV com `;` e da exportação do Meta;
- a exportação que volta igual na importação;
- que os exemplos são fictícios (telefones falsos) e que a página carrega todos os arquivos.

## Estrutura

```
index.html      as três telas: Leads, Importar e Critérios
css/estilo.css  visual
js/motor.js     nota, leitura de orçamento, resposta sugerida, importação e CSV (testável no Node)
js/app.js       interface e armazenamento no navegador
js/exemplos.js  leads fictícios da primeira visita
tests/          testes automáticos (node --test)
```

---

Feito pela **Lince Tech**. Precisa de um painel assim para o seu negócio? Fale com a gente pelo perfil onde você encontrou este projeto.
