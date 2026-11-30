import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calcularVariacao,
  formatarValor,
  formatarVariacao,
  indicadorVariacao,
} from '../src/lib/formato.ts';

test('formats BRL currency', () => {
  assert.equal(formatarValor(1234.5, 'moeda'), 'R$ 1.234,50');
});

test('formats fractions as percent', () => {
  assert.equal(formatarValor(0.125, 'percentual'), '12,5%');
});

test('formats plain numbers with pt-BR separators', () => {
  assert.equal(formatarValor(1234567.891), '1.234.567,89');
});

test('computes relative change', () => {
  assert.equal(calcularVariacao(110, 100), 0.1);
  assert.equal(calcularVariacao(50, -100), 1.5);
  assert.equal(calcularVariacao(10, 0), null);
});

test('formats signed change', () => {
  assert.equal(formatarVariacao(0.125), '+12,5%');
  assert.equal(formatarVariacao(0), '0%');
  assert.match(formatarVariacao(-0.02), /^[-−]2%$/);
});

test('builds change indicator', () => {
  assert.deepEqual(indicadorVariacao(110, 100), {
    tendencia: 'alta',
    avaliacao: 'boa',
    texto: '+10%',
    descricao: 'Aumento de 10% em relação ao período anterior',
  });
  assert.equal(indicadorVariacao(90, 100, 'menor')?.avaliacao, 'boa');
  assert.match(indicadorVariacao(90, 100)?.descricao ?? '', /^Queda de 10% /);
  assert.equal(indicadorVariacao(100, 100)?.tendencia, 'estavel');
  assert.equal(indicadorVariacao(1, 0), null);
});
