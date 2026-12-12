export type StudentGender = "Masculino" | "Feminino";

export type Student = {
  id: string;
  numero_processo: string;
  nome: string;
  genero: StudentGender | "" | null;
  created_at: string;
};

export type StudentListParams = {
  page?: number;
  search?: string;
  genero?: StudentGender;
  /** Ids: aluno com uma matrícula (não anulada) que cumpre todos os indicados. */
  school_year?: string;
  school_class?: string;
  turma?: string;
  /** Com (`with`) ou sem (`without`) matrícula ativa. */
  enrollment?: "with" | "without";
};

export type CreateStudentPayload = {
  numero_processo: string;
  nome: string;
  genero?: StudentGender | "" | null;
};

export type StudentUpdatePayload = CreateStudentPayload;

export type StudentImportPayload = {
  file: File;
  school_year?: string;
  course?: string;
  school_class?: number;
  turma?: string;
  dry_run?: boolean;
  replace_active_enrollment?: boolean;
};

export type StudentImportIssue = {
  row?: number;
  numero_processo?: string;
  message: string;
};

export type StudentImportMetadata = {
  school_year_id: string;
  school_year: string;
  school_year_origin: "requested" | "current" | "document";
  school_year_created: boolean;
  school_class_id: string;
  school_class: number;
  school_class_created: boolean;
  course_id: string;
  course: string;
  course_created: boolean;
  turma_id: string;
  turma: string;
  turma_created: boolean;
  sala: string | null;
  turno: string | null;
};

export type StudentImportSummary = {
  rows: number;
  valid_rows: number;
  students_created: number;
  students_updated: number;
  students_unchanged: number;
  enrollments_created: number;
  enrollments_updated: number;
  enrollments_unchanged: number;
  errors: number;
  warnings: number;
};

export type StudentImportResult = {
  message: string;
  dry_run: boolean;
  metadata: StudentImportMetadata;
  summary: StudentImportSummary;
  warnings: StudentImportIssue[];
  errors: StudentImportIssue[];
};

export type PaginatedStudents = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Student[];
};

export type StudentsStatus = "idle" | "loading" | "success" | "error";

export type StudentsState = {
  students: Student[];
  count: number;
  page: number;
  search: string;
  next: string | null;
  previous: string | null;
  listStatus: StudentsStatus;
  listError: string | null;
  selectedStudent: Student | null;
  detailStudentId: string | null;
  detailStatus: StudentsStatus;
  detailError: string | null;
};
