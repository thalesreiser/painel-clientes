import { CLIENTE } from 'astro:env/server';
import { validarFinanceiro, type DadosFinanceiro } from './dados-financeiro.ts';

// Exported by pipeline/exportar.py (DAD-02.4); the fictional fixture keeps the build working
// while a client has no export yet.
const arquivos = import.meta.glob<unknown>('../data/*/financeiro.json', {
  eager: true,
  import: 'default',
});

export interface FinanceiroCarregado {
  dados: DadosFinanceiro;
  /** True when the page shows the fictional fixture instead of the client's export. */
  exemplo: boolean;
}

export function carregarFinanceiro(): FinanceiroCarregado {
  const proprio = arquivos[`../data/${CLIENTE}/financeiro.json`];
  const exemplo = proprio === undefined;
  const origem = `web/src/data/${exemplo ? '__exemplo__' : CLIENTE}/financeiro.json`;
  const dados = exemplo ? arquivos['../data/__exemplo__/financeiro.json'] : proprio;
  return { dados: validarFinanceiro(dados, origem), exemplo };
}
