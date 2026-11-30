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

// Neutral grays after the client's primary color; the final palette is decided in WEB-01.3.
export const CINZAS = ['#6b7280', '#9ca3af', '#374151'];

export function montarOpcaoGrafico(
  config: ConfigGrafico,
  ambiente: AmbienteGrafico,
): EChartsCoreOption {
  const formatar = (valor: unknown) => formatarValor(Number(valor), config.formato);
  return {
    animation: !ambiente.semMovimento,
    color: [ambiente.corPrimaria, ...CINZAS],
    textStyle: { fontFamily: 'inherit' },
    grid: { left: 8, right: 8, top: 32, bottom: 8, containLabel: true },
    legend: { show: config.series.length > 1, top: 0 },
    tooltip: { trigger: 'axis', valueFormatter: formatar },
    xAxis: { type: 'category', data: config.categorias },
    yAxis: { type: 'value', axisLabel: { formatter: formatar } },
    series: config.series.map((serie) => ({
      name: serie.nome,
      type: config.tipo === 'linha' ? 'line' : 'bar',
      data: serie.valores,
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
