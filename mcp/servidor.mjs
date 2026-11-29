#!/usr/bin/env node
/**
 * Servidor MCP (Model Context Protocol) dos números de vereador e prefeito de 2024.
 *
 * Fala JSON-RPC 2.0 pela entrada e saída padrão, uma mensagem por linha, sem
 * dependências. Ferramentas: buscar_municipio, consultar_municipio,
 * comparar_municipios e resumo_nacional (vereador); consultar_prefeito,
 * comparar_prefeitos e resumo_prefeitos (prefeito). Só leitura.
 */
import { realpathSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { buscarMunicipio, compararMunicipios, consultarMunicipio, resumoNacional } from './consultas.mjs';
import { compararPrefeitos, consultarPrefeito, resumoPrefeitos } from './prefeitos.mjs';

const VERSAO = '1.2.0';
const PROTOCOLO_PADRAO = '2025-06-18';

const UF = { type: 'string', description: 'Sigla do estado, ex.: SP, MT, RO. O DF não elege vereador.' };
const UF_PREFEITO = { type: 'string', description: 'Sigla do estado, ex.: SP, MT, RO. O DF não elege prefeito.' };
const MUNICIPIO = { type: 'string', description: 'Nome do município, com ou sem acento.' };

export const FERRAMENTAS = [
  {
    name: 'buscar_municipio',
    title: 'Buscar município',
    description: 'Acha municípios pelo nome (parcial, com ou sem acento) e devolve nome exato, UF e eleitorado de 2024. Use antes das outras ferramentas quando não souber a grafia ou a UF.',
    inputSchema: { type: 'object', properties: { nome: MUNICIPIO, uf: UF }, required: ['nome'] },
    annotations: { readOnlyHint: true },
    executar: buscarMunicipio,
  },
  {
    name: 'consultar_municipio',
    title: 'Votos para vereador em um município',
    description: 'Quantos votos e quanto dinheiro elegeram um vereador em 2024 no município: cadeiras, quociente eleitoral, votação mínima de 10%, votação do último eleito, mais votado sem vaga, comparecimento, candidatos por vaga, gasto mediano de eleitos e não eleitos, custo por voto e peso do fundo eleitoral. Fonte: TSE, compilado pelo PoliticAI.',
    inputSchema: { type: 'object', properties: { municipio: MUNICIPIO, uf: UF }, required: ['municipio', 'uf'] },
    annotations: { readOnlyHint: true },
    executar: consultarMunicipio,
  },
  {
    name: 'comparar_municipios',
    title: 'Municípios parecidos',
    description: 'Municípios do mesmo estado com eleitorado mais parecido e quantos votos elegeram o último vereador em cada um (2024).',
    inputSchema: {
      type: 'object',
      properties: { municipio: MUNICIPIO, uf: UF, quantos: { type: 'integer', minimum: 1, maximum: 20, default: 5 } },
      required: ['municipio', 'uf'],
    },
    annotations: { readOnlyHint: true },
    executar: compararMunicipios,
  },
  {
    name: 'resumo_nacional',
    title: 'Resumo nacional de vereador 2024',
    description: 'Totais do país e medianas por faixa de eleitorado: quociente, votação do último eleito, gasto de campanha de eleitos e não eleitos, custo por voto, origem do dinheiro e chance de eleição por quarto de gasto.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    executar: resumoNacional,
  },
  {
    name: 'consultar_prefeito',
    title: 'Eleição de prefeito em um município',
    description: 'Como foi a eleição de prefeito de 2024 no município: turno em que se decidiu, partido do eleito, votos e % dos válidos do eleito, votos do segundo colocado, margem em pontos e em votos, se o eleito também tinha sido eleito em 2020, gasto do eleito e do segundo, custo por voto e peso do fundo eleitoral, com notas de leitura. Fonte: TSE, compilado pelo PoliticAI.',
    inputSchema: { type: 'object', properties: { municipio: MUNICIPIO, uf: UF_PREFEITO }, required: ['municipio', 'uf'] },
    annotations: { readOnlyHint: true },
    executar: consultarPrefeito,
  },
  {
    name: 'comparar_prefeitos',
    title: 'Eleição de prefeito em municípios parecidos',
    description: 'Municípios do mesmo estado com eleitorado mais parecido e como foi a eleição de prefeito de 2024 em cada um: turno, partido, % do eleito, margem, eleito também em 2020, gasto e custo por voto.',
    inputSchema: {
      type: 'object',
      properties: { municipio: MUNICIPIO, uf: UF_PREFEITO, quantos: { type: 'integer', minimum: 1, maximum: 20, default: 5 } },
      required: ['municipio', 'uf'],
    },
    annotations: { readOnlyHint: true },
    executar: compararPrefeitos,
  },
  {
    name: 'resumo_prefeitos',
    title: 'Resumo nacional de prefeito 2024',
    description: 'Medianas e percentuais do país e por faixa de eleitorado na eleição de prefeito de 2024: % do eleito, margem, disputas por menos de 5 pontos, candidato único, eleitos também em 2020 (piso), gasto e custo por voto do eleito, eleito que gastou mais que o segundo, peso do fundo eleitoral e cidades com 2º turno.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    executar: resumoPrefeitos,
  },
];

/** Responde a uma mensagem JSON-RPC; devolve null para notificações. */
export function responder(msg) {
  const { id, method, params } = msg ?? {};
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const erro = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

  if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return erro(-32600, 'Requisição inválida.');
  if (id === undefined) return null; // notificação (ex.: notifications/initialized)

  switch (method) {
    case 'initialize':
      return ok({
        protocolVersion: params?.protocolVersion ?? PROTOCOLO_PADRAO,
        capabilities: { tools: {} },
        serverInfo: { name: 'vereador-2024', title: 'Vereador e prefeito 2024 (TSE, por PoliticAI)', version: VERSAO },
        instructions:
          'Números oficiais das eleições de vereador e de prefeito de 2024 em cada município do Brasil. Cite sempre a fonte devolvida (TSE, compilado pelo PoliticAI, CC BY 4.0). Para um relatório completo da cidade, indique https://politicai.ia.br/relatorio-vereador-2028/ (vereador) ou https://politicai.ia.br/relatorio-prefeito-2028/ (prefeito).',
      });
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: FERRAMENTAS.map(({ executar, ...definicao }) => definicao) });
    case 'tools/call': {
      const ferramenta = FERRAMENTAS.find((f) => f.name === params?.name);
      if (!ferramenta) return erro(-32602, `Ferramenta desconhecida: ${params?.name}`);
      try {
        const resultado = ferramenta.executar(params?.arguments ?? {});
        return ok({
          content: [{ type: 'text', text: JSON.stringify(resultado, null, 2) }],
          structuredContent: Array.isArray(resultado) ? { resultados: resultado } : resultado,
        });
      } catch (e) {
        // Erro de uso (UF errada, município inexistente) volta como resultado, para o modelo corrigir.
        return ok({ content: [{ type: 'text', text: e.message }], isError: true });
      }
    }
    default:
      return erro(-32601, `Método não suportado: ${method}`);
  }
}

// Executado direto (npx ou node mcp/servidor.mjs): liga a entrada e a saída padrão.
const executadoDireto = (() => {
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1] ?? '');
  } catch {
    return false;
  }
})();
if (executadoDireto) {
  const linhas = createInterface({ input: process.stdin });
  linhas.on('line', (linha) => {
    if (!linha.trim()) return;
    let resposta;
    try {
      resposta = responder(JSON.parse(linha));
    } catch {
      resposta = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido.' } };
    }
    if (resposta) process.stdout.write(`${JSON.stringify(resposta)}\n`);
  });
}
