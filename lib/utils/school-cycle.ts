export type SchoolCycle = "primario" | "ciclo-1" | "ciclo-2";

export const SCHOOL_CYCLES: { value: SchoolCycle; label: string }[] = [
  { value: "primario", label: "Ensino Primário" },
  { value: "ciclo-1", label: "I Ciclo (7.ª–9.ª)" },
  { value: "ciclo-2", label: "II Ciclo (10.ª–13.ª)" },
];

export function schoolCycleOf(classNumber: number | null | undefined): SchoolCycle | null {
  if (!classNumber) return null;
  if (classNumber <= 6) return "primario";
  if (classNumber <= 9) return "ciclo-1";
  return "ciclo-2";
}
