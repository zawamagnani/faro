# Faro: radar de oportunidades freelance

[![testes](https://github.com/zawamagnani/faro/actions/workflows/testes.yml/badge.svg)](https://github.com/zawamagnani/faro/actions/workflows/testes.yml)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

**Use agora: https://zawamagnani.github.io/faro/**

Quem trabalha como freelancer perde horas lendo vagas que não valem a pena. No Faro, você **cola o anúncio de uma vaga** e ele responde em segundos:
- se ela combina com você, com uma **nota de 0 a 100 que explica cada ponto**;
- um **rascunho de proposta** pronto para ajustar e enviar.

<p align="center"><img src="img/preview.png" alt="Painel do Faro: fila de vagas ordenadas pela nota de encaixe, e o detalhe de uma vaga de chatbot com nota 100, a explicação de cada ponto e o rascunho da proposta" width="900"></p>

> **Projeto de portfólio da Lince Tech.** As vagas que aparecem na primeira visita são fictícias e marcadas como "exemplo". As suas ficam só no seu navegador.

## O que ele faz

- **Nota explicada, sem caixa-preta.** Cada vaga mostra de onde veio a nota: `+45 pede chatbot, whatsapp`, `−20 orçamento abaixo do seu mínimo`, `+15 só 3 propostas até agora`.
- **Você define os critérios**: suas habilidades e quanto cada uma vale, palavras que quer evitar, orçamento mínimo em reais e em dólares, e o limite de propostas. As notas se recalculam na hora.
- **Importação esperta**: cole o anúncio inteiro e o Faro acha sozinho o orçamento (`R$ 1.500 – 2.500`, `até US$ 50`, `R$ 2 mil`), o prazo, o número de propostas e o link. Também aceita planilhas CSV (com `,` ou `;`) e arquivos JSON.
- **Rascunho de proposta pelo seu modelo**, com título, habilidades em comum, prazo e um valor sugerido dentro do orçamento da vaga. Dá para editar, copiar e marcar como enviada.
- **Funil simples**: nova, aprovada, enviada ou descartada. Tudo exporta para CSV.
- **Privado e grátis**: sem cadastro e sem servidor. Os dados ficam no `localStorage` do navegador.

## Como a nota é calculada

| Regra | Pontos |
|---|---|
| Ponto de partida | 40 |
| Cada habilidade sua que a vaga cita (peso configurável) | até +45 no total |
| Não cita nenhuma das suas habilidades | −15 |
| Cada palavra da lista "evitar" | −30 |
| Orçamento abaixo do seu mínimo | −20 |
| Orçamento a partir do dobro do seu mínimo | +10 |
| Até 5 propostas / até 12 propostas | +15 / +5 |
| Mais propostas que o seu limite | −25 |

A nota fica sempre entre 0 e 100. A partir de 70 (configurável), a vaga conta como "bom encaixe".

## Rodar e publicar

Não precisa instalar nada: abra o `index.html` no navegador. Para publicar, use o GitHub Pages (é o que está no ar), a Netlify ou a Vercel.

## Testes

```bash
npm test
```

Os testes cobrem o motor (`js/motor.js`):
- a leitura de orçamentos escritos de vários jeitos;
- a busca de termos sem acento e no plural;
- cada regra da nota e o efeito dos critérios;
- o rascunho de proposta;
- a importação de anúncios colados e de CSV com aspas e quebras de linha;
- a exportação que volta igual na importação.

## Estrutura

```
index.html      as quatro telas: Oportunidades, Propostas, Importar e Critérios
css/estilo.css  visual
js/motor.js     nota, leitura de orçamento, importação, CSV e rascunho (testável no Node)
js/app.js       interface e armazenamento no navegador
js/exemplos.js  vagas fictícias da primeira visita
tests/          testes automáticos (node --test)
```

---

Feito pela **Lince Tech**. Precisa de um painel assim para o seu negócio? Fale com a gente pelo perfil onde você encontrou este projeto.
