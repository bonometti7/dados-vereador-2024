# Dicionário dos campos

Uma linha por município com eleição de vereador em 2024 (5.545 municípios; o Distrito Federal não elege
vereador). Eleição ordinária de 06/10/2024 (código 619 no TSE), cargo de vereador (código 13).

| Campo | Tipo | O que é |
|---|---|---|
| `uf` | texto | Sigla do estado (só no CSV; nos JSON, é o nome do arquivo). |
| `municipio` | texto | Nome do município, com acento, como no TSE. |
| `eleitorado` | inteiro | Eleitores aptos no município. |
| `comparecimentoPct` | decimal | Comparecimento no primeiro turno, em % do eleitorado (uma casa). |
| `votosValidos` | inteiro | Votos válidos para vereador: nominais válidos + legenda válidos, somados por zona. |
| `cadeiras` | inteiro | Vagas na Câmara: candidatos com situação ELEITO POR QP ou ELEITO POR MÉDIA na totalização mais recente. |
| `quociente` | inteiro | Quociente eleitoral: votos válidos ÷ cadeiras; fração acima de meio arredonda para cima (Código Eleitoral, art. 106). |
| `barreira` | inteiro | Votação individual mínima para ocupar vaga: 10% do quociente, arredondado para cima (Código Eleitoral, art. 108). |
| `menorVotacaoEleito` | inteiro | Votos do último eleito (o eleito com menos votos). |
| `maiorVotacaoNaoEleito` | inteiro | Votos do candidato mais votado que ficou sem vaga. |
| `candidatos` | inteiro | Candidatos a vereador que aparecem no arquivo de votação do TSE no município (inclusive com zero voto). |
| `medianaGastoEleito` | decimal (R$) | Gasto mediano dos eleitos: soma das despesas contratadas declaradas ao TSE por candidato. |
| `medianaGastoNaoEleito` | decimal (R$) | Gasto mediano de quem não se elegeu. |
| `maiorGastoEleito` | decimal (R$) | Maior gasto entre os eleitos do município. |
| `medianaCustoPorVotoEleito` | decimal (R$) | Mediana de (gasto ÷ votos nominais) entre os eleitos. |
| `pctReceitaFefcEleitos` | decimal (%) | Parte das receitas dos eleitos que veio do Fundo Especial de Financiamento de Campanha. |

Os cinco campos de gasto vêm da prestação de contas de 2024 (arquivos `despesas_contratadas_candidatos_2024` e
`receitas_candidatos_2024`), contas finais, e só consideram candidatos que registraram alguma receita ou despesa.
O gasto inclui despesas pagas com recurso estimável (doação de serviço ou cessão de bem).

## Arquivos

| Arquivo | Formato |
|---|---|
| `dados/vereador-2024.csv` | CSV com cabeçalho, UTF-8, separador vírgula, decimal com ponto. |
| `dados/uf/<UF>.json` | `{"campos": [...], "municipios": [[...], ...]}`: cada linha segue a ordem de `campos`. |
| `dados/resumo.json` | Totais do país e medianas por faixa de eleitorado (até 10 mil, 10 a 50 mil, 50 a 200 mil, 200 mil a 1 milhão, mais de 1 milhão). |
| `dados/capitais.json` | As 26 capitais, em ordem de eleitorado. |
| `dados/vereador-2024-gastos.csv` | Gastos por município: candidatos, candidatos com contas, gasto mediano de eleitos e não eleitos, maior gasto de eleito, custo por voto, gasto total e peso do fundo eleitoral. |
| `dados/gastos-resumo.json` | Gastos do país e por faixa de eleitorado, origem do dinheiro dos eleitos e % de eleitos por quarto de gasto dentro do município. |

## Cuidados de leitura

- `menorVotacaoEleito` é o que bastou em 2024, não uma meta para 2028: o eleitorado, o número de candidatos e
  os votos de cada partido mudam.
- Votação individual alta não garante vaga: a cadeira é do partido que fez quociente. Por isso
  `maiorVotacaoNaoEleito` pode ser maior que `menorVotacaoEleito`.
- Gasto maior não prova que o dinheiro elegeu: candidato com base, mandato ou partido forte também arrecada mais.
- Municípios sem eleitos na totalização (eleição anulada, pendente ou sub judice na data da extração) ficaram
  de fora.
- O cálculo das sobras (Código Eleitoral, art. 109) não está na base: depende do resultado de todos os
  partidos e teve as regras alteradas pela Lei 14.211/2021 e pelo STF.

## Prefeito 2024

Uma linha por município com prefeito eleito na totalização do TSE (5.528 municípios; o Distrito Federal não
elege prefeito). Eleição ordinária de 2024 (código 619 no 1º turno e 620 no 2º), cargo de prefeito (código 11).
Arquivos: `dados/prefeito-2024.csv` (com `uf` na frente), `dados/prefeito/uf/<UF>.json` (mesmo formato
`{"campos": [...], "municipios": [[...]]}`), `dados/prefeito/capitais.json` (as 26 capitais, com `uf`) e
`dados/prefeito/resumo.json`.

| Campo | Tipo | O que é |
|---|---|---|
| `uf` | texto | Sigla do estado (só no CSV e em `capitais.json`; nos JSON por estado, é o nome do arquivo). |
| `municipio` | texto | Nome do município, com acento, como no TSE. |
| `eleitorado` | inteiro | Eleitores aptos no município. |
| `comparecimentoPct` | decimal | Comparecimento no 1º turno, em % do eleitorado. |
| `candidatos` | inteiro ou null | Candidatos a prefeito com voto nominal válido no 1º turno. |
| `turnos` | 1 ou 2 | Turno em que a eleição se decidiu. |
| `partidoEleito` | texto | Sigla do partido do eleito. |
| `votosEleito` | inteiro | Votos do eleito no turno decisivo. |
| `pctEleito` | decimal | % dos votos válidos do eleito no turno decisivo. |
| `votosSegundo` | inteiro ou null | Votos do segundo colocado no turno decisivo (null quando houve candidato único). |
| `margemPct` | decimal ou null | Diferença, em pontos percentuais dos válidos, entre o 1º e o 2º colocado no turno decisivo. |
| `margemVotos` | inteiro ou null | Diferença em votos entre o 1º e o 2º colocado no turno decisivo. |
| `reeleito` | true, false ou null | O eleito de 2024 também foi eleito prefeito titular do mesmo município na eleição ordinária de 2020. |
| `gastoEleito` | decimal (R$) ou null | Despesas contratadas do eleito, prestação de contas final. |
| `gastoSegundo` | decimal (R$) ou null | Despesas contratadas do segundo colocado. |
| `custoPorVotoEleito` | decimal (R$) ou null | `gastoEleito` ÷ votos do eleito no 1º turno. |
| `pctReceitaFefcEleito` | decimal (%) ou null | Parte da receita do eleito que veio do Fundo Especial de Financiamento de Campanha. |

No servidor MCP, a ferramenta `consultar_prefeito` devolve esses campos com nomes explicativos: `decididaNoTurno`
(`turnos`), `partidoDoEleito`, `votosDoEleito`, `pctDosValidosDoEleito`, `votosDoSegundo`, `margemEmPontos`,
`margemEmVotos`, `eleitoTambemEleitoEm2020` (`reeleito`), `gastoDoEleitoReais`, `gastoDoSegundoReais`,
`eleitoGastouMaisQueSegundo`, `custoPorVotoDoEleitoReais` e `pctReceitaDoEleitoVindaDoFundoEleitoral`.

`dados/prefeito/resumo.json` traz, para o Brasil e para cada faixa de eleitorado: `medianaPctEleito`,
`medianaMargemPct`, `pctDecididasPorMenosDe5Pontos`, `pctCandidatoUnico`, `pctReeleitos` (entre os eleitos com
dado), `medianaGastoEleito`, `medianaCustoPorVotoEleito`, `pctEleitoGastouMaisQueSegundo`,
`pctReceitaFefcEleitos` e `cidadesComSegundoTurno`. Também conta `municipiosSemEleitoNaTotalizacao` e lista
`municipiosSemPrimeiroTurnoNoArquivo`.

### Cuidados de leitura (prefeito)

- `reeleito` é um piso. `true` quer dizer que o eleito de 2024 também foi eleito prefeito titular da mesma cidade
  na eleição ordinária de 2020. `false` não prova que ele não governava: vice que assumiu o cargo ou eleito em
  eleição suplementar aparece como `false`. O cruzamento com 2020 é feito só em memória, sem gravar documento.
- Em cidade decidida no 2º turno, votos, percentual e margem são do 2º turno; já `custoPorVotoEleito` usa os votos
  do 1º turno.
- Candidato único: `votosSegundo`, `margemPct`, `margemVotos` e `gastoSegundo` ficam `null`.
- 33 municípios sem prefeito eleito na totalização do TSE (eleição anulada, pendente ou sub judice na data da
  extração) ficaram de fora.
- O arquivo do TSE não traz as linhas do 1º turno de Aracaju (SE): lá `candidatos` e `custoPorVotoEleito` são
  `null`.
- Gasto maior não prova que o dinheiro elegeu. Nenhum nome de candidato, CPF ou fornecedor é gravado.
