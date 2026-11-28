/**
 * Consultas sobre os números de vereador de 2024 (dados/uf/<UF>.json).
 * Sem dependências: lê os arquivos do próprio repositório.
 */
import { readFileSync, readdirSync } from 'node:fs';

const PASTA = new URL('../dados/uf/', import.meta.url);
const RESUMO = new URL('../dados/resumo.json', import.meta.url);
const GASTOS = new URL('../dados/gastos-resumo.json', import.meta.url);

export const FONTE =
  'TSE, Portal de Dados Abertos (resultados de 2024), compilado pelo PoliticAI (https://politicai.ia.br). Licença CC BY 4.0.';
export const RELATORIO = 'https://politicai.ia.br/relatorio-vereador-2028/';

const FAIXAS = [
  [10_000, 'Até 10 mil eleitores'],
  [50_000, 'De 10 mil a 50 mil'],
  [200_000, 'De 50 mil a 200 mil'],
  [1_000_000, 'De 200 mil a 1 milhão'],
  [Number.POSITIVE_INFINITY, 'Mais de 1 milhão'],
];

export const faixaDe = (eleitorado) => FAIXAS.find(([limite]) => eleitorado <= limite)[1];

/** Tira acento e caixa, para "sao jose" achar "São José". */
export const normalizar = (texto) =>
  String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

let cache = null;

/** Todos os municípios, com a UF. Lido uma vez. */
export function municipios() {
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

export const UFS = () => [...new Set(municipios().map((m) => m.uf))];

function validarUf(uf) {
  const sigla = String(uf ?? '').toUpperCase().trim();
  if (!UFS().includes(sigla)) {
    throw new Error(`UF inválida: "${uf}". Use uma destas: ${UFS().join(', ')} (o DF não elege vereador).`);
  }
  return sigla;
}

/** Até 10 municípios cujo nome contém o texto, em qualquer UF (ou só na UF dada). */
export function buscarMunicipio({ nome, uf } = {}) {
  const alvo = normalizar(nome);
  if (alvo.length < 2) throw new Error('Informe ao menos 2 letras do nome do município.');
  const sigla = uf ? validarUf(uf) : null;
  const achados = municipios().filter((m) => (!sigla || m.uf === sigla) && normalizar(m.municipio).includes(alvo));
  // Nome exato primeiro, depois os maiores eleitorados.
  achados.sort((a, b) => (normalizar(b.municipio) === alvo) - (normalizar(a.municipio) === alvo) || b.eleitorado - a.eleitorado);
  return achados.slice(0, 10).map((m) => ({ municipio: m.municipio, uf: m.uf, eleitorado: m.eleitorado }));
}

function acharMunicipio(municipio, uf) {
  const sigla = validarUf(uf);
  const alvo = normalizar(municipio);
  const m = municipios().find((x) => x.uf === sigla && normalizar(x.municipio) === alvo);
  if (!m) {
    const sugestoes = buscarMunicipio({ nome: municipio, uf: sigla }).map((s) => s.municipio);
    throw new Error(`Município "${municipio}" não encontrado em ${sigla}.${sugestoes.length ? ` Quis dizer: ${sugestoes.join(', ')}?` : ''}`);
  }
  return m;
}

/** Números de 2024 de um município, com as contas que importam para 2028. */
export function consultarMunicipio({ municipio, uf } = {}) {
  const m = acharMunicipio(municipio, uf);
  return {
    municipio: m.municipio,
    uf: m.uf,
    faixa: faixaDe(m.eleitorado),
    eleitorado: m.eleitorado,
    comparecimentoPct: m.comparecimentoPct,
    votosValidos: m.votosValidos,
    cadeiras: m.cadeiras,
    candidatos: m.candidatos,
    candidatosPorVaga: Math.round((m.candidatos / m.cadeiras) * 10) / 10,
    quocienteEleitoral: m.quociente,
    votacaoMinimaIndividual: m.barreira,
    votacaoDoUltimoEleito: m.menorVotacaoEleito,
    maiorVotacaoSemVaga: m.maiorVotacaoNaoEleito,
    maisVotadoSemVagaPassouDoUltimoEleito: m.maiorVotacaoNaoEleito > m.menorVotacaoEleito,
    ultimoEleitoEmPctDoQuociente: Math.round((m.menorVotacaoEleito / m.quociente) * 1000) / 10,
    prefeitoPodeTerSegundoTurno: m.eleitorado > 200_000,
    gastos2024:
      m.medianaGastoEleito == null
        ? null
        : {
            medianaGastoEleitoReais: m.medianaGastoEleito,
            medianaGastoNaoEleitoReais: m.medianaGastoNaoEleito,
            maiorGastoEleitoReais: m.maiorGastoEleito,
            medianaCustoPorVotoEleitoReais: m.medianaCustoPorVotoEleito,
            pctReceitaDosEleitosVindaDoFundoEleitoral: m.pctReceitaFefcEleitos,
            nota: 'Despesas contratadas declaradas ao TSE (inclui doação em serviço ou bem); medianas entre quem registrou receita ou despesa.',
          },
    notas: [
      'Quociente eleitoral: votos válidos divididos pelas cadeiras (Código Eleitoral, art. 106).',
      'Votação mínima individual: 10% do quociente para ocupar vaga (Código Eleitoral, art. 108).',
      'Segundo turno para prefeito só acima de 200 mil eleitores (Constituição, art. 29, II).',
    ],
    relatorioCompleto: RELATORIO,
    fonte: FONTE,
  };
}

/** Municípios do mesmo estado com eleitorado mais parecido. */
export function compararMunicipios({ municipio, uf, quantos = 5 } = {}) {
  const alvo = acharMunicipio(municipio, uf);
  const n = Math.min(Math.max(Number(quantos) || 5, 1), 20);
  const parecidos = municipios()
    .filter((m) => m.uf === alvo.uf && m.municipio !== alvo.municipio)
    .sort((a, b) => Math.abs(a.eleitorado - alvo.eleitorado) - Math.abs(b.eleitorado - alvo.eleitorado) || b.eleitorado - a.eleitorado)
    .slice(0, n)
    .map((m) => ({
      municipio: m.municipio,
      eleitorado: m.eleitorado,
      cadeiras: m.cadeiras,
      quocienteEleitoral: m.quociente,
      votacaoDoUltimoEleito: m.menorVotacaoEleito,
      medianaGastoEleitoReais: m.medianaGastoEleito ?? null,
    }));
  return { municipio: alvo.municipio, uf: alvo.uf, eleitorado: alvo.eleitorado, parecidos, fonte: FONTE };
}

/** Totais do país e medianas por faixa de eleitorado, com os gastos de campanha de 2024. */
export function resumoNacional() {
  const gastos = JSON.parse(readFileSync(GASTOS, 'utf-8'));
  return {
    ...JSON.parse(readFileSync(RESUMO, 'utf-8')),
    gastos2024: {
      brasil: gastos.brasil,
      faixas: gastos.faixas,
      leitura:
        'pctEleitosPorQuartilDeGasto: % de eleitos em cada quarto de gasto dentro do próprio município (1 = quem menos gastou). Mostra associação, não causa.',
    },
    fonte: FONTE,
  };
}
