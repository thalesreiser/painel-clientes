import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validarFinanceiro } from '../src/lib/dados-financeiro.ts';
import {
  comparativoDoMes,
  deslocarMes,
  mesesDisponiveis,
  montarKpis,
  rotuloDia,
  rotuloMes,
  saldoPrevisto,
  seriesFluxoCaixa,
} from '../src/lib/painel-financeiro.ts';

const fixture = new URL('../src/data/__exemplo__/financeiro.json', import.meta.url);
const dados = validarFinanceiro(JSON.parse(readFileSync(fixture, 'utf-8')), 'fixture');

test('fixture matches the contract', () => {
  assert.equal(dados.meta.moeda, 'BRL');
});

test('rejects a file outside the contract with the file name', () => {
  const invalido = () => validarFinanceiro({ meta: {} }, 'x/financeiro.json');
  assert.throws(invalido, /x\/financeiro\.json/);
});

test('formats months and days in pt-BR', () => {
  assert.equal(rotuloMes('2026-10'), 'out/26');
  assert.equal(rotuloDia('2026-10-31'), '31/10/2026');
  assert.equal(rotuloDia('2026-10-31', false), '31/10');
});

test('renders only active KPIs, in kpis_ativos order', () => {
  const kpis = montarKpis(dados, ['despesa', 'top_categorias', 'receita']);
  const chaves = kpis.map((k) => k.chave);
  assert.deepEqual(chaves, ['despesa', 'receita']);
  assert.equal(kpis[1]?.valor, 214900.5);
  assert.equal(kpis[1]?.anterior, 196400);
});

test('forecast balance sums forecast inflows minus outflows', () => {
  assert.equal(saldoPrevisto(dados), 8000 - 6500 + 5400 - 10200);
});

test('cash flow splits realised and forecast days', () => {
  const fluxo = seriesFluxoCaixa(dados);
  assert.deepEqual(fluxo.realizado, [6200, -2600, null, null]);
  assert.deepEqual(fluxo.previsto, [null, null, 1500, -4800]);
});

test('shifts months across years', () => {
  assert.equal(deslocarMes('2026-01', -1), '2025-12');
  assert.equal(deslocarMes('2026-10', -12), '2025-10');
});

test('period filter offers the exported months, oldest first', () => {
  assert.deepEqual(mesesDisponiveis(dados), ['2026-07', '2026-08', '2026-09', '2026-10']);
});

test('comparison for an earlier month comes from the monthly totals, zero-filled', () => {
  const comparativo = comparativoDoMes(dados, '2026-08');
  assert.equal(comparativo.atual.receita, 201800);
  assert.equal(comparativo.mes_anterior.receita, 190300);
  assert.deepEqual(comparativo.mesmo_mes_ano_anterior, {
    mes: '2025-08',
    receita: 0,
    despesa: 0,
    resultado: 0,
  });
  assert.equal(comparativoDoMes(dados, '2026-10'), dados.comparativo);
});

test('KPIs follow the chosen month', () => {
  const [receita] = montarKpis(dados, ['receita'], '2026-09');
  assert.equal(receita?.valor, 196400);
  assert.equal(receita?.anterior, 201800);
});
