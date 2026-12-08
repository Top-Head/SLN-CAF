export const OFFLINE_RESOURCES = {
  courses: { path: "/api/academico/courses/" },
  school_classes: { path: "/api/academico/school-classes/" },
  school_years: { path: "/api/academico/school-years/" },
  subjects: { path: "/api/academico/subjects/" },
  turmas: { path: "/api/academico/turmas/" },
  students: { path: "/api/academico/students/" },
  teachers: { path: "/api/auth/teachers/" },
  enrollments: { path: "/api/academico/enrollments/" },
  curriculum_subjects: { path: "/api/academico/curriculum-subjects/" },
  turma_disciplinas: { path: "/api/avaliacoes/turma-disciplinas/" },
  trimesters: { path: "/api/avaliacoes/trimesters/" },
  grades: { path: "/api/avaliacoes/grades/" },
  exams: { path: "/api/avaliacoes/exams/" },
  grading_scales: { path: "/api/avaliacoes/grading-scales/" },
  class_rules: { path: "/api/avaliacoes/class-rules/" },
  subject_exam_rules: { path: "/api/avaliacoes/subject-exam-rules/" },
  promotion_decisions: { path: "/api/avaliacoes/promotion-decisions/" },
} as const satisfies Record<string, ResourceConfig>;

export type ResourceConfig = {
  path: string;
  delta?: boolean;
};

export type ResourceName = keyof typeof OFFLINE_RESOURCES;

export const RESOURCE_NAMES = Object.keys(OFFLINE_RESOURCES) as ResourceName[];

const DELTA_FOR_ALL = process.env.NEXT_PUBLIC_SYNC_DELTA === "true";

export function resourceConfig(name: ResourceName): ResourceConfig {
  return OFFLINE_RESOURCES[name];
}

export function supportsDelta(name: ResourceName): boolean {
  return DELTA_FOR_ALL || Boolean((OFFLINE_RESOURCES[name] as ResourceConfig).delta);
}

export function detailPath(name: ResourceName, id: string): string {
  return `${OFFLINE_RESOURCES[name].path}${encodeURIComponent(id)}/`;
}

export function isReplicatedPath(path: string): boolean {
  const pathname = path.split("?")[0];
  return RESOURCE_NAMES.some((name) => pathname === OFFLINE_RESOURCES[name].path);
}
