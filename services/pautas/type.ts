/** Resultado de um aluno no trimestre (regras da classe). */
export type PautaResult = "APROVADO" | "RECURSO" | "REPROVADO" | "PENDENTE";

export type PautaGrade = {
  mac: string | null;
  pp: string | null;
  pt: string | null;
  /** Média trimestral, arredondada pela escala; `null` se faltar uma componente. */
  mt: string | null;
};

export type PautaStudent = {
  enrollment_id: string;
  numero: number;
  nome: string;
  numero_processo: string;
  genero: string | null;
  /** Notas por `turma_disciplina_id`. */
  grades: Record<string, PautaGrade>;
  media: string | null;
  negativas: number;
  disciplinas_pendentes: number;
  resultado: PautaResult;
};

export type PautaSubject = {
  turma_disciplina_id: string;
  subject_id: string;
  nome: string;
  professor: string | null;
  media: string | null;
  positivas: number;
  negativas: number;
  pendentes: number;
};

export type Pauta = {
  turma: {
    id: string;
    nome: string;
    classe: number;
    curso: string;
    ano_letivo: string;
    school_year_id: string;
    diretor: string | null;
  };
  trimester: { id: string; numero: number; status: "ABERTO" | "FECHADO" };
  scale: { min: string; max: string; passing: string };
  required_components: string[];
  subjects: PautaSubject[];
  students: PautaStudent[];
  summary: {
    total: number;
    aprovados: number;
    recurso: number;
    reprovados: number;
    pendentes: number;
    media_turma: string | null;
  };
};

export type PautaParams = {
  turma: string;
  /** 1, 2 ou 3. Sem valor, a API usa o trimestre aberto. */
  trimestre?: number;
};
