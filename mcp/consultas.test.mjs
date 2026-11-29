import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { buscarMunicipio, compararMunicipios, consultarMunicipio, municipios, resumoNacional } from './consultas.mjs';
import { responder } from './servidor.mjs';

test('base tem os 5.545 municípios do resumo nacional', () => {
  assert.equal(municipios().length, resumoNacional().municipios);
});

test('busca sem acento e sem caixa acha o nome exato primeiro', () => {
  const r = buscarMunicipio({ nome: 'cuiaba' });
  assert.equal(r[0].municipio, 'Cuiabá');
  assert.equal(r[0].uf, 'MT');
});

test('consulta devolve as contas do município com a fonte', () => {
  const r = consultarMunicipio({ municipio: 'porto velho', uf: 'ro' });
  assert.equal(r.municipio, 'Porto Velho');
  assert.ok(r.votacaoMinimaIndividual < r.quocienteEleitoral);
  assert.equal(r.prefeitoPodeTerSegundoTurno, r.eleitorado > 200_000);
  assert.match(r.fonte, /TSE/);
});

test('UF inválida e município inexistente dão erro explicativo', () => {
  assert.throws(() => consultarMunicipio({ municipio: 'Brasília', uf: 'DF' }), /UF inválida/);
  assert.throws(() => consultarMunicipio({ municipio: 'Cuiaba Velha', uf: 'MT' }), /não encontrado/);
});

test('comparação traz só municípios do mesmo estado, sem o próprio', () => {
  const r = compararMunicipios({ municipio: 'Ariquemes', uf: 'RO', quantos: 3 });
  assert.equal(r.parecidos.length, 3);
  assert.ok(r.parecidos.every((p) => p.municipio !== 'Ariquemes'));
});

test('protocolo: initialize, tools/list e tools/call', () => {
  const init = responder({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(responder({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const lista = responder({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(lista.result.tools.map((t) => t.name), [
    'buscar_municipio', 'consultar_municipio', 'comparar_municipios', 'resumo_nacional',
    'consultar_prefeito', 'comparar_prefeitos', 'resumo_prefeitos',
  ]);
  assert.ok(lista.result.tools.every((t) => t.annotations.readOnlyHint));
  const chamada = responder({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'consultar_municipio', arguments: { municipio: 'Cuiabá', uf: 'MT' } } });
  assert.equal(chamada.result.structuredContent.municipio, 'Cuiabá');
  const erro = responder({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'consultar_municipio', arguments: { municipio: 'X', uf: 'ZZ' } } });
  assert.equal(erro.result.isError, true);
  assert.equal(responder({ jsonrpc: '2.0', id: 5, method: 'nada' }).error.code, -32601);
});

test('servidor responde pela entrada e saída padrão', async () => {
  const filho = spawn(process.execPath, [new URL('./servidor.mjs', import.meta.url).pathname]);
  const saida = new Promise((resolve) => {
    let buf = '';
    filho.stdout.on('data', (d) => {
      buf += d;
      if (buf.includes('\n')) resolve(JSON.parse(buf.split('\n')[0]));
    });
  });
  filho.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })}\n`);
  const resposta = await saida;
  filho.kill();
  assert.equal(resposta.result.tools.length, 7);
});

test('consulta traz os gastos de 2024 do município', () => {
  const r = consultarMunicipio({ municipio: 'Cuiabá', uf: 'MT' });
  assert.ok(r.gastos2024.medianaGastoEleitoReais > 0);
  assert.ok(r.gastos2024.maiorGastoEleitoReais >= r.gastos2024.medianaGastoEleitoReais);
});

test('resumo nacional traz gastos por faixa com chance por quarto de gasto', () => {
  const g = resumoNacional().gastos2024;
  assert.equal(g.faixas.length, 5);
  assert.ok(g.brasil.pctEleitosPorQuartilDeGasto['4'] > g.brasil.pctEleitosPorQuartilDeGasto['1']);
});
