"use client";

import { Clock, ThumbsDown, ThumbsUp, UsersRound } from "lucide-react";

import { AttentionStudents } from "./attention-students";
import { attentionStudents, classSubjects, genderCounts, subjectStatus, toNumber } from "./class-data";
import { ClassHighlight } from "./class-highlight";
import { ClassIndicators } from "./class-indicators";
import { DirectionScope } from "./direction-scope";
import { QuickAccess } from "./quick-access";
import { SubjectLaunchTable } from "./subject-launch-table";

const percentOf = (part: number, total: number) =>
  `${total === 0 ? 0 : Math.round((part / total) * 100)}%`;

export function ClassDashboard() {
  return (
    <DirectionScope title="Minha turma">
      {(pauta) => {
        const size = pauta.students.length;
        const subjects = classSubjects(pauta);
        const unfinished = subjects.filter((s) => subjectStatus(s, size) !== "done");
        const positives = subjects.reduce((sum, s) => sum + s.passed, 0);
        const negatives = subjects.reduce((sum, s) => sum + s.failed, 0);
        const launched = positives + negatives;
        const { female, male } = genderCounts(pauta);
        const passing = Number(pauta.scale.passing);

        return (
          <>
            <ClassHighlight
              name={`${pauta.turma.classe}.ª ${pauta.turma.nome}`}
              course={pauta.turma.curso}
              students={size}
              subjects={subjects.length}
              doneSubjects={subjects.length - unfinished.length}
              average={toNumber(pauta.summary.media_turma)}
            />

            <ClassIndicators
              items={[
                {
                  label: "Estudantes",
                  value: size,
                  hint: `${female} F · ${male} M`,
                  icon: UsersRound,
                  tone: "primary",
                },
                {
                  label: "Notas positivas",
                  value: positives,
                  hint: `${percentOf(positives, launched)} das médias lançadas`,
                  icon: ThumbsUp,
                  tone: "positive",
                },
                {
                  label: "Notas negativas",
                  value: negatives,
                  hint: `${percentOf(negatives, launched)} das médias lançadas`,
                  icon: ThumbsDown,
                  tone: "negative",
                },
                {
                  label: "Disciplinas por concluir",
                  value: `${unfinished.length} / ${subjects.length}`,
                  hint: unfinished.map((s) => s.name).join(", ") || "Todas concluídas",
                  icon: Clock,
                  tone: "pending",
                },
              ]}
            />

            <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
              <SubjectLaunchTable subjects={subjects} size={size} passing={passing} />
              <div className="flex w-full flex-col gap-6 xl:w-[340px] xl:shrink-0">
                <AttentionStudents
                  rule={`Estudantes com médias abaixo de ${pauta.scale.passing.replace(/\.0+$/, "")} no trimestre`}
                  students={attentionStudents(pauta)}
                />
                <QuickAccess />
              </div>
            </div>
          </>
        );
      }}
    </DirectionScope>
  );
}
