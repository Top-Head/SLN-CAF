import type { Paginated } from "../data";

export type EnrollmentStatus = "ATIVA" | "TRANSFERIDA" | "CONCLUIDA" | "ANULADA";

export type Enrollment = {
  id: string;
  student: string;
  student_nome: string;
  student_numero_processo: string;
  turma: string;
  turma_nome: string;
  school_class_numero: number;
  school_year: string;
  school_year_label: string;
  numero_ordem: number | null;
  data_matricula: string;
  status?: EnrollmentStatus;
};

export type EnrollmentListParams = {
  page?: number;
  turma?: string;
  school_year?: string;
  status?: EnrollmentStatus;
};

export type EnrollmentPayload = {
  student: string;
  turma: string;
  school_year: string;
  numero_ordem?: number | null;
  status?: EnrollmentStatus;
};

export type PaginatedEnrollments = Paginated<Enrollment>;
