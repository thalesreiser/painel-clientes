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
  /** Small note under the value, e.g. the reference date of a snapshot card. */
  nota?: string;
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

/** Months offered by the period filter (RF-05), oldest first. */
export function mesesDisponiveis(dados: DadosFinanceiro): string[] {
  return dados.resultado_mensal.map((m) => m.mes);
}

/** "2026-01", -1 -> "2025-12". */
export function deslocarMes(mes: string, meses: number): string {
  const [ano = 0, numero = 1] = mes.split('-').map(Number);
  const total = ano * 12 + numero - 1 + meses;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Reference date of the snapshot sections that ignore the month filter: "posição em 31/10". */
export function notaPosicao(dados: DadosFinanceiro): string {
  return `posição em ${rotuloDia(dados.meta.dt_referencia, false)}`;
}

/** True when the month's totals are in the export (otherwise they are zero-filled). */
export function mesExportado(dados: DadosFinanceiro, mes: string): boolean {
  return [...dados.resultado_mensal, ...Object.values(dados.comparativo)].some(
    (t) => t.mes === mes,
  );
}

/**
 * Comparison block for any exported month. The reference month keeps the exported block; other
 * months are looked up in the exported totals and zero-filled when missing, like the export.
 */
export function comparativoDoMes(
  dados: DadosFinanceiro,
  mes: string,
): DadosFinanceiro['comparativo'] {
  if (mes === dados.comparativo.atual.mes) return dados.comparativo;
  const conhecidos = [...dados.resultado_mensal, ...Object.values(dados.comparativo)];
  const totais = (m: string) =>
    conhecidos.find((t) => t.mes === m) ?? { mes: m, receita: 0, despesa: 0, resultado: 0 };
  return {
    atual: totais(mes),
    mes_anterior: totais(deslocarMes(mes, -1)),
    mesmo_mes_ano_anterior: totais(deslocarMes(mes, -12)),
  };
}

/**
 * KPI row, in kpis_ativos order; KPIs without a card (charts, tables) are skipped. Revenue,
 * expense and result follow the chosen month; forecast and overdue cards are reference snapshots.
 */
export function montarKpis(
  dados: DadosFinanceiro,
  kpisAtivos: readonly string[],
  mes = dados.comparativo.atual.mes,
): KpiPainel[] {
  const { atual, mes_anterior: anterior } = comparativoDoMes(dados, mes);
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
  for (const chave of [
    'fluxo_caixa_previsto',
    'contas_pagar_vencidas',
    'contas_receber_vencidas',
  ]) {
    const card = cards[chave];
    if (card) card.nota = notaPosicao(dados);
  }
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
