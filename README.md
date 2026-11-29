# Vereador 2024: quantos votos e quanto dinheiro elegeram em cada município

Números oficiais da eleição de vereador de 2024 nos **5.545 municípios** do Brasil, organizados para quem
analisa eleições, escreve sobre política ou constrói ferramentas: eleitorado, comparecimento, votos válidos,
cadeiras, **quociente eleitoral**, **votação mínima de 10%**, **votação do último eleito**, mais votado que
ficou sem vaga e número de candidatos, e os **gastos de campanha**: gasto mediano de eleitos e não eleitos, custo
por voto, maior gasto de eleito e quanto do dinheiro veio do fundo eleitoral.

Também traz a eleição de **prefeito de 2024** em 5.528 municípios: turno em que se decidiu, partido, votos e
percentual do eleito, segundo colocado, **margem**, se o eleito também tinha sido eleito em 2020, **gasto do
eleito e do segundo**, custo por voto e peso do fundo eleitoral.

Fonte: [Portal de Dados Abertos do TSE](https://dadosabertos.tse.jus.br/), resultados de 2024. Compilação e
cálculo: [PoliticAI](https://politicai.ia.br). Licença dos dados: **CC BY 4.0**.

- Relatório pronto da sua cidade, com meta de votos para 2028: **[politicai.ia.br/relatorio-vereador-2028](https://politicai.ia.br/relatorio-vereador-2028/)**
- Relatório de prefeito da sua cidade, para 2028: **[politicai.ia.br/relatorio-prefeito-2028](https://politicai.ia.br/relatorio-prefeito-2028/)**
- Calculadora e explicação do quociente: [quantos votos um vereador precisa para ser eleito](https://politicai.ia.br/blog/quantos-votos-vereador-precisa-eleito/)

## O que dá para responder com estes dados

- Quantos votos teve o último vereador eleito na cidade X em 2024?
- Quanto valeu uma cadeira (quociente eleitoral) e qual o mínimo individual para ocupar vaga?
- Em quantas Câmaras alguém com mais votos que o último eleito ficou de fora? (84,2% delas.)
- Qual a mediana do último eleito nas cidades até 10 mil eleitores? (153 votos.) E nas acima de 1 milhão? (4.985.)
- Quais municípios têm mais de 200 mil eleitores e podem ter segundo turno para prefeito?
- Quanto gastou quem se elegeu? (R$ 3.000 na mediana do país; R$ 1.500 nas cidades até 10 mil eleitores; R$ 275 mil
  nas com mais de 1 milhão.)
- Quem gasta mais se elege mais? (Entre os 25% que mais gastaram na própria cidade, 28,9% se elegeram; entre os 25%
  que menos gastaram, 6,3%. É associação, não causa.)
- Com quantos votos e por qual margem o prefeito da cidade X se elegeu em 2024? Foi no 1º ou no 2º turno?
- Quanto gastou o prefeito eleito, e gastou mais que o segundo colocado? (R$ 141 mil na mediana do país; o eleito
  gastou mais que o segundo em 65,6% das cidades.)
- O prefeito eleito em 2024 já tinha sido eleito em 2020? (Em pelo menos 42,3% das cidades.)

## Prefeito 2024

Nos 5.528 municípios com prefeito eleito na totalização do TSE, o eleito teve 58,22% dos votos válidos na mediana e
venceu por 18,52 pontos de margem. Em 15,3% das cidades a diferença foi menor que 5 pontos, e em 5,2% houve
candidato único (8,2% nas cidades até 10 mil eleitores). 51 cidades tiveram segundo turno. Em 42,3% das cidades com dado,
o eleito de 2024 também tinha sido eleito prefeito titular da mesma cidade em 2020; é um piso, porque vice que assumiu ou
eleito em suplementar não conta. O eleito gastou R$ 141.327,51 na mediana, R$ 28,58 por voto do 1º turno, e
69,3% da receita dos eleitos veio do fundo eleitoral. Nas 11 cidades com mais de 1 milhão de eleitores, a mediana
de gasto do eleito foi de R$ 15,8 milhões. Fonte: [`dados/prefeito/resumo.json`](dados/prefeito/resumo.json).

## Arquivos

| Arquivo | Para quê |
|---|---|
| [`dados/vereador-2024.csv`](dados/vereador-2024.csv) | A base inteira, uma linha por município. |
| [`dados/uf/`](dados/uf/) | Um JSON por estado, compacto, para aplicações web. |
| [`dados/resumo.json`](dados/resumo.json) | Totais do país e medianas por faixa de eleitorado. |
| [`dados/capitais.json`](dados/capitais.json) | As 26 capitais. |
| [`dados/vereador-2024-gastos.csv`](dados/vereador-2024-gastos.csv) | Gastos de campanha por município (só agregados, sem dado individual). |
| [`dados/gastos-resumo.json`](dados/gastos-resumo.json) | Gastos do país e por faixa, origem do dinheiro e eleitos por quarto de gasto. |
| [`dados/prefeito-2024.csv`](dados/prefeito-2024.csv) | Eleição de prefeito de 2024, uma linha por município. |
| [`dados/prefeito/uf/`](dados/prefeito/uf/) | Prefeito: um JSON por estado, no mesmo formato compacto. |
| [`dados/prefeito/resumo.json`](dados/prefeito/resumo.json) | Prefeito: medianas e percentuais do país e por faixa de eleitorado. |
| [`dados/prefeito/capitais.json`](dados/prefeito/capitais.json) | Prefeito: as 26 capitais. |
| [`DICIONARIO.md`](DICIONARIO.md) | O que é cada campo e como foi calculado. |
| [`scripts/vereador_2024.py`](scripts/vereador_2024.py) | Refaz os votos a partir dos arquivos do TSE. |
| [`scripts/gastos_vereador_2024.py`](scripts/gastos_vereador_2024.py) | Refaz os gastos lendo a prestação de contas direto do TSE, sem baixar o zip de 1,3 GB. |
| [`scripts/prefeito_2024.py`](scripts/prefeito_2024.py) | Refaz a base de prefeito (votos, 2020 e prestação de contas) a partir dos arquivos do TSE. |
| [`mcp/`](mcp/) | Servidor MCP para assistentes de IA consultarem a base. |

## Usar os dados

Python (só a biblioteca padrão):

```python
import csv, urllib.request

url = "https://raw.githubusercontent.com/bonometti7/dados-vereador-2024/main/dados/vereador-2024.csv"
linhas = list(csv.DictReader(urllib.request.urlopen(url).read().decode("utf-8").splitlines()))
cuiaba = next(l for l in linhas if l["uf"] == "MT" and l["municipio"] == "Cuiabá")
print(cuiaba["menorVotacaoEleito"], "votos elegeram o último vereador de Cuiabá em 2024")
```

JavaScript (navegador ou Node 18+), um estado por vez:

```js
const { campos, municipios } = await (await fetch(
  'https://raw.githubusercontent.com/bonometti7/dados-vereador-2024/main/dados/uf/RO.json'
)).json();
const linhas = municipios.map((m) => Object.fromEntries(campos.map((c, i) => [c, m[i]])));
console.log(linhas.find((l) => l.municipio === 'Porto Velho'));
```

Com a biblioteca `datasets`, a base também está no Hugging Face:
[`bonometti/vereador-2024`](https://huggingface.co/datasets/bonometti/vereador-2024) (configurações `votos` e `gastos`).

Os mesmos arquivos também são servidos pelo site: `https://politicai.ia.br/dados/vereador-2024.csv` e
`https://politicai.ia.br/dados/vereador-2024/<UF>.json`.

## Servidor MCP

[![dados-vereador-2024 MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/bonometti7/dados-vereador-2024/badges/score.svg)](https://glama.ai/mcp/servers/bonometti7/dados-vereador-2024) [![mcptry](https://mcptry.com/badge/br.ia.politicai/vereador-2024)](https://mcptry.com/servers/br.ia.politicai/vereador-2024)

O servidor deixa qualquer cliente compatível com o Model Context Protocol (assistentes de IA, editores de
código e agentes) consultar a base e responder perguntas como "quantos votos elegeram um vereador em
Ariquemes?" ou "por quanto o prefeito de Cuiabá ganhou?" citando a fonte. Não tem dependências e só lê os dados.

Configuração do cliente (o formato `mcpServers` é o mais comum):

```json
{
  "mcpServers": {
    "vereador-2024": {
      "command": "npx",
      "args": ["-y", "github:bonometti7/dados-vereador-2024"]
    }
  }
}
```

Ou, com o repositório clonado: `"command": "node", "args": ["/caminho/dados-vereador-2024/mcp/servidor.mjs"]`.

Sem instalar nada, o mesmo servidor responde por HTTP em `https://politicai.ia.br/mcp/` (Streamable HTTP, só
leitura, sem chave), para clientes que aceitam MCP remoto:

```json
{
  "mcpServers": {
    "vereador-2024": { "type": "http", "url": "https://politicai.ia.br/mcp/" }
  }
}
```

No [registro oficial de servidores MCP](https://registry.modelcontextprotocol.io/v0/servers?search=politicai) ele
aparece como `br.ia.politicai/vereador-2024`; a ficha publicada está em [`server.json`](server.json).

| Ferramenta | O que faz |
|---|---|
| `buscar_municipio` | Acha o município pelo nome (parcial, com ou sem acento) e devolve a UF. |
| `consultar_municipio` | Votos e gastos de 2024 do município: quociente, mínimo de 10%, último eleito, gasto mediano e custo por voto. |
| `comparar_municipios` | Municípios do mesmo estado com eleitorado parecido. |
| `resumo_nacional` | Totais do país e medianas por faixa, com gastos, origem do dinheiro e eleitos por quarto de gasto. |
| `consultar_prefeito` | Eleição de prefeito de 2024 no município: turno, partido, votos e % do eleito, segundo colocado, margem, eleito também em 2020, gastos e custo por voto, com notas de leitura. |
| `comparar_prefeitos` | Municípios do mesmo estado com eleitorado parecido e como foi a eleição de prefeito em cada um. |
| `resumo_prefeitos` | Medianas e percentuais de prefeito do país e por faixa de eleitorado. |

Testes: `npm test` (Node 18 ou mais novo).

## Agent Skill

A skill que ensina assistentes compatíveis com Agent Skills a consultar esta base fica em repositório próprio:
[bonometti7/skill-vereador-2024](https://github.com/bonometti7/skill-vereador-2024).

```bash
npx skills add bonometti7/skill-vereador-2024
```

## Como foi calculado

- Eleição ordinária de 06/10/2024 (código 619) e cargo de vereador (código 13), nos arquivos
  `votacao_candidato_munzona_2024` e `detalhe_votacao_munzona_2024` do Portal de Dados Abertos do TSE.
- Votos válidos = nominais válidos + legenda válidos, somados por zona.
- Cadeiras = candidatos com situação ELEITO POR QP ou ELEITO POR MÉDIA na totalização mais recente.
- Gastos: soma das despesas contratadas de cada candidato na prestação de contas final de 2024 (arquivos
  `despesas_contratadas_candidatos_2024` e `receitas_candidatos_2024`); medianas só entre quem registrou receita ou
  despesa. Nenhum nome, CPF ou fornecedor é gravado.
- Quociente eleitoral pelo [Código Eleitoral, art. 106](https://www.planalto.gov.br/ccivil_03/leis/l4737compilado.htm);
  votação mínima = 10% do quociente (art. 108).
- Prefeito: cargo 11, eleição ordinária de 2024 (código 619 no 1º turno e 620 no 2º). Turno decisivo é o 2º quando
  houve, senão o 1º. "Eleito também em 2020" cruza o candidato com os eleitos prefeito do mesmo município na
  eleição ordinária de 2020 (só em memória). Gasto com a mesma definição de vereador; custo por voto usa os votos do
  1º turno.

Detalhes e limitações em [`DICIONARIO.md`](DICIONARIO.md).

## Licença e como citar

- **Dados** (`dados/`): [CC BY 4.0](LICENSE-DADOS.md). Pode copiar, adaptar e republicar, inclusive em uso
  comercial, citando: *PoliticAI (politicai.ia.br), a partir de dados do TSE*.
- **Código** (`mcp/`, `scripts/`): [MIT](LICENSE).
- Citação acadêmica: veja [`CITATION.cff`](CITATION.cff) (o botão "Cite this repository" do GitHub usa esse arquivo).

## English summary

Official 2024 Brazilian city council (vereador) election figures for all 5,545 municipalities: electorate,
turnout, valid votes, seats, electoral quotient, the 10% individual threshold, votes of the last elected
councillor, the highest-voted candidate left without a seat, number of candidates, and campaign spending
(median spending of elected and non-elected candidates, cost per vote, share of public campaign fund). Also covers
the 2024 mayor (prefeito) election in 5,528 municipalities: deciding round, winner's party, votes and share, runner-up,
margin, whether the winner had also been elected in 2020, spending of winner and runner-up, and cost per vote. Source: Brazil's
Superior Electoral Court (TSE) open data, compiled by [PoliticAI](https://politicai.ia.br). Data under
CC BY 4.0, code under MIT. Includes a dependency-free MCP server (`npx -y github:bonometti7/dados-vereador-2024`), also available as a remote server at `https://politicai.ia.br/mcp/` (`br.ia.politicai/vereador-2024` in the official MCP Registry).
