// Browser glue for the Astro demo: lazy-loads ECharts and applies montarOpcaoGrafico.
import type { EChartsType } from 'echarts/core';
import { montarOpcaoGrafico, type AmbienteGrafico, type ConfigGrafico } from './opcoes-grafico.ts';

/** Printable width of an A4 portrait page with 12 mm margins, in CSS pixels (186 mm). */
const LARGURA_IMPRESSAO = 700;

const pendentes = new Set<HTMLElement>();
const instancias = new Map<HTMLElement, EChartsType>();

/** Renders every [data-grafico] element once it gets near the viewport (lazy ECharts load). */
export function iniciarGraficos(): void {
  const elementos = document.querySelectorAll<HTMLElement>('[data-grafico]:not([data-iniciado])');
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        observador.unobserve(entrada.target);
        void renderizar(entrada.target as HTMLElement);
      }
    },
    { rootMargin: '200px' },
  );
  elementos.forEach((elemento) => {
    elemento.dataset.iniciado = '';
    pendentes.add(elemento);
    observador.observe(elemento);
  });
}

/** Replaces a chart's data (period filter); charts not rendered yet pick it up later. */
export function atualizarGrafico(elemento: HTMLElement, config: ConfigGrafico): void {
  elemento.dataset.grafico = JSON.stringify(config);
  instancias.get(elemento)?.setOption(montarOpcaoGrafico(config, ambiente()), { notMerge: true });
}

/** Renders the charts still waiting for the viewport, so a printout has every chart. */
export async function renderizarTodos(): Promise<void> {
  await Promise.all([...pendentes].map(renderizar));
}

function ambiente(): AmbienteGrafico {
  const raiz = getComputedStyle(document.documentElement);
  return {
    corPrimaria: raiz.getPropertyValue('--cor-primaria').trim() || '#111827',
    semMovimento: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

async function renderizar(elemento: HTMLElement): Promise<void> {
  if (!pendentes.delete(elemento)) return;
  const { echarts } = await import('./echarts.ts');
  const config = JSON.parse(elemento.dataset.grafico ?? '') as ConfigGrafico;
  const grafico = echarts.init(elemento, undefined, { renderer: 'svg' });
  instancias.set(elemento, grafico);
  grafico.setOption(montarOpcaoGrafico(config, ambiente()));
  new ResizeObserver(() => grafico.resize()).observe(elemento);
}

// Print layout is one column on A4: fit the charts to the page, then restore the screen size.
window.addEventListener('beforeprint', () => {
  instancias.forEach((grafico) => grafico.resize({ width: LARGURA_IMPRESSAO }));
});
window.addEventListener('afterprint', () => instancias.forEach((grafico) => grafico.resize()));
