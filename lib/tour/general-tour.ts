import { CLASS_DIRECTION_GROUP, getNavigation, type Role } from "@/constants/navigation";

import type { TourStep } from "./types";

const MENU_TEXTS: Record<Role, Record<string, string>> = {
  admin: {
    Geral:
      "O Dashboard resume o trimestre. O Fluxo académico mostra, pela ordem certa, o que falta configurar na escola.",
    Gestão:
      "Registe professores, estudantes, disciplinas e utilizadores. Em Gestão académica cria os anos, os cursos e as turmas.",
    Avaliação:
      "Lance ou corrija notas, consulte mini-pautas e pautas, defina as regras de avaliação e veja as estatísticas.",
    Controlo:
      "Defina os prazos de lançamento, gere os códigos que dão acesso aos boletins e consulte quem alterou o quê.",
    Conta: "As definições da instituição e o seu perfil, onde pode mudar a palavra-passe.",
  },
  teacher: {
    Geral: "O Dashboard mostra o progresso do seu lançamento e o que ainda falta fazer.",
    Ensino: "As suas turmas, a folha para lançar notas e as mini-pautas de cada disciplina.",
    [CLASS_DIRECTION_GROUP.label]:
      "Como director de turma, acompanha aqui a turma que dirige: situação das disciplinas, estatística e pauta.",
    Conta: "Os seus dados e a palavra-passe.",
  },
};

export function generalTour({
  role,
  isDirector,
  mobile,
  name,
}: {
  role: Role;
  isDirector: boolean;
  mobile: boolean;
  name: string;
}): TourStep[] {
  const teacher = role === "teacher";
  const groups = getNavigation(role, { classDirector: teacher && isDirector });

  const menu: TourStep[] = mobile
    ? [
        {
          target: "menu-movel",
          title: "Menu",
          text: `Toque aqui para abrir o menu. As páginas estão agrupadas em ${groups.map((g) => g.label).join(", ")}.`,
        },
      ]
    : groups.map((group) => ({
        target: `menu:${group.label}`,
        title: group.label,
        text: MENU_TEXTS[role][group.label] ?? "",
      }));

  return [
    {
      title: name ? `Bem-vindo(a), ${name}` : "Bem-vindo(a)",
      text: teacher
        ? "Vamos mostrar-lhe em menos de um minuto onde estão as suas turmas, as notas e as mini-pautas."
        : "Vamos mostrar-lhe em menos de um minuto onde está cada área do sistema.",
    },
    ...menu,
    ...(teacher && !mobile
      ? [
          {
            target: "estado-lancamento",
            title: "Prazo de lançamento",
            text: "Indica se o lançamento está aberto, quantos dias faltam e a percentagem de notas já lançadas.",
          },
        ]
      : []),
    {
      target: "sincronizacao",
      title: "Sincronização",
      text: "Pode trabalhar sem internet: as alterações ficam guardadas neste dispositivo e são enviadas quando a ligação voltar. Aqui vê se já foi tudo enviado.",
    },
    {
      target: "notificacoes",
      title: "Notificações",
      text: teacher
        ? "Avisos sobre prazos e notas. O número indica quantos estão por ler."
        : "Avisos sobre o que se passa no sistema. O número indica quantos estão por ler.",
    },
    {
      target: "ajuda",
      title: "Precisa de ajuda?",
      text: "Este botão explica a página em que estiver e permite repetir esta visita sempre que quiser.",
    },
  ];
}
