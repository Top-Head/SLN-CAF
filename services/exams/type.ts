import type { Paginated } from "../data";
import type { GradeScale } from "../grades/type";

/**
 * SIMPLE – exame simples; MEC – média de exame escrito (NEE) e oral (NEO);
 * SPECIAL – exame especial (substitui a média final).
 */
export type ExamType = "SIMPLE" | "MEC" | "SPECIAL";

export type ExamGrade = {
  id: string;
  enrollment: string;
  student_nome: string;
  turma: string;
  school_year: string;
  turma_disciplina: string;
  subject_nome: string;
  school_class_numero: number;
  exam_type?: ExamType;
  exam_value?: string | null;
  nee?: string | null;
  neo?: string | null;
  scale: GradeScale;
  created_by_teacher: string;
  /** Conta do professor da disciplina; só ele (ou a direcção) altera o exame. */
  teacher_user_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type ExamGradeListParams = {
  page?: number;
};

export type ExamGradePayload = {
  enrollment: string;
  turma_disciplina: string;
  /** Opcional: sem ele a API usa o tipo configurado para a disciplina e classe. */
  exam_type?: ExamType;
  exam_value?: string | null;
  nee?: string | null;
  neo?: string | null;
};

export type PaginatedExamGrades = Paginated<ExamGrade>;
