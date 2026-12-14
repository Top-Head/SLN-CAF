export type TeacherGender = "MASCULINO" | "FEMENINO";

export type Teacher = {
  id: string;
  /** Id da conta (`AppUser`) — o mesmo `id` do utilizador autenticado. */
  user_id?: string;
  /** Gerado pela API a partir do nome. */
  username: string;
  /** Opcional: sem email o professor entra com o telefone. */
  email: string | null;
  nome: string;
  /** 9 dígitos, único; também serve para entrar no sistema. */
  telefone: string;
  bi: string | null;
  genero: TeacherGender;
  /** Estado da conta de acesso. */
  active?: boolean;
  /** Turmas que dirige no ano letivo mais recente (vazio se não é director de turma). */
  direcao_turmas?: DirectedTurma[];
};

export type DirectedTurma = {
  id: string;
  /** Código da turma, ex.: "IG". */
  nome: string;
  classe: number;
  ano_letivo: string;
};

/** "Diretor de Turma IG" (ou "IA, IB"); null se não dirige nenhuma turma. */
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
