import type { Paginated } from "../data";

export type SchoolClass = {
  id: string;
  numero: number;
  is_initiation?: boolean;
};

export type SchoolClassListParams = {
  page?: number;
};

export type SchoolClassPayload = {
  numero: number;
  is_initiation?: boolean;
};

export type PaginatedSchoolClasses = Paginated<SchoolClass>;
