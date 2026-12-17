"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { logoSrc, useBrand } from "@/lib/brand/brand-store";
import type { Pauta, PautaResult, PautaStudent } from "@/services/pautas";

const ROMAN = ["", "I", "II", "III"];
const BLUE = "#002060";
const RED = "#C00000";
const STOP_WORDS = new Set(["de", "da", "do", "das", "dos", "e"]);

const OBSERVATION: Record<PautaResult, { text: string; color: string; fill?: string }> = {
  APROVADO: { text: "TRANSITA", color: "#44546A" },
  RECURSO: { text: "RECURSO", color: RED },
  REPROVADO: { text: "NÃO TRANSITA", color: RED },
  PENDENTE: { text: "PENDENTE", color: "#7F7F7F" },
  DESISTENTE: { text: "DESISTIU", color: "#000000", fill: "#F7CAAC" },
};

const num = (value: string | null | undefined) => (value === null || value === undefined ? null : Number(value));

export function shortSubjectName(name: string) {
  const words = name.split(/\s+/).filter((w) => w && !STOP_WORDS.has(w.toLocaleLowerCase("pt")));
  if (words.length > 1) return words.map((w) => w[0].toLocaleUpperCase("pt")).join(".");
  const word = words[0] ?? name;
  return word.length <= 8 ? word : `${word.slice(0, 7)}.`;
}

export function sexOf(student: PautaStudent) {
  const value = (student.genero ?? "").trim().toLocaleUpperCase("pt");
  return value.startsWith("F") ? "F" : value.startsWith("M") ? "M" : "";
}

function whole(value: number | null) {
  return value === null ? "" : String(Math.round(value));
}

function gradeColor(value: number | null, passing: number) {
  return value === null ? undefined : value < passing ? RED : BLUE;
}

function statistics(students: PautaStudent[]) {
  const by = (sex: "M" | "F", match: (s: PautaStudent) => boolean) =>
    students.filter((s) => sexOf(s) === sex && match(s)).length;
  const row = (match: (s: PautaStudent) => boolean) => {
    const m = by("M", match);
    const f = by("F", match);
    return [m, f, students.filter(match).length];
  };
  const enrolled = row(() => true);
  const evaluated = row((s) => s.resultado !== "DESISTENTE" && s.resultado !== "PENDENTE");
  const approved = row((s) => s.resultado === "APROVADO");
  const failed = row((s) => s.resultado === "REPROVADO" || s.resultado === "RECURSO");
  const dropped = row((s) => s.resultado === "DESISTENTE");
  const base = evaluated[2];
  const percent = (value: number) =>
    base ? `${((value * 100) / base).toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "—";
  return {
    groups: [
      ["MATRICULADOS", enrolled.map(String)],
      ["AVALIADOS", evaluated.map(String)],
      ["C/ APROVEITAMENTO", approved.map(String)],
      ["S/ APROVEITAMENTO", failed.map(String)],
      ["DESISTENTES", dropped.map(String)],
      ["% APROV.", approved.map(percent)],
    ] as const,
  };
}

const subscribe = () => () => {};

export function PautaPrintSheet({ pauta }: { pauta: Pauta }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const brand = useBrand();
  if (!mounted) return null;

  const passing = Number(pauta.scale.passing);
  const roman = ROMAN[pauta.trimester.numero] ?? String(pauta.trimester.numero);
  const classe = `${pauta.turma.classe}ª`;
  const subjects = pauta.subjects;
  const { groups } = statistics(pauta.students);
  const cell = "border border-black px-1 py-[1px]";
  const head = `${cell} text-center font-bold`;

  return createPortal(
    <div className="print-sheet" style={{ fontFamily: "'Bookman Old Style', 'Book Antiqua', Georgia, serif" }}>
      <style>{`@page { size: A4 landscape; margin: 6mm 5mm; }`}</style>

      <header className="mb-2 flex items-center gap-4 border border-black px-3 py-1.5">
        <Image src={logoSrc(brand)} alt="" width={64} height={64} unoptimized={Boolean(brand.logo)} className="h-16 w-16 object-contain" />
        <div className="flex-1 text-center leading-tight">
          <p className="text-[13pt] font-bold">GOVERNO DA PROVÍNCIA DE LUANDA</p>
          <p className="text-[12pt] font-bold" style={{ color: "#833C0B" }}>
            {brand.institution_name.toLocaleUpperCase("pt")}
          </p>
          <p className="text-[10pt] font-bold italic">ENSINO PARTICULAR</p>
        </div>
        <div className="h-16 w-16" />
      </header>

      <h1 className="mb-1.5 text-center text-[11pt] font-bold">
        PAUTA GERAL DO {roman} TRIMESTRE REFERENTE AO ANO LECTIVO {pauta.turma.ano_letivo}
      </h1>

      <table className="w-full border-collapse text-[8.5pt]">
        <thead>
          <tr>
            <th colSpan={3} className={head}>
              {classe} CLASSE
            </th>
            <th colSpan={1 + subjects.length} className={head}>
              TURMA: {classe}
              {pauta.turma.nome}
            </th>
            <th colSpan={3} className={head}>
              CURSO: {pauta.turma.curso.toLocaleUpperCase("pt")}
            </th>
          </tr>
          <tr>
            <th rowSpan={2} className={`${head} w-[9mm]`}>
              Nº ORD.
            </th>
            <th rowSpan={2} className={`${head} w-[11mm]`}>
              Nº PROC.
            </th>
            <th rowSpan={2} className={`${head} w-[9mm]`}>
              SEXO
            </th>
            <th rowSpan={2} className={head}>
              NOMES
            </th>
            <th colSpan={Math.max(subjects.length, 1)} className={head}>
              DISCIPLINAS
            </th>
            <th rowSpan={2} className={`${head} w-[11mm]`}>
              MFT{pauta.trimester.numero}
            </th>
            <th rowSpan={2} className={`${head} w-[13mm] text-[6.5pt]`}>
              NEGATIVAS
            </th>
            <th rowSpan={2} className={`${head} w-[26mm]`}>
              OBSERVAÇÃO
            </th>
          </tr>
          <tr>
            {subjects.length === 0 ? (
              <th className={head} />
            ) : (
              subjects.map((s) => (
                <th key={s.turma_disciplina_id} title={s.nome} className={`${head} w-[13mm] text-[7.5pt]`}>
                  {shortSubjectName(s.nome)}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody>
          {pauta.students.map((student) => {
            const raw = num(student.media);
            const media = raw === null ? null : Math.round(raw);
            const observation = OBSERVATION[student.resultado];
            return (
              <tr key={student.enrollment_id} className="break-inside-avoid">
                <td className={`${cell} text-center`}>{student.numero}</td>
                <td className={`${cell} text-center`}>{student.numero_processo}</td>
                <td className={`${cell} text-center`}>{sexOf(student)}</td>
                <td className={`${cell} whitespace-nowrap`}>{student.nome.toLocaleUpperCase("pt")}</td>
                {subjects.length === 0 ? (
                  <td className={cell} />
                ) : (
                  subjects.map((s) => {
                    const mt = num(student.grades[s.turma_disciplina_id]?.mt);
                    return (
                      <td
                        key={s.turma_disciplina_id}
                        className={`${cell} text-center font-bold`}
                        style={{ color: gradeColor(mt, passing) }}
                      >
                        {whole(mt)}
                      </td>
                    );
                  })
                )}
                <td className={`${cell} text-center font-bold`} style={{ color: gradeColor(media, passing) }}>
                  {whole(media)}
                </td>
                <td
                  className={`${cell} text-center font-bold`}
                  style={{ color: student.negativas > 0 ? RED : BLUE }}
                >
                  {student.resultado === "DESISTENTE" ? "" : student.negativas}
                </td>
                <td
                  className={`${cell} text-center font-bold whitespace-nowrap`}
                  style={{ color: observation.color, backgroundColor: observation.fill }}
                >
                  {observation.text}
                </td>
              </tr>
            );
          })}
          {pauta.students.length === 0 && (
            <tr>
              <td colSpan={subjects.length + 7} className={`${cell} py-3 text-center`}>
                Esta turma não tem estudantes com matrícula ativa.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="mt-3 flex break-inside-avoid items-start gap-4 text-[8pt]">
        <table className="border-collapse">
          <thead>
            <tr>
              <th colSpan={3} className={head}>
                RÚBRICAS DOS PROFESSORES
              </th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.turma_disciplina_id}>
                <td className={`${cell} font-bold`}>{shortSubjectName(s.nome)}</td>
                <td className={`${cell} min-w-[45mm]`}>{s.professor ?? ""}</td>
                <td className={`${cell} w-[35mm]`} />
              </tr>
            ))}
          </tbody>
        </table>

        <table className="ml-auto border-collapse text-center">
          <thead>
            <tr>
              <th colSpan={18} className={head}>
                {roman} TRIMESTRE
              </th>
            </tr>
            <tr>
              {groups.map(([label]) => (
                <th key={label} colSpan={3} className={`${head} text-[7pt]`}>
                  {label}
                </th>
              ))}
            </tr>
            <tr>
              {groups.map(([label], index) =>
                (index === groups.length - 1 ? ["M", "F", "TOTAL"] : ["M", "F", "MF"]).map((sex) => (
                  <th key={`${label}-${sex}`} className={`${head} text-[7pt]`}>
                    {sex}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            <tr>
              {groups.map(([label, values]) =>
                values.map((value, index) => (
                  <td key={`${label}-${index}`} className={`${cell} min-w-[8mm]`}>
                    {value}
                  </td>
                )),
              )}
            </tr>
          </tbody>
        </table>
      </div>

      <footer className="mt-6 flex break-inside-avoid items-end justify-between text-[10pt]">
        <p>Luanda aos _______/__________________/__________</p>
        <div className="flex flex-col items-center gap-1">
          <p className="font-bold">O Director de Turma</p>
          <p className="mt-5">_____________________________</p>
          <p className="text-[9pt]">{pauta.turma.diretor ?? ""}</p>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
