import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CINZAS,
  montarOpcaoGrafico,
  recortarConfig,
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
    { name: 'Receita', type: 'bar', data: [1000, 1200] },
    { name: 'Despesa', type: 'bar', data: [800, 900] },
  ]);
  assert.deepEqual(opcao.legend, { show: true, top: 0 });
});

test('line type, reduced motion and single series hide legend', () => {
  const opcao = montarOpcaoGrafico(
    { ...config, tipo: 'linha', series: [{ nome: 'Receita', valores: [1, 2] }] },
    { corPrimaria: '#000', semMovimento: true },
  );
  assert.equal(opcao.animation, false);
  assert.equal((opcao.series as { type: string }[])[0]?.type, 'line');
  assert.deepEqual(opcao.legend, { show: false, top: 0 });
});

test('formats axis labels and tooltip values in BRL', () => {
  const opcao = montarOpcaoGrafico(config, { corPrimaria: '#000', semMovimento: false });
  const eixo = opcao.yAxis as { axisLabel: { formatter: (v: number) => string } };
  const dica = opcao.tooltip as { valueFormatter: (v: number) => string };
  assert.equal(eixo.axisLabel.formatter(1500), 'R$ 1.500,00');
  assert.deepEqual(recortarConfig(config, 1, 2).categorias, ['fev']);
  assert.deepEqual(recortarConfig(config, 1, 2).series[1], { nome: 'Despesa', valores: [900] });
  assert.equal(dica.valueFormatter(2), 'R$ 2,00');
});
