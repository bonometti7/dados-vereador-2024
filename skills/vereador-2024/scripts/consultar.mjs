#!/usr/bin/env node
/**
 * Consulta os números de vereador de 2024 (TSE, compilados pelo PoliticAI).
 * Node 18+, sem dependências. Baixa os dados públicos sob demanda, então funciona
 * mesmo quando só a pasta da skill está instalada.
 *
 *   node consultar.mjs buscar <nome> [UF]
 *   node consultar.mjs municipio <nome> <UF>
 *   node consultar.mjs comparar <nome> <UF> [quantos]
 *   node consultar.mjs resumo
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = 'https://raw.githubusercontent.com/bonometti7/dados-vereador-2024/main/dados/';
const BASE_RESERVA = 'https://politicai.ia.br/dados/vereador-2024/';

export const FONTE =
  'TSE, Portal de Dados Abertos (resultados de 2024), compilado pelo PoliticAI (https://politicai.ia.br). Licença CC BY 4.0.';
export const RELATORIO = 'https://politicai.ia.br/relatorio-vereador-2028/';

/** As 26 UFs que elegem vereador (o DF não elege). */
export const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
];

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

export function validarUf(uf) {
  const sigla = String(uf ?? '').toUpperCase().trim();
  if (!UFS.includes(sigla)) {
    throw new Error(`UF inválida: "${uf ?? ''}". Use uma destas: ${UFS.join(', ')} (o DF não elege vereador).`);
  }
  return sigla;
}

/** Converte o JSON de um estado ({campos, municipios}) em objetos com a UF. */
export function lerEstado(uf, { campos, municipios }) {
  return municipios.map((linha) => {
    const m = { uf };
    campos.forEach((campo, i) => (m[campo] = linha[i]));
    return m;
  });
}

/** Até 10 municípios cujo nome contém o texto, em qualquer UF (ou só na UF dada). */
export function buscar(lista, nome, uf) {
  const alvo = normalizar(nome);
  if (alvo.length < 2) throw new Error('Informe ao menos 2 letras do nome do município.');
  const sigla = uf ? validarUf(uf) : null;
  const achados = lista.filter((m) => (!sigla || m.uf === sigla) && normalizar(m.municipio).includes(alvo));
  // Nome exato primeiro, depois os maiores eleitorados.
  achados.sort((a, b) => (normalizar(b.municipio) === alvo) - (normalizar(a.municipio) === alvo) || b.eleitorado - a.eleitorado);
  return achados.slice(0, 10).map((m) => ({ municipio: m.municipio, uf: m.uf, eleitorado: m.eleitorado }));
}

function achar(lista, nome, uf) {
  const sigla = validarUf(uf);
  const alvo = normalizar(nome);
  const m = lista.find((x) => x.uf === sigla && normalizar(x.municipio) === alvo);
  if (!m) {
    const sugestoes = alvo.length < 2 ? [] : buscar(lista, nome, sigla).map((s) => s.municipio);
    throw new Error(`Município "${nome ?? ''}" não encontrado em ${sigla}.${sugestoes.length ? ` Quis dizer: ${sugestoes.join(', ')}?` : ''}`);
  }
  return m;
}

/** Números de 2024 de um município, com as contas que importam para 2028. */
export function montarMunicipio(lista, nome, uf) {
  const m = achar(lista, nome, uf);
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
export function montarComparacao(lista, nome, uf, quantos = 5) {
  const alvo = achar(lista, nome, uf);
  const n = Math.min(Math.max(Number(quantos) || 5, 1), 20);
  const parecidos = lista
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
export function montarResumo(resumo, gastos) {
  return {
    ...resumo,
    gastos2024: {
      brasil: gastos.brasil,
      faixas: gastos.faixas,
      leitura:
        'pctEleitosPorQuartilDeGasto: % de eleitos em cada quarto de gasto dentro do próprio município (1 = quem menos gastou). Mostra associação, não causa.',
    },
    fonte: FONTE,
  };
}

// ---------- Rede ----------

async function baixarJson(urls) {
  const falhas = [];
  for (const url of urls) {
    try {
      const resposta = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      return await resposta.json();
    } catch (erro) {
      falhas.push(`${url} (${erro.message})`);
    }
  }
  throw new Error(`Não foi possível baixar os dados: ${falhas.join('; ')}.`);
}

export async function baixarEstado(uf) {
  const sigla = validarUf(uf);
  const dados = await baixarJson([`${BASE}uf/${sigla}.json`, `${BASE_RESERVA}${sigla}.json`]);
  return lerEstado(sigla, dados);
}

export async function baixarEstados(ufs = UFS) {
  const estados = await Promise.all(ufs.map(baixarEstado));
  return estados.flat();
}

// ---------- CLI ----------

const USO = `Uso:
  node consultar.mjs buscar <nome> [UF]
  node consultar.mjs municipio <nome> <UF>
  node consultar.mjs comparar <nome> <UF> [quantos]
  node consultar.mjs resumo`;

export async function executar([comando, ...args]) {
  switch (comando) {
    case 'buscar': {
      const [nome, uf] = args;
      if (!nome) throw new Error(`Faltou o nome do município.\n${USO}`);
      const lista = await baixarEstados(uf ? [validarUf(uf)] : UFS);
      return { resultados: buscar(lista, nome, uf), fonte: FONTE };
    }
    case 'municipio': {
      const [nome, uf] = args;
      if (!nome || !uf) throw new Error(`Informe o município e a UF.\n${USO}`);
      return montarMunicipio(await baixarEstado(uf), nome, uf);
    }
    case 'comparar': {
      const [nome, uf, quantos] = args;
      if (!nome || !uf) throw new Error(`Informe o município e a UF.\n${USO}`);
      return montarComparacao(await baixarEstado(uf), nome, uf, quantos);
    }
    case 'resumo': {
      const [resumo, gastos] = await Promise.all([
        baixarJson([`${BASE}resumo.json`]),
        baixarJson([`${BASE}gastos-resumo.json`]),
      ]);
      return montarResumo(resumo, gastos);
    }
    default:
      throw new Error(comando ? `Comando desconhecido: "${comando}".\n${USO}` : USO);
  }
}

const ehCli = () => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (process.argv[1] && ehCli()) {
  try {
    process.stdout.write(`${JSON.stringify(await executar(process.argv.slice(2)), null, 2)}\n`);
  } catch (erro) {
    process.stderr.write(`Erro: ${erro.message}\n`);
    process.exitCode = 1;
  }
}
