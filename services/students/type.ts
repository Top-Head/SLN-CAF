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

export type StudentImportResult = {
  message: string;
  dry_run: boolean;
  metadata: Record<string, unknown>;
  summary: Record<string, unknown>;
  warnings: Record<string, unknown>[];
  errors: Record<string, unknown>[];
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
