import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compararPrefeitos, consultarPrefeito, prefeituras, resumoPrefeitos } from './prefeitos.mjs';
import { responder } from './servidor.mjs';

test('base de prefeito tem os 5.528 municípios do resumo', () => {
  assert.equal(prefeituras().length, resumoPrefeitos().municipios);
  assert.equal(resumoPrefeitos().municipios, 5528);
});

test('prefeito de Cuiabá: números oficiais do 2º turno, com notas e link do relatório', () => {
  const r = consultarPrefeito({ municipio: 'cuiaba', uf: 'mt' });
  assert.equal(r.municipio, 'Cuiabá');
  assert.equal(r.decididaNoTurno, 2);
  assert.equal(r.partidoDoEleito, 'PL');
  assert.equal(r.votosDoEleito, 171324);
  assert.equal(r.pctDosValidosDoEleito, 53.8);
  assert.equal(r.votosDoSegundo, 147127);
  assert.equal(r.margemEmVotos, r.votosDoEleito - r.votosDoSegundo);
  assert.equal(r.eleitoTambemEleitoEm2020, false);
  assert.equal(r.eleitoGastouMaisQueSegundo, true);
  assert.ok(r.notas.some((n) => /2º turno/.test(n)));
  assert.ok(r.notas.some((n) => /não prova que ele não governava/.test(n)));
  assert.equal(r.relatorioCompleto, 'https://politicai.ia.br/relatorio-prefeito-2028/');
  assert.match(r.fonte, /TSE.*PoliticAI.*CC BY 4\.0/);
});

test('município inexistente sugere nomes parecidos e explica quem ficou de fora', () => {
  assert.throws(() => consultarPrefeito({ municipio: 'Cuiab', uf: 'MT' }), /não encontrado em MT.*Quis dizer: Cuiabá\?.*ficaram de fora/);
  assert.throws(() => consultarPrefeito({ municipio: 'Cuiaba Velha', uf: 'MT' }), /não encontrado em MT/);
});

test('UF inválida dá erro explicativo (o DF não elege prefeito)', () => {
  assert.throws(() => consultarPrefeito({ municipio: 'Brasília', uf: 'DF' }), /UF inválida.*DF não elege prefeito/);
  assert.throws(() => compararPrefeitos({ municipio: 'Cuiabá', uf: '' }), /UF inválida/);
});

test('candidato único: segundo colocado, margem e gasto do segundo vêm nulos', () => {
  const r = consultarPrefeito({ municipio: 'Branquinha', uf: 'AL' });
  assert.equal(r.candidatos, 1);
  assert.equal(r.pctDosValidosDoEleito, 100);
  assert.equal(r.votosDoSegundo, null);
  assert.equal(r.margemEmPontos, null);
  assert.equal(r.margemEmVotos, null);
  assert.equal(r.gastoDoSegundoReais, null);
  assert.equal(r.eleitoGastouMaisQueSegundo, null);
  assert.ok(r.notas.some((n) => /Candidato único/.test(n)));
});

test('Aracaju, sem 1º turno no arquivo do TSE, traz candidatos e custo por voto nulos com nota', () => {
  const r = consultarPrefeito({ municipio: 'Aracaju', uf: 'SE' });
  assert.equal(r.candidatos, null);
  assert.equal(r.custoPorVotoDoEleitoReais, null);
  assert.ok(r.notas.some((n) => /1º turno deste município/.test(n)));
});

test('comparar prefeitos limita a quantidade entre 1 e 20 e fica no mesmo estado', () => {
  const r = compararPrefeitos({ municipio: 'Cuiabá', uf: 'MT', quantos: 99 });
  assert.equal(r.parecidos.length, 20);
  assert.ok(r.parecidos.every((p) => p.municipio !== 'Cuiabá'));
  assert.ok(prefeituras().filter((m) => m.uf === 'MT').some((m) => m.municipio === r.parecidos[0].municipio));
  assert.equal(compararPrefeitos({ municipio: 'Cuiabá', uf: 'MT', quantos: 0 }).parecidos.length, 5);
  assert.equal(compararPrefeitos({ municipio: 'Cuiabá', uf: 'MT', quantos: -3 }).parecidos.length, 1);
});

test('resumo de prefeitos traz Brasil, 5 faixas, leitura do piso de reeleição e fonte', () => {
  const r = resumoPrefeitos();
  assert.equal(r.faixas.length, 5);
  assert.equal(r.brasil.pctReeleitos, 42.3);
  assert.ok(r.leitura.some((l) => /piso/.test(l)));
  assert.match(r.arquivosDoTse, /consulta_cand_2020/);
  assert.match(r.fonte, /PoliticAI/);
});

test('protocolo: ferramentas de prefeito pelo tools/call, erro de uso com isError', () => {
  const ok = responder({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'consultar_prefeito', arguments: { municipio: 'Porto Velho', uf: 'RO' } } });
  assert.equal(ok.result.structuredContent.municipio, 'Porto Velho');
  const erro = responder({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'comparar_prefeitos', arguments: { municipio: 'X', uf: 'ZZ' } } });
  assert.equal(erro.result.isError, true);
  const resumo = responder({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'resumo_prefeitos' } });
  assert.equal(resumo.result.structuredContent.municipios, 5528);
});
