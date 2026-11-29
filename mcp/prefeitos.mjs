/**
 * Consultas sobre os números de prefeito de 2024 (dados/prefeito/uf/<UF>.json).
 * Sem dependências: lê os arquivos do próprio repositório, só quando uma
 * ferramenta de prefeito é chamada.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { faixaDe, normalizar } from './consultas.mjs';

const PASTA = new URL('../dados/prefeito/uf/', import.meta.url);
const RESUMO = new URL('../dados/prefeito/resumo.json', import.meta.url);

export const FONTE_PREFEITO =
  'TSE, Portal de Dados Abertos (resultados, candidatos e prestação de contas de 2024; candidatos de 2020), compilado pelo PoliticAI (https://politicai.ia.br). Licença CC BY 4.0.';
export const RELATORIO_PREFEITO = 'https://politicai.ia.br/relatorio-prefeito-2028/';

let cache = null;

/** Todos os municípios com prefeito eleito na base, com a UF. Lido uma vez. */
export function prefeituras() {
  if (cache) return cache;
  cache = [];
  for (const arquivo of readdirSync(PASTA).filter((f) => f.endsWith('.json')).sort()) {
    const uf = arquivo.replace('.json', '');
    const { campos, municipios: linhas } = JSON.parse(readFileSync(new URL(arquivo, PASTA), 'utf-8'));
    for (const linha of linhas) {
      const m = { uf };
      campos.forEach((campo, i) => (m[campo] = linha[i]));
      cache.push(m);
    }
  }
  return cache;
}

const UFS_PREFEITO = () => [...new Set(prefeituras().map((m) => m.uf))];

function validarUf(uf) {
  const sigla = String(uf ?? '').toUpperCase().trim();
  if (!UFS_PREFEITO().includes(sigla)) {
    throw new Error(`UF inválida: "${uf ?? ''}". Use uma destas: ${UFS_PREFEITO().join(', ')} (o DF não elege prefeito).`);
  }
  return sigla;
}

function acharPrefeitura(municipio, uf) {
  const sigla = validarUf(uf);
  const alvo = normalizar(municipio);
  const m = prefeituras().find((x) => x.uf === sigla && normalizar(x.municipio) === alvo);
  if (!m) {
    const sugestoes =
      alvo.length < 2
        ? []
        : prefeituras()
            .filter((x) => x.uf === sigla && normalizar(x.municipio).includes(alvo))
            .sort((a, b) => b.eleitorado - a.eleitorado)
            .slice(0, 10)
            .map((x) => x.municipio);
    throw new Error(
      `Município "${municipio ?? ''}" não encontrado em ${sigla} na base de prefeito.${sugestoes.length ? ` Quis dizer: ${sugestoes.join(', ')}?` : ''} Municípios sem prefeito eleito na totalização do TSE (eleição anulada, pendente ou sub judice) ficaram de fora.`,
    );
  }
  return m;
}

/** Notas em linguagem simples, conforme o que o município tem de particular. */
function notasDe(m) {
  const notas = [];
  if (m.turnos === 2) notas.push('Decidida no 2º turno: votos, percentual e margem do eleito e do segundo colocado são do 2º turno.');
  else notas.push('Decidida no 1º turno. Segundo turno só é possível acima de 200 mil eleitores (Constituição, art. 29, II).');
  if (m.votosSegundo == null) notas.push('Candidato único: não houve segundo colocado, por isso margem e gasto do segundo vêm nulos.');
  notas.push(
    'eleitoTambemEleitoEm2020 é true quando o eleito de 2024 também foi eleito prefeito titular do mesmo município na eleição ordinária de 2020. false não prova que ele não governava: quem assumiu como vice ou em eleição suplementar aparece como false.',
  );
  notas.push('Custo por voto = gasto do eleito ÷ votos dele no 1º turno.');
  if (m.candidatos == null) notas.push('O arquivo do TSE não traz as linhas do 1º turno deste município: candidatos e custo por voto vêm nulos.');
  notas.push('Gasto = despesas contratadas declaradas ao TSE na prestação de contas final (inclui doação em serviço ou bem). Gasto maior não prova que o dinheiro elegeu.');
  return notas;
}

/** Números da eleição de prefeito de 2024 em um município. */
export function consultarPrefeito({ municipio, uf } = {}) {
  const m = acharPrefeitura(municipio, uf);
  return {
    municipio: m.municipio,
    uf: m.uf,
    faixa: faixaDe(m.eleitorado),
    eleitorado: m.eleitorado,
    comparecimentoPct: m.comparecimentoPct,
    candidatos: m.candidatos,
    decididaNoTurno: m.turnos,
    partidoDoEleito: m.partidoEleito,
    votosDoEleito: m.votosEleito,
    pctDosValidosDoEleito: m.pctEleito,
    votosDoSegundo: m.votosSegundo,
    margemEmPontos: m.margemPct,
    margemEmVotos: m.margemVotos,
    eleitoTambemEleitoEm2020: m.reeleito,
    gastoDoEleitoReais: m.gastoEleito,
    gastoDoSegundoReais: m.gastoSegundo,
    eleitoGastouMaisQueSegundo: m.gastoEleito == null || m.gastoSegundo == null ? null : m.gastoEleito > m.gastoSegundo,
    custoPorVotoDoEleitoReais: m.custoPorVotoEleito,
    pctReceitaDoEleitoVindaDoFundoEleitoral: m.pctReceitaFefcEleito,
    notas: notasDe(m),
    relatorioCompleto: RELATORIO_PREFEITO,
    fonte: FONTE_PREFEITO,
  };
}

/** Municípios do mesmo estado com eleitorado mais parecido, com o resultado de prefeito. */
export function compararPrefeitos({ municipio, uf, quantos = 5 } = {}) {
  const alvo = acharPrefeitura(municipio, uf);
  const n = Math.min(Math.max(Math.trunc(Number(quantos)) || 5, 1), 20);
  const parecidos = prefeituras()
    .filter((m) => m.uf === alvo.uf && m.municipio !== alvo.municipio)
    .sort((a, b) => Math.abs(a.eleitorado - alvo.eleitorado) - Math.abs(b.eleitorado - alvo.eleitorado) || b.eleitorado - a.eleitorado)
    .slice(0, n)
    .map((m) => ({
      municipio: m.municipio,
      eleitorado: m.eleitorado,
      decididaNoTurno: m.turnos,
      partidoDoEleito: m.partidoEleito,
      pctDosValidosDoEleito: m.pctEleito,
      margemEmPontos: m.margemPct,
      eleitoTambemEleitoEm2020: m.reeleito,
      gastoDoEleitoReais: m.gastoEleito,
      custoPorVotoDoEleitoReais: m.custoPorVotoEleito,
    }));
  return { municipio: alvo.municipio, uf: alvo.uf, eleitorado: alvo.eleitorado, parecidos, fonte: FONTE_PREFEITO };
}

/** Medianas e percentuais do país e por faixa de eleitorado (prefeito 2024). */
export function resumoPrefeitos() {
  const { fonte: arquivosDoTse, ...resumo } = JSON.parse(readFileSync(RESUMO, 'utf-8'));
  return {
    ...resumo,
    arquivosDoTse,
    leitura: [
      'pctReeleitos: % dos eleitos de 2024 que também tinham sido eleitos prefeito titular do mesmo município em 2020. É um piso: vice que assumiu ou eleito em suplementar não conta.',
      'medianaMargemPct e pctDecididasPorMenosDe5Pontos: diferença em pontos percentuais dos válidos entre o 1º e o 2º colocado no turno decisivo.',
      'medianaCustoPorVotoEleito: gasto do eleito ÷ votos dele no 1º turno.',
      'pctEleitoGastouMaisQueSegundo mostra associação, não causa.',
      'Municípios sem prefeito eleito na totalização do TSE ficaram de fora (municipiosSemEleitoNaTotalizacao).',
    ],
    relatorioCompleto: RELATORIO_PREFEITO,
    fonte: FONTE_PREFEITO,
  };
}
