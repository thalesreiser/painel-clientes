// Pure view-model for the financeiro dashboard (no Astro/DOM imports), reusable from Nuxt.
import type { DadosFinanceiro } from './dados-financeiro.ts';
import type { FormatoValor } from './formato.ts';

export interface KpiPainel {
  chave: string;
  rotulo: string;
  valor: number;
  formato: FormatoValor;
  anterior?: number;
  melhorQuando: 'maior' | 'menor';
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "2026-10" -> "out/26". */
export function rotuloMes(mes: string): string {
  const [ano = '', numero = '1'] = mes.split('-');
  return `${MESES[Number(numero) - 1] ?? numero}/${ano.slice(2)}`;
}

/** "2026-10-31" -> "31/10/2026" (dates are plain days, no time zone shift). */
export function rotuloDia(dia: string, comAno = true): string {
  const [ano, mes, d] = dia.split('-');
  return comAno ? `${d}/${mes}/${ano}` : `${d}/${mes}`;
}

/** Refresh timestamp shown to the user in the client's time zone (RN-03, RF-07). */
export function rotuloAtualizacao(dataHora: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: fuso,
  }).format(new Date(dataHora));
}

/** Net forecast cash for the forecast window (inflows minus outflows). */
export function saldoPrevisto(dados: DadosFinanceiro): number {
  const dias = dados.fluxo_caixa_diario.filter((dia) => dia.previsao);
  return dias.reduce((soma, dia) => soma + dia.entrada_prevista - dia.saida_prevista, 0);
}

/** KPI row, in kpis_ativos order; KPIs without a card (charts, tables) are skipped. */
export function montarKpis(dados: DadosFinanceiro, kpisAtivos: readonly string[]): KpiPainel[] {
  const { atual, mes_anterior: anterior } = dados.comparativo;
  const { pagar, receber } = dados.vencidos;
  const nDias = dados.fluxo_caixa_diario.filter((dia) => dia.previsao).length;
  const moeda = (
    chave: string,
    rotulo: string,
    valor: number,
    melhorQuando: 'maior' | 'menor',
    valorAnterior?: number,
  ): KpiPainel => ({
    chave,
    rotulo,
    valor,
    formato: 'moeda',
    melhorQuando,
    anterior: valorAnterior,
  });
  const cards: Record<string, KpiPainel> = {
    receita: moeda('receita', 'Receita do mês', atual.receita, 'maior', anterior.receita),
    despesa: moeda('despesa', 'Despesa do mês', atual.despesa, 'menor', anterior.despesa),
    resultado: moeda('resultado', 'Resultado do mês', atual.resultado, 'maior', anterior.resultado),
    fluxo_caixa_previsto: moeda(
      'fluxo_caixa_previsto',
      `Saldo previsto (${nDias} dias)`,
      saldoPrevisto(dados),
      'maior',
    ),
    contas_pagar_vencidas: moeda(
      'contas_pagar_vencidas',
      `Contas a pagar vencidas (${pagar.quantidade})`,
      pagar.total,
      'menor',
    ),
    contas_receber_vencidas: moeda(
      'contas_receber_vencidas',
      `Contas a receber vencidas (${receber.quantidade})`,
      receber.total,
      'menor',
    ),
  };
  return kpisAtivos.flatMap((chave) => cards[chave] ?? []);
}

/** Daily net cash (inflows minus outflows): realised up to dt_referencia, then forecast. */
export function seriesFluxoCaixa(dados: DadosFinanceiro) {
  const dias = dados.fluxo_caixa_diario;
  return {
    categorias: dias.map((dia) => rotuloDia(dia.data, false)),
    realizado: dias.map((dia) =>
      dia.previsao ? null : Math.round((dia.entrada_realizada - dia.saida_realizada) * 100) / 100,
    ),
    previsto: dias.map((dia) =>
      dia.previsao ? Math.round((dia.entrada_prevista - dia.saida_prevista) * 100) / 100 : null,
    ),
  };
}
