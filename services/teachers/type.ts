export type TeacherGender = "MASCULINO" | "FEMENINO";

export type Teacher = {
  id: string;
  user_id?: string;
  username: string;
  email: string | null;
  nome: string;
  telefone: string;
  bi: string | null;
  genero: TeacherGender;
  active?: boolean;
  direcao_turmas?: DirectedTurma[];
};

export type DirectedTurma = {
  id: string;
  nome: string;
  classe: number;
  ano_letivo: string;
};

export function directorRoleLabel(teacher?: Pick<Teacher, "direcao_turmas"> | null) {
  const turmas = teacher?.direcao_turmas ?? [];
  if (turmas.length === 0) return null;
  return `Diretor de Turma ${turmas.map((t) => t.nome).join(", ")}`;
}

export type TeacherPresenceFilter = "with" | "without";

export type TeacherListParams = {
  page?: number;
  search?: string;
  genero?: TeacherGender;
  active?: "true" | "false";
  email?: TeacherPresenceFilter;
  bi?: TeacherPresenceFilter;
};

export type CreateTeacherPayload = {
  email?: string | null;
  password: string;
  nome: string;
  telefone: string;
  bi?: string | null;
  genero: TeacherGender;
};

export type TeacherUpdatePayload = {
  email: string | null;
  nome: string;
  telefone: string;
  bi: string | null;
  genero: TeacherGender;
};

export type PaginatedTeachers = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Teacher[];
};

export type TeachersStatus = "idle" | "loading" | "success" | "error";

export type TeachersState = {
  teachers: Teacher[];
  count: number;
  page: number;
  next: string | null;
  previous: string | null;
  listStatus: TeachersStatus;
  listError: string | null;
  selectedTeacher: Teacher | null;
  detailTeacherId: string | null;
  detailStatus: TeachersStatus;
  detailError: string | null;
};
