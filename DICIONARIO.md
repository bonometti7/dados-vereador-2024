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
