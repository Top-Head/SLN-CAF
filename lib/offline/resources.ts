export const SYNC_ENTITIES = [
  "course",
  "school_class",
  "school_year",
  "subject",
  "curriculum_subject",
  "turma",
  "student",
  "enrollment",
  "turma_disciplina",
  "trimester",
  "grading_scale",
  "class_rule",
  "subject_exam_rule",
  "grade",
  "exam_grade",
  "promotion_decision",
] as const;

export type SyncEntity = (typeof SYNC_ENTITIES)[number];

export type ResourceConfig = {
  path: string;
  entity?: SyncEntity;
};

export const OFFLINE_RESOURCES = {
  courses: { path: "/api/academico/courses/", entity: "course" },
  school_classes: { path: "/api/academico/school-classes/", entity: "school_class" },
  school_years: { path: "/api/academico/school-years/", entity: "school_year" },
  subjects: { path: "/api/academico/subjects/", entity: "subject" },
  turmas: { path: "/api/academico/turmas/", entity: "turma" },
  students: { path: "/api/academico/students/", entity: "student" },
  teachers: { path: "/api/auth/teachers/" },
  enrollments: { path: "/api/academico/enrollments/", entity: "enrollment" },
  curriculum_subjects: { path: "/api/academico/curriculum-subjects/", entity: "curriculum_subject" },
  turma_disciplinas: { path: "/api/avaliacoes/turma-disciplinas/", entity: "turma_disciplina" },
  trimesters: { path: "/api/avaliacoes/trimesters/", entity: "trimester" },
  grades: { path: "/api/avaliacoes/grades/", entity: "grade" },
  exams: { path: "/api/avaliacoes/exams/", entity: "exam_grade" },
  grading_scales: { path: "/api/avaliacoes/grading-scales/", entity: "grading_scale" },
  class_rules: { path: "/api/avaliacoes/class-rules/", entity: "class_rule" },
  subject_exam_rules: { path: "/api/avaliacoes/subject-exam-rules/", entity: "subject_exam_rule" },
  promotion_decisions: { path: "/api/avaliacoes/promotion-decisions/", entity: "promotion_decision" },
} as const satisfies Record<string, ResourceConfig>;

export type ResourceName = keyof typeof OFFLINE_RESOURCES;

export const RESOURCE_NAMES = Object.keys(OFFLINE_RESOURCES) as ResourceName[];

export const SYNC_PUSH_PATH = "/api/sync/push/";
export const SYNC_PULL_PATH = "/api/sync/pull/";

export function resourceConfig(name: ResourceName): ResourceConfig {
  return OFFLINE_RESOURCES[name];
}

export function syncEntity(name: ResourceName): SyncEntity | undefined {
  return (OFFLINE_RESOURCES[name] as ResourceConfig).entity;
}

export function resourceForEntity(entity: string): ResourceName | undefined {
  return RESOURCE_NAMES.find((name) => syncEntity(name) === entity);
}

export function detailPath(name: ResourceName, id: string): string {
  return `${OFFLINE_RESOURCES[name].path}${encodeURIComponent(id)}/`;
}

export function isReplicatedPath(path: string): boolean {
  const pathname = path.split("?")[0];
  return (
    pathname === SYNC_PUSH_PATH ||
    pathname === SYNC_PULL_PATH ||
    RESOURCE_NAMES.some((name) => pathname === OFFLINE_RESOURCES[name].path)
  );
}
