import type { Paginated } from "../data";

export type ClassRule = {
  id: string;
  school_class_numero: number;
  approved_max_negatives?: number;
  recourse_max_negatives?: number | null;
  direct_fail_min_negatives?: number | null;
  has_final_exam?: boolean;
  exam_weight?: string;
  mfd_weight?: string;
  pt_disabled_trimester?: number | null;
  allowed_negative_subject?: string | null;
  allowed_negative_subject_nome: string;
  notes?: string;
  effective_from?: number;
};

export type ClassRuleListParams = { page?: number };

export type ClassRulePayload = Omit<ClassRule, "id" | "allowed_negative_subject_nome">;

export type PaginatedClassRules = Paginated<ClassRule>;
