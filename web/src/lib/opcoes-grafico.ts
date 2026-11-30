// Framework-agnostic ECharts option builder (no Astro/DOM imports), reusable from vue-echarts.
import type { EChartsCoreOption } from 'echarts/core';
import { formatarValor, type FormatoValor } from './formato.ts';

export interface SerieGrafico {
  nome: string;
  /** null leaves a gap (e.g. forecast days in the realised series). */
  valores: (number | null)[];
}

export interface ConfigGrafico {
  tipo: 'linha' | 'barras';
  categorias: string[];
  series: SerieGrafico[];
  formato: FormatoValor;
}

export interface AmbienteGrafico {
  /** Client's primary color (marca.cor_primaria). */
  corPrimaria: string;
  /** True when the user prefers reduced motion. */
  semMovimento: boolean;
}

// Neutral grays after the client's primary color, for series without an Aurora color.
export const CINZAS = ['#6b7280', '#9ca3af', '#374151'];

/** Aurora series colors by series name (not position), all at least 3:1 on the page. */
export const CORES_SERIE: Record<string, string> = {
  Receita: '#0e8f6e', // mint-600
  Despesa: '#ea580c', // ember-600
  Resultado: '#6d4aff', // iris-500
  Realizado: '#6d4aff', // iris-500
  Previsto: '#1f6fd1', // azure-600
};

const TEXTO_SECUNDARIO = '#62628a'; // dusk-500
const LINHA = 'rgba(98,98,138,.18)';

/** Iris fill from 18% to transparent, under the realised cash line only. */
const AREA_REALIZADO = {
  color: {
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: 'rgba(109,74,255,.18)' },
      { offset: 1, color: 'rgba(109,74,255,0)' },
    ],
  },
};

function estiloSerie(serie: SerieGrafico, tipo: ConfigGrafico['tipo']): Record<string, unknown> {
  const cor = CORES_SERIE[serie.nome];
  const corItem = cor ? { color: cor } : {};
  if (tipo === 'barras') {
    return { itemStyle: { ...corItem, borderRadius: [6, 6, 0, 0] }, barMaxWidth: 18 };
  }
  return {
    ...(cor && { itemStyle: corItem }),
    smooth: true,
    symbol: 'none',
    lineStyle: { ...corItem, width: 2.5, ...(serie.nome === 'Previsto' && { type: 'dashed' }) },
    ...(serie.nome === 'Realizado' && { areaStyle: AREA_REALIZADO }),
  };
}

export function montarOpcaoGrafico(
  config: ConfigGrafico,
  ambiente: AmbienteGrafico,
): EChartsCoreOption {
  const formatar = (valor: unknown) => formatarValor(Number(valor), config.formato);
  return {
    animation: !ambiente.semMovimento,
    color: [ambiente.corPrimaria, ...CINZAS],
    // Chart text does not reliably inherit the page font, so it is named explicitly.
    textStyle: { fontFamily: 'Outfit Variable, sans-serif' },
    grid: { left: 8, right: 8, top: 32, bottom: 8, containLabel: true },
    legend: {
      show: config.series.length > 1,
      top: 0,
      icon: 'roundRect',
      itemWidth: 10,
      textStyle: { color: TEXTO_SECUNDARIO },
    },
    tooltip: {
      trigger: 'axis',
      valueFormatter: formatar,
      backgroundColor: '#fff',
      borderColor: LINHA,
      textStyle: { color: '#1c1b3a' },
      extraCssText: 'border-radius:12px;box-shadow:0 8px 24px rgb(76 64 180 / .1)',
    },
    xAxis: {
      type: 'category',
      data: config.categorias,
      axisLabel: { color: TEXTO_SECUNDARIO },
      axisLine: { lineStyle: { color: LINHA } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { formatter: formatar, color: TEXTO_SECUNDARIO },
      axisLine: { show: false },
      splitLine: { lineStyle: { color: LINHA } },
    },
    series: config.series.map((serie) => ({
      name: serie.nome,
      type: config.tipo === 'linha' ? 'line' : 'bar',
      data: serie.valores,
      ...estiloSerie(serie, config.tipo),
    })),
  };
}

/** Keeps categories [inicio, fim) and the matching values (period filter, RF-05). */
export function recortarConfig(config: ConfigGrafico, inicio: number, fim: number): ConfigGrafico {
  return {
    ...config,
    categorias: config.categorias.slice(inicio, fim),
    series: config.series.map((serie) => ({ ...serie, valores: serie.valores.slice(inicio, fim) })),
  };
}

/**
 * Index of the reference day in a cash-flow config: the last realised value, or the day before the
 * first forecast value when the realised series is off. -1 when neither series has data.
 */
export function indiceReferencia(config: ConfigGrafico): number {
  const valores = (nome: string) => config.series.find((serie) => serie.nome === nome)?.valores;
  const realizado = valores('Realizado') ?? [];
  for (let i = realizado.length - 1; i >= 0; i--) {
    if (realizado[i] !== null) return i;
  }
  const primeiro = (valores('Previsto') ?? []).findIndex((valor) => valor !== null);
  return primeiro === -1 ? -1 : primeiro - 1;
}

/** Keeps the last `dias` days up to the reference date plus every forecast day; 0 keeps it all. */
export function recortarFluxo(config: ConfigGrafico, dias: number): ConfigGrafico {
  const inicio = dias ? Math.max(0, indiceReferencia(config) + 1 - dias) : 0;
  return recortarConfig(config, inicio, config.categorias.length);
}
