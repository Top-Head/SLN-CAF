import { API } from "../data";

/** `GET /api/academico/students/import/template/` — modelo .xlsx para importar alunos. */
export async function downloadStudentImportTemplate(accessToken?: string): Promise<Blob> {
  const response = await API.get<Blob>("/api/academico/students/import/template/", {
    accessToken,
    cache: "no-store",
    responseType: "blob",
    fallbackErrorMessage: "Não foi possível descarregar o modelo.",
  });
  return response.data;
}
