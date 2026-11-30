import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CINZAS,
  CORES_SERIE,
  indiceReferencia,
  montarOpcaoGrafico,
  recortarConfig,
  recortarFluxo,
  type ConfigGrafico,
} from '../src/lib/opcoes-grafico.ts';

const config: ConfigGrafico = {
  tipo: 'barras',
  categorias: ['jan', 'fev'],
  series: [
    { nome: 'Receita', valores: [1000, 1200] },
    { nome: 'Despesa', valores: [800, 900] },
  ],
  formato: 'moeda',
};

test('builds bar series with primary color first', () => {
  const opcao = montarOpcaoGrafico(config, { corPrimaria: '#123456', semMovimento: false });
  assert.deepEqual(opcao.color, ['#123456', ...CINZAS]);
  assert.equal(opcao.animation, true);
  assert.deepEqual(opcao.series, [
    {
      name: 'Receita',
      type: 'bar',
      data: [1000, 1200],
      itemStyle: { color: CORES_SERIE.Receita, borderRadius: [6, 6, 0, 0] },
      barMaxWidth: 18,
    },
    {
      name: 'Despesa',
      type: 'bar',
      data: [800, 900],
      itemStyle: { color: CORES_SERIE.Despesa, borderRadius: [6, 6, 0, 0] },
      barMaxWidth: 18,
    },
  ]);
  assert.equal((opcao.legend as { show: boolean }).show, true);
});

test('colors series by name: dashed forecast, area only under realised', () => {
  const opcao = montarOpcaoGrafico(
    {
      ...config,
      tipo: 'linha',
      series: [
        { nome: 'Realizado', valores: [1, null] },
        { nome: 'Previsto', valores: [null, 2] },
        { nome: 'Outra', valores: [3, 4] },
      ],
    },
    { corPrimaria: '#000', semMovimento: false },
  );
  const [realizado, previsto, outra] = opcao.series as Record<string, unknown>[];
  assert.deepEqual(realizado?.lineStyle, { color: CORES_SERIE.Realizado, width: 2.5 });
  assert.ok(realizado?.areaStyle);
  assert.deepEqual(previsto?.lineStyle, {
    color: CORES_SERIE.Previsto,
    width: 2.5,
    type: 'dashed',
  });
  assert.equal(previsto?.areaStyle, undefined);
  assert.deepEqual(outra?.lineStyle, { width: 2.5 });
  assert.equal(outra?.itemStyle, undefined);
});

test('line type, reduced motion and single series hide legend', () => {
  const opcao = montarOpcaoGrafico(
    { ...config, tipo: 'linha', series: [{ nome: 'Receita', valores: [1, 2] }] },
    { corPrimaria: '#000', semMovimento: true },
  );
  assert.equal(opcao.animation, false);
  assert.equal((opcao.series as { type: string }[])[0]?.type, 'line');
  assert.equal((opcao.legend as { show: boolean }).show, false);
});

test('formats axis labels in BRL and slices configs', () => {
  const opcao = montarOpcaoGrafico(config, { corPrimaria: '#000', semMovimento: false });
  const eixo = opcao.yAxis as { axisLabel: { formatter: (v: number) => string } };
  assert.equal(eixo.axisLabel.formatter(1500), 'R$ 1.500,00');
  assert.deepEqual(recortarConfig(config, 1, 2).categorias, ['fev']);
  assert.deepEqual(recortarConfig(config, 1, 2).series[1], { nome: 'Despesa', valores: [900] });
});

const fluxo: ConfigGrafico = {
  tipo: 'linha',
  categorias: ['01', '02', '03', '04', '05'],
  series: [
    { nome: 'Realizado', valores: [1, 2, 3, null, null] },
    { nome: 'Previsto', valores: [null, null, null, 4, 5] },
  ],
  formato: 'moeda',
};

test('finds the reference day from realised or, without it, forecast data', () => {
  assert.equal(indiceReferencia(fluxo), 2);
  assert.equal(indiceReferencia({ ...fluxo, series: fluxo.series.slice(1) }), 2);
  assert.equal(indiceReferencia({ ...fluxo, series: [] }), -1);
});

test('cash-flow window keeps the last N realised days and every forecast day', () => {
  assert.deepEqual(recortarFluxo(fluxo, 2).categorias, ['02', '03', '04', '05']);
  assert.deepEqual(recortarFluxo(fluxo, 2).series[0]?.valores, [2, 3, null, null]);
  assert.deepEqual(recortarFluxo(fluxo, 10).categorias, fluxo.categorias);
  assert.deepEqual(recortarFluxo(fluxo, 0), fluxo);
});

test('formats tooltip values in BRL', () => {
  const opcao = montarOpcaoGrafico(config, { corPrimaria: '#000', semMovimento: false });
  const dica = opcao.tooltip as { valueFormatter: (v: number) => string };
  assert.equal(dica.valueFormatter(2), 'R$ 2,00');
});
