// Browser glue for the Astro demo: lazy-loads ECharts and applies montarOpcaoGrafico.
import { montarOpcaoGrafico, type ConfigGrafico } from './opcoes-grafico.ts';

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
    observador.observe(elemento);
  });
}

async function renderizar(elemento: HTMLElement): Promise<void> {
  const { echarts } = await import('./echarts.ts');
  const config = JSON.parse(elemento.dataset.grafico ?? '') as ConfigGrafico;
  const raiz = getComputedStyle(document.documentElement);
  const grafico = echarts.init(elemento, undefined, { renderer: 'svg' });
  grafico.setOption(
    montarOpcaoGrafico(config, {
      corPrimaria: raiz.getPropertyValue('--cor-primaria').trim() || '#111827',
      semMovimento: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }),
  );
  new ResizeObserver(() => grafico.resize()).observe(elemento);
}
