import { API } from "../data";
import type { StudentImportPayload, StudentImportResult } from "./type";

export async function importStudents(
  payload: StudentImportPayload,
  accessToken?: string,
): Promise<StudentImportResult> {
  const form = new FormData();
  form.append("file", payload.file);
  if (payload.school_year) form.append("school_year", payload.school_year);
  if (payload.course) form.append("course", payload.course);
  if (payload.school_class !== undefined) form.append("school_class", String(payload.school_class));
  if (payload.turma) form.append("turma", payload.turma);
  form.append("dry_run", String(payload.dry_run ?? false));
  form.append("replace_active_enrollment", String(payload.replace_active_enrollment ?? false));

  const response = await API.post<StudentImportResult>(
    "/api/academico/students/import/",
    form,
    { accessToken, fallbackErrorMessage: "Não foi possível importar os estudantes." },
  );

  return response.data;
}
