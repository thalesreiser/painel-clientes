// Browser glue for the Astro demo: lazy-loads ECharts and applies montarOpcaoGrafico.
import type { EChartsType } from 'echarts/core';
import {
  graficoEstreito,
  montarOpcaoGrafico,
  type AmbienteGrafico,
  type ConfigGrafico,
} from './opcoes-grafico.ts';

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
  aplicarOpcao(elemento);
}

function aplicarOpcao(elemento: HTMLElement, largura = elemento.clientWidth): void {
  const config = JSON.parse(elemento.dataset.grafico ?? '') as ConfigGrafico;
  const opcao = montarOpcaoGrafico(config, ambiente(largura));
  instancias.get(elemento)?.setOption(opcao, { notMerge: true });
}

/** Renders the charts still waiting for the viewport, so a printout has every chart. */
export async function renderizarTodos(): Promise<void> {
  await Promise.all([...pendentes].map(renderizar));
}

function ambiente(largura: number): AmbienteGrafico {
  const raiz = getComputedStyle(document.documentElement);
  return {
    corPrimaria: raiz.getPropertyValue('--cor-primaria').trim() || '#111827',
    semMovimento: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    largura,
  };
}

async function renderizar(elemento: HTMLElement): Promise<void> {
  if (!pendentes.delete(elemento)) return;
  const { echarts } = await import('./echarts.ts');
  const grafico = echarts.init(elemento, undefined, { renderer: 'svg' });
  instancias.set(elemento, grafico);
  aplicarOpcao(elemento);
  let estreito = graficoEstreito(ambiente(elemento.clientWidth));
  let quadro = 0;
  // One resize per frame (screen rotation fires many); the layout is rebuilt only when the chart
  // crosses the narrow breakpoint.
  new ResizeObserver(() => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      const agora = graficoEstreito(ambiente(elemento.clientWidth));
      if (agora !== estreito) aplicarOpcao(elemento);
      estreito = agora;
      grafico.resize();
    });
  }).observe(elemento);
}

// Touch tooltips stay open after a tap; hide them when the page scrolls.
window.addEventListener(
  'scroll',
  () => instancias.forEach((grafico) => grafico.dispatchAction({ type: 'hideTip' })),
  { passive: true },
);

// Print layout is one column on A4: lay the charts out for the page width (not the phone's), then
// restore the screen layout.
window.addEventListener('beforeprint', () => {
  instancias.forEach((grafico, elemento) => {
    aplicarOpcao(elemento, LARGURA_IMPRESSAO);
    grafico.resize({ width: LARGURA_IMPRESSAO });
  });
});
window.addEventListener('afterprint', () => {
  instancias.forEach((grafico, elemento) => {
    aplicarOpcao(elemento);
    grafico.resize();
  });
});
