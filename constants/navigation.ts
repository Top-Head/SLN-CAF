import {
  BookOpen,
  CalendarClock,
  ChartNoAxesColumn,
  ClipboardList,
  CircleUserRound,
  FileText,
  GraduationCap,
  History,
  KeyRound,
  LayoutDashboard,
  Pencil,
  Scale,
  School,
  Settings,
  UserCog,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type Role = "admin" | "teacher";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  pageTitle?: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAVIGATION: NavGroup[] = [
  {
    label: "Geral",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "Fluxo académico", href: "/fluxo-academico", icon: Workflow },
    ],
  },
  {
    label: "Gestão",
    items: [
      { title: "Professores", href: "/professores", icon: UsersRound },
      { title: "Estudantes", href: "/estudantes", icon: GraduationCap },
      { title: "Disciplinas", href: "/disciplinas", icon: BookOpen },
      { title: "Gestão académica", href: "/turmas", icon: School },
      { title: "Utilizadores", href: "/utilizadores", icon: UserCog },
    ],
  },
  {
    label: "Avaliação",
    items: [
      {
        title: "Lançamento de notas",
        href: "/lancamento-de-notas",
        icon: Pencil,
      },
      { title: "Mini-pautas", href: "/mini-pautas", icon: ClipboardList },
      { title: "Pautas", href: "/pautas", icon: FileText },
      { title: "Regras de avaliação", href: "/regras-de-avaliacao", icon: Scale },
      { title: "Estatísticas", href: "/estatisticas", icon: ChartNoAxesColumn },
    ],
  },
  {
    label: "Controlo",
    items: [
      {
        title: "Períodos de lançamento",
        href: "/periodos-de-lancamento",
        icon: CalendarClock,
      },
      { title: "Códigos de acesso", href: "/codigos-de-acesso", icon: KeyRound },
      {
        title: "Histórico de alterações",
        href: "/historico-de-alteracoes",
        icon: History,
      },
    ],
  },
  {
    label: "Conta",
    items: [
      { title: "Definições", href: "/definicoes", icon: Settings },
      { title: "Perfil", href: "/perfil", icon: CircleUserRound },
    ],
  },
];

export const TEACHER_NAVIGATION: NavGroup[] = [
  {
    label: "Geral",
    items: [
      { title: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Ensino",
    items: [
      { title: "Minhas turmas", href: "/teacher/turmas", icon: School },
      {
        title: "Lançamento de notas",
        href: "/teacher/lancamento-de-notas",
        icon: Pencil,
      },
      { title: "Mini-pautas", href: "/teacher/mini-pautas", icon: FileText },
    ],
  },
  {
    label: "Conta",
    items: [
      { title: "Perfil", href: "/teacher/perfil", icon: CircleUserRound },
    ],
  },

];

export const CLASS_DIRECTION_GROUP: NavGroup = {
  label: "Direcção de turma",
  items: [
    { title: "Minha turma", href: "/teacher/minha-turma", icon: UsersRound },
    {
      title: "Estatística da turma",
      href: "/teacher/estatistica-da-turma",
      icon: ChartNoAxesColumn,
    },
    { title: "Pauta da turma", href: "/teacher/pauta-da-turma", icon: ClipboardList },
  ],
};

type NavigationOptions = {
  classDirector?: boolean;
};

export function getNavigation(role: Role = "admin", options: NavigationOptions = {}): NavGroup[] {
  if (role === "admin") return NAVIGATION;
  if (!options.classDirector) return TEACHER_NAVIGATION;
  const account = TEACHER_NAVIGATION.length - 1;
  return [
    ...TEACHER_NAVIGATION.slice(0, account),
    CLASS_DIRECTION_GROUP,
    ...TEACHER_NAVIGATION.slice(account),
  ];
}

export function roleFromPath(pathname: string): Role {
  return pathname.startsWith("/teacher") ? "teacher" : "admin";
}

export function isActiveRoute(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getPageTitle(pathname: string, role: Role = "admin") {
  for (const group of getNavigation(role, { classDirector: true })) {
    const item = group.items.find(({ href }) => isActiveRoute(pathname, href));
    if (item) return item.pageTitle ?? item.title;
  }
  return "";
}