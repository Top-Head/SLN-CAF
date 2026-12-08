import type { Paginated } from "../data";

export type StatisticsQuery = {
  school_year?: string;
  trimester?: string;
  turma?: string;
  subject?: string;
};

export type StatisticsSchoolYear = {
  id: string;
  label: string;
  ano_inicio: number;
  ano_fim: number;
};

export type StatisticsTrimester = {
  id: string;
  numero: number;
  status: string;
};

export type StatisticsTurma = {
  id: string;
  nome: string;
  course_nome: string;
  school_class_numero: number;
};

export type StatisticsSubjectFilter = {
  id: string;
  nome: string;
};

export type StatisticsFilters = {
  school_year: StatisticsSchoolYear;
  trimester: StatisticsTrimester;
  turma: StatisticsTurma | null;
  subject: StatisticsSubjectFilter | null;
};

export type StatisticsCounters = {
  students: number;
  assessments: number;
  approved: number;
  reproved: number;
  unassessed: number;
  evaluated: number;
  approval_rate: string;
};

export type StatisticsSubjectAverage = {
  subject: string;
  subject_name: string;
  average: string | null;
  passing_value: string | null;
  status: string;
  students_evaluated: number;
};

export type StatisticsApprovalRate = {
  approved: number;
  reproved: number;
  unassessed: number;
  evaluated: number;
  total: number;
  approved_percentage: string;
  reproved_percentage: string;
  unassessed_percentage: string;
};

export type StatisticsClassPerformance = {
  turma: string;
  turma_nome: string;
  course_nome: string;
  school_class_numero: number;
  students: number;
  average: string | null;
  approved: number;
  reproved: number;
  unassessed: number;
  approval_rate: string;
};

export type StatisticsDashboard = {
  filters: StatisticsFilters;
  passing_value: string | null;
  counters: StatisticsCounters;
  subject_averages: StatisticsSubjectAverage[];
  approval_rate: StatisticsApprovalRate;
  class_performance: StatisticsClassPerformance[];
};

export type StatisticsSummary = {
  filters: StatisticsFilters;
  passing_value: string | null;
  counters: StatisticsCounters;
};

export type StatisticsSubjects = {
  filters: StatisticsFilters;
  passing_value: string | null;
  subject_averages: StatisticsSubjectAverage[];
};

export type StatisticsApprovalRateDashboard = {
  filters: StatisticsFilters;
  passing_value: string | null;
  approval_rate: StatisticsApprovalRate;
};

export type StatisticsClassPerformanceDashboard = {
  filters: StatisticsFilters;
  passing_value: string | null;
  class_performance: StatisticsClassPerformance[];
};

export type PaginatedStatisticsDashboard = Paginated<StatisticsDashboard>;
