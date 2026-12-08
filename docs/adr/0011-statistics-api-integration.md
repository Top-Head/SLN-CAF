# ADR 0011 — Estatísticas: integração com a API

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

A página `/estatisticas` do painel administrativo usava dados estáticos (`_lib/mock-data.ts`) e filtros locais sem efeito sobre os indicadores. O backend passou a expor o agregado de estatísticas em `/api/avaliacoes/statistics/` (e sub-rotas por secção), com filtros por `school_year`, `trimester`, `turma` e `subject`.

Endpoints relevantes (todos `GET`, autenticados):

| Endpoint | Resposta | Uso |
| --- | --- | --- |
| `/api/avaliacoes/statistics/` | `StatisticsDashboard` (schema declara array; o cliente normaliza) | Dashboard completo |
| `/api/avaliacoes/statistics/summary/` | `StatisticsSummary` | Contadores (disponível, não usado no ecrã) |
| `/api/avaliacoes/statistics/subjects/` | `StatisticsSubjects` | Médias por disciplina (disponível) |
| `/api/avaliacoes/statistics/approval_rate/` | `StatisticsApprovalRateDashboard` | Taxa de aprovação (disponível) |
| `/api/avaliacoes/statistics/class_performance/` | `StatisticsClassPerformanceDashboard` | Desempenho por turma (disponível) |

## Decisão

1. **Service** `services/statistics/` (ADR 0001): um ficheiro por endpoint (`get-statistics-dashboard`, `-summary`, `-subjects`, `-approval-rate`, `-class-performance`) + `type.ts` com os tipos do schema (`StatisticsQuery`, `StatisticsDashboard`, contadores, filtros, etc.).
2. **Store + hook** (ADR 0002): `stores/use-statistics.store.ts` usa `createResourceStore` sobre `getStatisticsDashboard`; `hooks/statistics/use-statistics-dashboard.ts` expõe `useStatisticsDashboard(params)` e devolve o primeiro item (`dashboard`).
   - O `fetchPage` do dashboard normaliza a resposta com `toPaginated` porque o schema documenta `type: array` para o agregado completo.
   - A chave de cache inclui os filtros (serializados pelo factory), pelo que cada combinação ano/trimestre/turma/disciplina é pedida e cacheada separadamente.
3. **Filtros alimentados pela API**: anos letivos (`useAllSchoolYears`), trimestres (`useAllTrimesters`, filtrados pelo ano seleccionado), turmas (`useAllTurmas`) e disciplinas (`useAllSubjects`). O ano letivo predefinido é o mais recente; o trimestre predefinido é o aberto (ou o último) do ano seleccionado. "Todas as turmas/disciplinas" omite o filtro.
4. **UI**: `StatisticsView` (client) liga filtros ? `useStatisticsDashboard` ? componentes existentes (`SummaryCards`, `SubjectAverageChart`, `ApprovalDonut`, `PerformanceTable`). `SubjectAverageChart` passa a aceitar `passValue` (nota mínima vinda da API; fallback 10).
5. **Exportação**: "Exportar relatório" gera um CSV (BOM UTF-8) no cliente a partir do `dashboard` carregado, sem endpoint dedicado.
6. **`FilterSelect`** passa a aceitar opções `{label,value}` (mantendo compatibilidade com `string[]`) para suportar IDs reais nos filtros.
7. O mock `_lib/mock-data.ts` deixa de ser usado pela página.

## Consequências

### Positivas

- Os indicadores refletem dados reais e reagem aos filtros de ano, trimestre, turma e disciplina.
- A nota mínima e o contexto (ano/trimestre seleccionados) vêm do backend (`filters`/`passing_value`), evitando divergência com as regras de avaliação.
- Reutiliza o padrão de stores/hooks e os componentes de visualização existentes.

### Negativas / limitações

- O ecrã faz um pedido do agregado completo por mudança de filtro; as sub-rotas (`summary/subjects/approval_rate/class_performance`) ficam disponíveis para uma evolução que carregue secções em separado.
- Turmas/disciplinas para os selects são carregadas por completo no cliente (padrão existente; ver ADR 0010).
- A exportação é CSV local (não PDF/servidor) e depende de haver dados carregados.
- O schema declara o agregado completo como array; a normalização cobre ambos os formatos, mas o backend deve ser confirmado quanto à forma real.
