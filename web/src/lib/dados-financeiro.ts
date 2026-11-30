import { z } from 'astro/zod';

// Data contract for web/src/data/<cliente>/financeiro.json, written by pipeline/exportar.py
// (DAD-02.4). Amounts in BRL with 2 decimals; dates as ISO strings. Framework-agnostic so it
// moves to Nuxt with the dashboard (ADR 004).

const mes = z.string().regex(/^\d{4}-\d{2}$/, 'use AAAA-MM');
const dia = z.iso.date();
const valor = z.number().finite();
const texto = z.string().min(1);

const totais = { receita: valor, despesa: valor, resultado: valor };
const mesComTotais = z.object({ mes, ...totais }).strict();

const vencidos = z
  .object({
    quantidade: z.number().int().nonnegative(),
    total: valor,
    /** Up to 10 titles, largest amount first. */
    top: z
      .array(
        z
          .object({
            id: z.union([texto, z.number()]),
            contraparte: texto.nullable(),
            categoria: texto.nullable(),
            vencimento: dia,
            dias_atraso: z.number().int().nonnegative(),
            valor,
          })
          .strict(),
      )
      .max(10),
  })
  .strict();

const categoria = z.object({ categoria: texto, valor }).strict();

export const financeiroSchema = z
  .object({
    meta: z
      .object({
        /** Last closed day the numbers refer to. */
        dt_referencia: dia,
        /** When the export ran, UTC (RF-07). */
        dt_atualizacao: z.iso.datetime({ offset: true }),
        regime: z.enum(['caixa', 'competencia']),
        moeda: z.literal('BRL'),
      })
      .strict(),
    /** Monthly series up to the reference month, oldest first. */
    resultado_mensal: z.array(mesComTotais).min(1),
    /** Reference month vs previous month and same month last year (zero-filled when missing). */
    comparativo: z
      .object({
        atual: mesComTotais,
        mes_anterior: mesComTotais,
        mesmo_mes_ano_anterior: mesComTotais,
      })
      .strict(),
    /** 90 realised days up to dt_referencia, then 30 forecast days (previsao); zero-filled. */
    fluxo_caixa_diario: z.array(
      z
        .object({
          data: dia,
          previsao: z.boolean(),
          entrada_realizada: valor,
          saida_realizada: valor,
          entrada_prevista: valor,
          saida_prevista: valor,
        })
        .strict(),
    ),
    vencidos: z.object({ receber: vencidos, pagar: vencidos }).strict(),
    /** Top 5 categories per month and type, largest first. */
    top_categorias: z.array(
      z
        .object({ mes, receita: z.array(categoria).max(5), despesa: z.array(categoria).max(5) })
        .strict(),
    ),
  })
  .strict();

export type DadosFinanceiro = z.infer<typeof financeiroSchema>;

/** Validates raw JSON; throws a readable pt-BR error naming the source file. */
export function validarFinanceiro(dados: unknown, origem: string): DadosFinanceiro {
  const resultado = financeiroSchema.safeParse(dados);
  if (!resultado.success) {
    throw new Error(`${origem} inválido:\n${z.prettifyError(resultado.error)}`);
  }
  return resultado.data;
}
