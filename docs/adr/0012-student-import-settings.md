# ADR 0012 — Importação de estudantes nas definições

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

O endpoint `POST /api/academico/students/import/` (multipart/form-data, `file` .xlsx obrigatório; opcionais `school_year`, `course`, `school_class`, `turma`, `dry_run`, `replace_active_enrollment`) permite importar alunos em massa. A secção "Dados e cópias de segurança" em Definições já tinha o cartão "Importar estudantes", mas sem integração.

## Decisão

1. **Service** `services/students/import-students.ts` + tipos `StudentImportPayload`/`StudentImportResult` em `services/students/type.ts`; exportado no índice do módulo (ADR 0001).
2. **`services/data.ts`**: `request()` passa a suportar `FormData` (não define `Content-Type` nem serializa JSON), mantendo o comportamento JSON para os restantes pedidos.
3. **UI** (`app/(admin)/definicoes/_components/system-sections.tsx`): o cartão "Importar estudantes" envia o ficheiro para `/api/academico/students/import/` com o token da sessão, mostra estado de carregamento, mensagem/resumo (criados/actualizados/erros/avisos) e erros. O cartão de professores permanece sem acção (sem endpoint no schema).

## Consequências

### Positivas

- Importação de estudantes disponível no painel, alinhada com o contrato da API.
- Suporte a `FormData` fica reutilizável para futuros uploads.

### Negativas / limitações

- O UI não expõe ainda os campos opcionais (ano lectivo/curso/classe/turma/dry-run/substituição); usa apenas o ficheiro. Pode ser estendido quando necessário.
- Não há endpoint de modelo .xlsx nem importação de professores no schema actual.
