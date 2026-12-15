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

export type Role = "admin" | "teacher" | "director";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Título no cabeçalho quando difere do nome no menu. */
  pageTitle?: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

// Menu completo (admin) — mantido exactamente como estava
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

// Menu simplificado do professor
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

// Menu do director de turma: só consulta a sua turma
export const DIRECTOR_NAVIGATION: NavGroup[] = [
  {
    label: "Geral",
    items: [
      { title: "Dashboard", href: "/diretor-de-turma/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Minha turma",
    items: [
      {
        title: "Estatística da turma",
        href: "/diretor-de-turma/estatistica-da-turma",
        icon: ChartNoAxesColumn,
      },
      { title: "Pauta trimestral", href: "/diretor-de-turma/pauta-trimestral", icon: FileText },
    ],
  },
  {
    label: "Conta",
    items: [
      {
        title: "Perfil",
        href: "/diretor-de-turma/perfil",
        icon: CircleUserRound,
        pageTitle: "Meu perfil",
      },
    ],
  },
];

const NAVIGATION_BY_ROLE: Record<Role, NavGroup[]> = {
  admin: NAVIGATION,
  teacher: TEACHER_NAVIGATION,
  director: DIRECTOR_NAVIGATION,
};

export function getNavigation(role: Role = "admin"): NavGroup[] {
  return NAVIGATION_BY_ROLE[role];
}

/** Perfil pela área da aplicação, para o cabeçalho e a navegação. */
export function roleFromPath(pathname: string): Role {
  if (pathname.startsWith("/teacher")) return "teacher";
  if (pathname.startsWith("/diretor-de-turma")) return "director";
  return "admin";
}

export function isActiveRoute(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getPageTitle(pathname: string, role: Role = "admin") {
  for (const group of getNavigation(role)) {
    const item = group.items.find(({ href }) => isActiveRoute(pathname, href));
    if (item) return item.pageTitle ?? item.title;
  }
  return "";
}