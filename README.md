# Vereador 2024: quantos votos elegeram em cada município

Números oficiais da eleição de vereador de 2024 nos **5.545 municípios** do Brasil, organizados para quem
analisa eleições, escreve sobre política ou constrói ferramentas: eleitorado, comparecimento, votos válidos,
cadeiras, **quociente eleitoral**, **votação mínima de 10%**, **votação do último eleito**, mais votado que
ficou sem vaga e número de candidatos.

Fonte: [Portal de Dados Abertos do TSE](https://dadosabertos.tse.jus.br/), resultados de 2024. Compilação e
cálculo: [PoliticAI](https://politicai.ia.br). Licença dos dados: **CC BY 4.0**.

- Relatório pronto da sua cidade, com meta de votos para 2028: **[politicai.ia.br/relatorio-vereador-2028](https://politicai.ia.br/relatorio-vereador-2028/)**
- Calculadora e explicação do quociente: [quantos votos um vereador precisa para ser eleito](https://politicai.ia.br/blog/quantos-votos-vereador-precisa-eleito/)

## O que dá para responder com estes dados

- Quantos votos teve o último vereador eleito na cidade X em 2024?
- Quanto valeu uma cadeira (quociente eleitoral) e qual o mínimo individual para ocupar vaga?
- Em quantas Câmaras alguém com mais votos que o último eleito ficou de fora? (84,2% delas.)
- Qual a mediana do último eleito nas cidades até 10 mil eleitores? (153 votos.) E nas acima de 1 milhão? (4.985.)
- Quais municípios têm mais de 200 mil eleitores e podem ter segundo turno para prefeito?

## Arquivos

| Arquivo | Para quê |
|---|---|
| [`dados/vereador-2024.csv`](dados/vereador-2024.csv) | A base inteira, uma linha por município. |
| [`dados/uf/`](dados/uf/) | Um JSON por estado, compacto, para aplicações web. |
| [`dados/resumo.json`](dados/resumo.json) | Totais do país e medianas por faixa de eleitorado. |
| [`dados/capitais.json`](dados/capitais.json) | As 26 capitais. |
| [`DICIONARIO.md`](DICIONARIO.md) | O que é cada campo e como foi calculado. |
| [`scripts/vereador_2024.py`](scripts/vereador_2024.py) | Refaz tudo a partir dos arquivos do TSE. |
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

Os mesmos arquivos também são servidos pelo site: `https://politicai.ia.br/dados/vereador-2024.csv` e
`https://politicai.ia.br/dados/vereador-2024/<UF>.json`.

## Servidor MCP

O servidor deixa qualquer cliente compatível com o Model Context Protocol (assistentes de IA, editores de
código e agentes) consultar a base e responder perguntas como "quantos votos elegeram um vereador em
Ariquemes?" citando a fonte. Não tem dependências e só lê os dados.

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

| Ferramenta | O que faz |
|---|---|
| `buscar_municipio` | Acha o município pelo nome (parcial, com ou sem acento) e devolve a UF. |
| `consultar_municipio` | Números de 2024 do município, com quociente, mínimo de 10% e último eleito. |
| `comparar_municipios` | Municípios do mesmo estado com eleitorado parecido. |
| `resumo_nacional` | Totais do país e medianas por faixa de eleitorado. |

Testes: `npm test` (Node 18 ou mais novo).

## Como foi calculado

- Eleição ordinária de 06/10/2024 (código 619) e cargo de vereador (código 13), nos arquivos
  `votacao_candidato_munzona_2024` e `detalhe_votacao_munzona_2024` do Portal de Dados Abertos do TSE.
- Votos válidos = nominais válidos + legenda válidos, somados por zona.
- Cadeiras = candidatos com situação ELEITO POR QP ou ELEITO POR MÉDIA na totalização mais recente.
- Quociente eleitoral pelo [Código Eleitoral, art. 106](https://www.planalto.gov.br/ccivil_03/leis/l4737compilado.htm);
  votação mínima = 10% do quociente (art. 108).

Detalhes e limitações em [`DICIONARIO.md`](DICIONARIO.md).

## Licença e como citar

- **Dados** (`dados/`): [CC BY 4.0](LICENSE-DADOS.md). Pode copiar, adaptar e republicar, inclusive em uso
  comercial, citando: *PoliticAI (politicai.ia.br), a partir de dados do TSE*.
- **Código** (`mcp/`, `scripts/`): [MIT](LICENSE).
- Citação acadêmica: veja [`CITATION.cff`](CITATION.cff) (o botão "Cite this repository" do GitHub usa esse arquivo).

## English summary

Official 2024 Brazilian city council (vereador) election figures for all 5,545 municipalities: electorate,
turnout, valid votes, seats, electoral quotient, the 10% individual threshold, votes of the last elected
councillor, the highest-voted candidate left without a seat, and number of candidates. Source: Brazil's
Superior Electoral Court (TSE) open data, compiled by [PoliticAI](https://politicai.ia.br). Data under
CC BY 4.0, code under MIT. Includes a dependency-free MCP server (`npx -y github:bonometti7/dados-vereador-2024`).
