import { API } from "../data";
import type { StudentAccessCode } from "./type";

export async function generateStudentAccessCode(
  studentId: string,
  accessToken?: string,
): Promise<StudentAccessCode> {
  const response = await API.post<StudentAccessCode>(
    `/api/acess-code/students/${encodeURIComponent(studentId)}/generate-code/`,
    undefined,
    {
      accessToken,
      fallbackErrorMessage: "Não foi possível gerar o código do aluno.",
    },
  );

  return response.data;
}
