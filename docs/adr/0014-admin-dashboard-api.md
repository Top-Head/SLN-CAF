# ADR 0014 — Dashboard do administrador ligado à API

- **Status:** Aceito
- **Data:** 2026-12-12

## Contexto

O `/dashboard` do admin usava `_lib/mock-data.ts`: cartões com números fixos, um gráfico "por turma" com meses e valores de -100 a 100, e uma tabela de "pendências" de professores sem ligação aos lançamentos reais. Não havia endpoint que agregasse o estado do lançamento de notas por professor.

## Decisão

1. **Backend** (`apps/avaliacoes/admin_dashboard.py`, `AdminDashboardViewSet`, só ADMIN):

   | Endpoint | Conteúdo |
   | --- | --- |
   | `GET /api/avaliacoes/admin-dashboard/` | `summary` (professores ativos, estudantes, matriculados no ano, turmas do ano, disciplinas, progresso global do lançamento), `class_performance` (reutiliza `compute_statistics`), `passing_value` e `filters` (ano, trimestre, lista de trimestres do ano) |
   | `GET /api/avaliacoes/admin-dashboard/launch-status/` | Uma linha por professor × turma: disciplinas lançadas/atribuídas, notas lançadas/esperadas, progresso, estado, último lançamento e detalhe por disciplina. Filtros `school_year`, `trimester`, `turma`, `teacher`, `status`, `search`; paginação `page`/`page_size`; `status_counts` (ignora o filtro de estado, alimenta os separadores) |

   - Sem `trimester`, usa o trimestre **aberto** do ano (ou o último).
   - Notas esperadas = alunos com matrícula ativa × componentes obrigatórios (`required_components`: sem PT no trimestre configurado em `ClassRule`). Sem regra configurada assume MAC, PP e PT.
   - Estados: `PENDENTE` (nenhuma nota), `EM_CURSO`, `CONCLUIDO`, `SEM_ALUNOS`. A tabela ordena o que precisa de atenção primeiro.
   - Turmas de iniciação ficam de fora (não usam notas).
2. **Frontend:** `services/admin-dashboard`, `stores/use-admin-dashboard.store.ts` (fábrica do ADR 0002; a página do `launch-status` é guardada inteira como um item para manter `status_counts` e `filters`) e `hooks/admin-dashboard`.
   - Cartões com os contadores reais e uma linha de contexto.
   - Filtros de ano lectivo e trimestre; as setas do gráfico mudam de trimestre.
   - Gráfico: barras = média por turma (0–20), linha = taxa de aprovação (%), linha tracejada = nota mínima.
   - Tabela: separadores Todos/Pendentes/Em curso/Concluídos, pesquisa com *debounce*, filtros por turma e professor, limpar filtros, paginação no servidor, barra de progresso e detalhe por disciplina ao expandir a linha.
3. Os mocks do dashboard foram removidos.

## Consequências

- O dashboard mostra o estado real do lançamento e permite encontrar rapidamente quem tem notas em falta.
- O cálculo é feito em memória a partir de agregações por turma-disciplina; para volumes muito grandes pode precisar de cache.
- O `SLN CAF API.yaml` deve ser atualizado a partir de `/api/schema/` de produção depois do deploy do backend.
