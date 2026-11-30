-- Grain: one row per entry of raw_financeiro. Renames, casts and standardizes only.
-- Optional source columns that the client did not map come out as null.
{%- set relacao = source('financeiro', 'raw_financeiro') %}
{%- if execute %}
    {%- set colunas = adapter.get_columns_in_relation(relacao) | map(attribute='name')
        | map('lower') | list %}
{%- else %}
    {%- set colunas = [] %}
{%- endif %}
{%- macro opcional(coluna, tipo) -%}
    {%- if coluna in colunas -%} cast({{ coluna }} as {{ tipo }})
    {%- else -%} cast(null as {{ tipo }}) {%- endif -%}
{%- endmacro %}

with origem as (

    select
        nullif(trim({{ opcional('id_lancamento', 'varchar') }}), '')   as id_origem,
        {{ opcional('dt_competencia', 'date') }}                       as dt_competencia,
        cast(dt_vencimento as date)                                    as dt_vencimento,
        {{ opcional('dt_pagamento', 'date') }}                         as dt_pagamento,
        cast(abs(vl_lancamento) as decimal(18, 2))                     as vl_lancamento,
        upper(trim(tp_lancamento))                                     as tp_lancamento,
        trim(nm_categoria)                                             as nm_categoria,
        coalesce(nullif(trim({{ opcional('nm_conta', 'varchar') }}), ''), 'Não informada')
                                                                       as nm_conta,
        nullif(trim({{ opcional('nm_contraparte', 'varchar') }}), '')  as nm_contraparte
    from {{ relacao }}

)

select
    -- Without a source id: hash of the row plus a counter for exact duplicates.
    coalesce(
        id_origem,
        md5(concat_ws('|', dt_competencia, dt_vencimento, dt_pagamento, vl_lancamento,
            tp_lancamento, nm_categoria, nm_conta, nm_contraparte))
        || '-' || cast(row_number() over (
            partition by dt_competencia, dt_vencimento, dt_pagamento, vl_lancamento,
                tp_lancamento, nm_categoria, nm_conta, nm_contraparte
        ) as varchar)
    )                                                                  as id_lancamento,
    dt_competencia,
    dt_vencimento,
    dt_pagamento,
    vl_lancamento,
    tp_lancamento,
    nm_categoria,
    nm_conta,
    nm_contraparte
from origem
