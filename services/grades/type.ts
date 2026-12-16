import type { Paginated } from "../data";

export type GradeComponent = "MAC" | "PP" | "PT";

export type GradeScale = {
  min: number;
  max: number;
  passing: number;
  rounding: string;
};

export type Grade = {
  id: string;
  enrollment: string;
  student_nome: string;
  turma: string;
  turma_nome: string;
  school_year: string;
  turma_disciplina: string;
  subject_nome: string;
  trimester: string;
  trimester_numero: number;
  component?: GradeComponent;
  value: string;
  school_class_numero: number;
  scale: GradeScale;
  created_by_teacher: string;
  teacher_user_id?: string | null;
  created_at: string;
  updated_at: string;
};

export type GradeListParams = {
  page?: number;
};

export type GradePayload = {
  enrollment: string;
  turma_disciplina: string;
  trimester: string;
  component: GradeComponent;
  value: string;
};

export type PaginatedGrades = Paginated<Grade>;
