import { API } from "../data";

export async function downloadStudentImportTemplate(accessToken?: string): Promise<Blob> {
  const response = await API.get<Blob>("/api/academico/students/import/template/", {
    accessToken,
    cache: "no-store",
    responseType: "blob",
    fallbackErrorMessage: "Não foi possível descarregar o modelo.",
  });
  return response.data;
}
