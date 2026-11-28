import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  baixarEstado,
  buscar,
  executar,
  lerEstado,
  montarComparacao,
  montarMunicipio,
  montarResumo,
  normalizar,
  validarUf,
} from './consultar.mjs';

const CAMPOS = [
  'municipio', 'eleitorado', 'comparecimentoPct', 'votosValidos', 'cadeiras', 'quociente', 'barreira',
  'menorVotacaoEleito', 'maiorVotacaoNaoEleito', 'candidatos', 'medianaGastoEleito', 'medianaGastoNaoEleito',
  'maiorGastoEleito', 'medianaCustoPorVotoEleito', 'pctReceitaFefcEleitos',
];

const MT = {
  campos: CAMPOS,
  municipios: [
    ['Cuiabá', 430000, 75.0, 300000, 27, 11111, 1112, 2500, 3000, 600, 80000.0, 3000.0, 400000.0, 30.5, 60.0],
    ['Várzea Grande', 200000, 76.0, 150000, 21, 7143, 715, 1800, 1500, 400, 30000.0, 1500.0, 90000.0, 15.0, 50.0],
    ['Rondonópolis', 180000, 74.0, 130000, 21, 6190, 619, 1600, 1700, 350, null, null, null, null, null],
    ['Acorizal', 7438, 86.2, 6295, 9, 699, 70, 253, 312, 29, 5000.0, 2000.0, 12000.0, 9.8, 56.6],
  ],
};
const RO = {
  campos: CAMPOS,
  municipios: [['Cuiabá do Norte', 5000, 80.0, 4000, 9, 444, 45, 100, 90, 30, 1000.0, 500.0, 2000.0, 5.0, 40.0]],
};
const LISTA = [...lerEstado('MT', MT), ...lerEstado('RO', RO)];

test('normalizar tira acento, caixa e espaços', () => {
  assert.equal(normalizar('  São JOSÉ dos Pinhais '), 'sao jose dos pinhais');
  assert.equal(normalizar(null), '');
});

test('lerEstado monta objetos na ordem de campos, com a UF', () => {
  const [cuiaba] = lerEstado('MT', MT);
  assert.equal(cuiaba.uf, 'MT');
  assert.equal(cuiaba.municipio, 'Cuiabá');
  assert.equal(cuiaba.quociente, 11111);
});

test('busca sem acento acha o nome exato primeiro, depois o maior eleitorado', () => {
  const r = buscar(LISTA, 'cuiaba');
  assert.deepEqual(r.map((m) => `${m.municipio}/${m.uf}`), ['Cuiabá/MT', 'Cuiabá do Norte/RO']);
  assert.deepEqual(buscar(LISTA, 'cuiaba', 'ro').map((m) => m.municipio), ['Cuiabá do Norte']);
});

test('busca recusa texto curto e UF inválida', () => {
  assert.throws(() => buscar(LISTA, 'c'), /ao menos 2 letras/);
  assert.throws(() => buscar(LISTA, 'cuiaba', 'DF'), /UF inválida.*DF não elege/);
});

test('municipio devolve as contas para 2028, com fonte e relatório', () => {
  const r = montarMunicipio(LISTA, 'VARZEA grande', 'mt');
  assert.equal(r.municipio, 'Várzea Grande');
  assert.equal(r.faixa, 'De 50 mil a 200 mil');
  assert.equal(r.candidatosPorVaga, 19);
  assert.equal(r.quocienteEleitoral, 7143);
  assert.equal(r.votacaoMinimaIndividual, 715);
  assert.equal(r.votacaoDoUltimoEleito, 1800);
  assert.equal(r.maisVotadoSemVagaPassouDoUltimoEleito, false);
  assert.equal(r.ultimoEleitoEmPctDoQuociente, 25.2);
  assert.equal(r.prefeitoPodeTerSegundoTurno, false);
  assert.equal(r.gastos2024.medianaGastoEleitoReais, 30000);
  assert.match(r.fonte, /TSE.*PoliticAI.*CC BY 4\.0/);
  assert.equal(r.relatorioCompleto, 'https://politicai.ia.br/relatorio-vereador-2028/');
});

test('municipio sem prestação de contas traz gastos2024 nulo e segundo turno acima de 200 mil', () => {
  assert.equal(montarMunicipio(LISTA, 'Rondonópolis', 'MT').gastos2024, null);
  assert.equal(montarMunicipio(LISTA, 'Cuiabá', 'MT').prefeitoPodeTerSegundoTurno, true);
});

test('municipio inexistente sugere nomes parecidos', () => {
  assert.throws(() => montarMunicipio(LISTA, 'Cuiaba Velha', 'MT'), /não encontrado em MT/);
  assert.throws(() => montarMunicipio(LISTA, 'Varzea', 'MT'), /Quis dizer: Várzea Grande\?/);
  assert.throws(() => validarUf(''), /UF inválida/);
});

test('comparar traz só o mesmo estado, sem o próprio, do eleitorado mais próximo', () => {
  const r = montarComparacao(LISTA, 'Várzea Grande', 'MT', 2);
  assert.deepEqual(r.parecidos.map((p) => p.municipio), ['Rondonópolis', 'Acorizal']);
  assert.equal(r.parecidos[0].medianaGastoEleitoReais, null);
  assert.equal(montarComparacao(LISTA, 'Acorizal', 'MT', 99).parecidos.length, 3);
  assert.match(r.fonte, /TSE/);
});

test('resumo junta totais e gastos com a fonte', () => {
  const r = montarResumo({ municipios: 5545, faixas: [] }, { brasil: { medianaGastoEleito: 3000 }, faixas: [1, 2] });
  assert.equal(r.municipios, 5545);
  assert.equal(r.gastos2024.brasil.medianaGastoEleito, 3000);
  assert.match(r.gastos2024.leitura, /associação, não causa/);
  assert.match(r.fonte, /CC BY 4\.0/);
});

test('comando desconhecido ou sem argumentos dá erro com o uso', async () => {
  await assert.rejects(executar(['nada']), /Comando desconhecido/);
  await assert.rejects(executar(['municipio', 'Cuiabá']), /Informe o município e a UF/);
  await assert.rejects(executar(['municipio', 'Brasília', 'DF']), /UF inválida/);
});

test('CLI sai com código 1 e mensagem clara no erro', () => {
  const script = fileURLToPath(new URL('./consultar.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, 'municipio', 'Brasília', 'DF'], { encoding: 'utf-8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^Erro: UF inválida/);
  assert.equal(r.stdout, '');
});

const semRede = !process.env.TESTE_REDE && 'defina TESTE_REDE=1 para testar com os dados publicados';

test('rede: baixa MT e consulta Cuiabá', { skip: semRede }, async () => {
  const lista = await baixarEstado('MT');
  assert.ok(lista.length > 100);
  const r = montarMunicipio(lista, 'cuiaba', 'MT');
  assert.equal(r.municipio, 'Cuiabá');
  assert.ok(r.votacaoMinimaIndividual < r.quocienteEleitoral);
  assert.ok(r.gastos2024.medianaGastoEleitoReais > 0);
});

test('rede: resumo nacional e busca em todos os estados', { skip: semRede }, async () => {
  const resumo = await executar(['resumo']);
  assert.equal(resumo.municipios, 5545);
  assert.equal(resumo.gastos2024.faixas.length, 5);
  const busca = await executar(['buscar', 'porto velho']);
  assert.equal(busca.resultados[0].uf, 'RO');
});
