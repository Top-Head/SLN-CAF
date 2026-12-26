import type { TourStep } from "./types";

const search = (by: string): TourStep => ({
  target: "pesquisa",
  title: "Pesquisa",
  text: `Escreva ${by} e carregue em Pesquisar. Para voltar à lista completa, apague o texto e pesquise de novo.`,
});

const filter = (by: string, tab?: string): TourStep => ({
  target: "filtrar",
  title: "Filtrar",
  text: `Abre os filtros por ${by}. O número no botão indica quantos estão activos.`,
  tab,
});

const add = (title: string, text: string, tab?: string): TourStep => ({ target: "adicionar", title, text, tab });

const table = (text: string, tab?: string): TourStep => ({ target: "tabela", title: "Lista", text, tab });

const ROW_ACTIONS: TourStep = {
  target: "acoes-linha",
  title: "Acções",
  text: "Em cada linha, este botão mostra o que pode fazer com o registo, como ver, editar ou eliminar.",
};

const PAGINATION: TourStep = {
  target: "paginacao",
  title: "Páginas",
  text: "Mostra quantos registos existem e permite passar para a página seguinte.",
};

const tabs = (text: string): TourStep => ({ target: "separadores", title: "Separadores", text });

const intro = (title: string, text: string): TourStep => ({ title, text });

const launchedGrades = (teacher: boolean): TourStep[] => [
  { ...search("o nome do estudante, a turma ou a disciplina"), tab: "notas" },
  filter("ano, turma, disciplina, trimestre, componente e resultado", "notas"),
  add("Lançar nota", "Lança uma única nota. Para uma turma inteira, use o primeiro separador, que é mais rápido.", "notas"),
  add("Lançar exame", teacher ? "Regista a nota de exame de um estudante." : "Regista ou corrige a nota de exame de um estudante.", "exames"),
];

const gradeSheet: TourStep[] = [
  {
    target: "folha-escolha",
    title: "Turma e trimestre",
    text: "Comece por escolher a turma com a disciplina e o trimestre. A lista de estudantes aparece logo abaixo.",
    tab: "folha",
  },
  {
    target: "folha-vista",
    title: "Quem falta",
    text: "Mostre todos os estudantes ou apenas os que ainda têm notas em falta.",
    tab: "folha",
  },
  {
    target: "folha-notas",
    title: "Folha de notas",
    text: "Escreva a MAC, a PP e a PT de cada estudante. Deixar o campo vazio apaga a nota. A MT é calculada pelo sistema.",
    tab: "folha",
  },
  {
    target: "folha-guardar",
    title: "Guardar",
    text: "As notas só ficam registadas depois de carregar em Guardar. Descartar repõe as que estavam antes.",
    tab: "folha",
  },
];

const miniPauta: TourStep[] = [
  {
    target: "filtro:Trimestre",
    title: "Trimestre",
    text: "Por defeito mostra o trimestre aberto. Escolha outro para consultar notas anteriores.",
  },
  {
    target: "filtro:Turma e disciplina",
    title: "Turma e disciplina",
    text: "Cada mini-pauta corresponde a uma disciplina de uma turma. Escolha aqui a que quer ver.",
  },
  { target: "mini-pauta-imprimir", title: "Imprimir", text: "Imprime a mini-pauta em formato de papel, pronta a assinar." },
  { target: "mini-pauta-pdf", title: "Exportar PDF", text: "Descarrega o documento oficial em PDF para guardar ou enviar." },
  { target: "mini-pauta-dados", title: "Dados da mini-pauta", text: "Confirme aqui a turma, a disciplina e o estado antes de imprimir." },
  { target: "estados", title: "Resultados", text: "Separe os estudantes com positiva, com negativa ou com notas pendentes." },
  table("As notas MAC, PP e PT de cada estudante, com a média trimestral (MT)."),
];

const pauta = (tab?: string): TourStep[] => [
  { ...filter("classe, curso, turma, género e disciplina com negativa"), tab },
  { target: "pauta-imprimir", title: "Imprimir / PDF", text: "Abre a impressão da pauta. Para obter um PDF, escolha “Guardar como PDF”.", tab },
  { target: "pauta-excel", title: "Exportar Excel", text: "Descarrega a pauta para abrir no Excel, com os estudantes que estão visíveis.", tab },
  { target: "pauta-dados", title: "Dados da turma", text: "Curso, director, período, média da turma e se ainda há notas em falta.", tab },
  { target: "estados", title: "Situação", text: "Veja só quem transita, vai a recurso, não transita ou está pendente.", tab },
  { target: "pauta-componentes", title: "MAC · PP · PT", text: "Ligue esta opção para ver as notas que compõem a média de cada disciplina.", tab },
  { ...table("Uma linha por estudante e uma coluna por disciplina. Em ecrãs pequenos, deslize para os lados.", tab), title: "Pauta" },
];

const profile: TourStep[] = [
  intro("Perfil", "Os seus dados de utilizador e a segurança da conta."),
  { target: "perfil-resumo", title: "Resumo", text: "O seu nome, a função e o contacto registados no sistema." },
  { target: "perfil-dados", title: "Dados pessoais", text: "Confirme se os seus dados estão certos." },
  { target: "perfil-seguranca", title: "Segurança", text: "Altere aqui a palavra-passe. As sessões abertas noutros dispositivos terminam." },
  { target: "perfil-sair", title: "Terminar sessão", text: "Saia sempre que usar um computador partilhado." },
];

const PAGE_TOURS: Record<string, TourStep[]> = {
  "/dashboard": [
    intro("Dashboard", "O estado da escola no trimestre, num só ecrã."),
    { target: "resumo", title: "Resumo", text: "Os números principais da escola, sempre com base no período escolhido." },
    { target: "filtro:Ano lectivo", title: "Ano lectivo", text: "Mude o ano para comparar com anos anteriores." },
    { target: "filtro:Trimestre", title: "Trimestre", text: "Os cartões, o gráfico e a tabela acompanham o trimestre escolhido." },
    { target: "grafico", title: "Desempenho por turma", text: "As barras são a média de cada turma; a linha é a percentagem de aprovados." },
    { target: "lancamentos", title: "Lançamento de notas", text: "Veja que turmas e disciplinas estão concluídas, em curso ou por iniciar, e com que professor." },
  ],
  "/fluxo-academico": [
    intro("Fluxo académico", "O guia para preparar o ano lectivo, da criação da estrutura ao lançamento das notas."),
    { target: "fluxo-progresso", title: "Progresso", text: "Quantas etapas já têm dados e qual é o próximo passo." },
    { target: "fluxo-fase", title: "Fases", text: "Siga as fases de cima para baixo: cada uma precisa dos dados da anterior." },
    { target: "fluxo-etapa", title: "Etapa", text: "Cada cartão indica se a etapa está feita e tem a ligação para a página onde se trabalha." },
  ],
  "/professores": [
    intro("Professores", "Registe os professores e acompanhe o que cada um lecciona."),
    add("Adicionar professor", "Cria a ficha e a conta com que o professor entra no sistema."),
    filter("género"),
    search("o nome, o email, o telefone ou o BI"),
    table("Todos os professores registados."),
    ROW_ACTIONS,
    PAGINATION,
  ],
  "/estudantes": [
    intro("Estudantes", "A lista de todos os estudantes da escola."),
    { target: "importar", title: "Importar", text: "A forma mais rápida: carregue a lista nominal da turma e os estudantes ficam logo prontos para receber notas." },
    add("Adicionar estudante", "Regista um estudante de cada vez."),
    filter("género, ano letivo, classe e turma"),
    search("o nome ou o número de processo"),
    table("Todos os estudantes registados."),
    ROW_ACTIONS,
    PAGINATION,
  ],
  "/disciplinas": [
    intro("Disciplinas", "O catálogo de disciplinas da escola. Depois, atribua-as às turmas em Gestão académica."),
    add("Nova disciplina", "Cria uma disciplina que pode ser usada em qualquer turma."),
    search("o nome da disciplina"),
    table("As disciplinas que já existem."),
    ROW_ACTIONS,
    PAGINATION,
  ],
  "/turmas": [
    intro("Gestão académica", "Aqui monta a estrutura da escola: anos, cursos, classes, turmas e disciplinas."),
    tabs("Cada separador trata de uma parte. Se está a começar, crie primeiro o ano letivo, os cursos e as classes. Abra um separador e volte a pedir ajuda para ver a explicação dele."),
    add("Nova turma", "Cria uma turma com o curso, a classe, o ano e o director de turma.", "turmas"),
    filter("curso, classe e ano letivo", "turmas"),
    { target: "turma-escolha", title: "Escolher a turma", text: "Indique o ano, a classe e a turma para ver os estudantes.", tab: "matriculas" },
    { target: "importar", title: "Importar lista nominal", text: "Carrega de uma vez a lista de estudantes da turma.", tab: "matriculas" },
    add("Adicionar estudante", "Serve para corrigir lapsos: acrescenta um estudante à turma escolhida.", "matriculas"),
    add("Atribuir disciplina", "Liga uma disciplina a uma turma e indica o professor. Só depois disso ele pode lançar notas.", "disciplinas"),
    add("Adicionar ao plano", "Define que disciplinas fazem parte de cada curso e classe.", "plano"),
    add("Novo curso", "Cria um curso, por exemplo Informática.", "cursos"),
    add("Nova classe", "Cria uma classe, por exemplo a 10.ª.", "classes"),
    add("Novo ano letivo", "Cria o ano a que as turmas e os trimestres pertencem.", "anos"),
    { target: "pesquisa", title: "Pesquisa", text: "Encontre rapidamente um registo deste separador." },
    table("Os registos deste separador."),
    ROW_ACTIONS,
    PAGINATION,
  ],
  "/utilizadores": [
    intro("Utilizadores", "As contas que podem entrar no sistema. As dos professores criam-se na página Professores."),
    search("o nome de utilizador ou o email"),
    table("As contas existentes. O papel determina o que a pessoa pode ver; uma conta inactiva não consegue entrar."),
    ROW_ACTIONS,
    PAGINATION,
  ],
  "/lancamento-de-notas": [
    intro("Lançamento de notas", "Como direcção, pode lançar e corrigir notas de qualquer turma."),
    tabs("Lance por turma na folha, consulte as notas lançadas ou registe exames."),
    filter("turma, disciplina ou professor", "folha"),
    ...gradeSheet,
    ...launchedGrades(false),
  ],
  "/mini-pautas": [
    intro("Mini-pautas", "As notas de uma disciplina numa turma, prontas a imprimir."),
    filter("turma, disciplina ou professor"),
    ...miniPauta,
  ],
  "/pautas": [
    intro("Pautas", "Os resultados finais das turmas e as decisões de promoção."),
    tabs("A pauta do trimestre, os resultados de um só estudante e as decisões de promoção."),
    ...pauta("pauta"),
    { target: "resultados-escolha", title: "Resultados do estudante", text: "Escolha o estudante e o período e carregue em Calcular resultados para ver as médias.", tab: "resultados" },
    add("Registar decisão", "Regista se o estudante transita, vai a recurso ou não transita.", "decisoes"),
    table("As decisões já registadas.", "decisoes"),
  ],
  "/regras-de-avaliacao": [
    intro("Regras de avaliação", "Estas regras são usadas no cálculo das médias. Altere-as com cuidado e, de preferência, antes do início do ano."),
    tabs("Regras de cada classe, escalas de notas e disciplinas com exame."),
    add("Nova regra", "Define como são avaliados os estudantes de uma classe.", "classes"),
    add("Nova escala", "Define a nota máxima e a nota mínima para ter positiva.", "escalas"),
    add("Nova regra de exame", "Indica as disciplinas com exame em cada classe.", "exames"),
    table("As regras já definidas."),
    ROW_ACTIONS,
  ],
  "/estatisticas": [
    intro("Estatísticas", "Compare o aproveitamento por turma, disciplina e trimestre."),
    { target: "resumo", title: "Resumo", text: "Alunos, avaliações, aprovados e reprovados da selecção actual." },
    { target: "estatisticas-filtros", title: "Filtros e exportação", text: "Escolha o ano, o trimestre, a turma ou a disciplina. Exportar relatório descarrega estes dados." },
    { target: "grafico-medias", title: "Média por disciplina", text: "Compare as disciplinas com a nota mínima para ter positiva." },
    { target: "grafico-aprovacao", title: "Aprovação", text: "A proporção de estudantes aprovados e reprovados." },
    { target: "desempenho", title: "Desempenho", text: "O mesmo resultado em números, linha a linha." },
  ],
  "/periodos-de-lancamento": [
    intro("Períodos de lançamento", "Decida até quando os professores podem lançar notas."),
    tabs("Os prazos de cada trimestre e a lista de trimestres."),
    { target: "filtro:Trimestre", title: "Trimestre", text: "Escolha o trimestre cujos prazos quer ver.", tab: "prazos" },
    { target: "prazo-geral", title: "Prazo geral", text: "O período que vale para todos. Pode mudar as datas ou bloquear o lançamento de imediato.", tab: "prazos" },
    { target: "prazo-individual", title: "Prazo individual", text: "Prolonga ou encurta o prazo só para um professor, uma turma, uma classe ou uma disciplina.", tab: "prazos" },
    { target: "prazos", title: "Prazos individuais", text: "As excepções ao prazo geral que estão definidas.", tab: "prazos" },
    { target: "cobertura", title: "Situação por turma", text: "Que prazo se aplica a cada turma e disciplina e quanto já foi lançado.", tab: "prazos" },
    add("Novo trimestre", "Sem um trimestre aberto, ninguém consegue lançar notas.", "trimestres"),
    table("Os trimestres criados em cada ano letivo.", "trimestres"),
  ],
  "/codigos-de-acesso": [
    intro("Códigos de acesso", "Com um código, o encarregado consulta o boletim sem precisar de conta."),
    tabs("Gere códigos novos ou consulte os que já foram emitidos."),
    { target: "filtro:Turma", title: "Turma", text: "Escolha a turma para a qual quer gerar códigos.", tab: "gerar" },
    { target: "codigos-gerar", title: "Gerar códigos da turma", text: "Cria um código para cada estudante com matrícula activa. Gerar de novo invalida os anteriores.", tab: "gerar" },
    { target: "codigos", title: "Códigos", text: "Só são mostrados agora, por segurança. Entregue-os antes de sair da página.", tab: "gerar" },
    { target: "codigos-exportar", title: "Exportar lista", text: "Descarrega a lista de estudantes, sem os códigos.", tab: "gerar" },
    { target: "codigos-validar", title: "Validar um código", text: "Confirme se um código que lhe apresentam ainda é válido.", tab: "gerar" },
    { ...search("o nome do aluno ou o número de processo"), tab: "emitidos" },
    table("Os códigos emitidos e a validade de cada um.", "emitidos"),
  ],
  "/historico-de-alteracoes": [
    intro("Histórico de alterações", "O registo de quem fez o quê no sistema. Não pode ser alterado aqui."),
    { target: "filtro:Ação", title: "Ação", text: "Mostre apenas um tipo de ação, como criar ou eliminar." },
    { target: "filtro:Resultado", title: "Resultado", text: "Separe as ações com sucesso das que falharam." },
    search("um utilizador, uma entidade ou uma descrição"),
    table("Carregue numa linha para ver todos os detalhes da alteração."),
    PAGINATION,
  ],
  "/definicoes": [
    intro("Definições", "Configure a instituição e o funcionamento do sistema para todos os utilizadores."),
    { target: "definicoes-menu", title: "Secções", text: "Salte directamente para a secção que procura. As marcadas “Em breve” ainda não estão disponíveis." },
    { target: "#identidade", title: "Identidade", text: "O nome, o logótipo e a cor da instituição, usados no menu e nos documentos." },
    { target: "#ano-lectivo", title: "Ano lectivo", text: "O ano e o trimestre em curso." },
    { target: "#seguranca", title: "Segurança", text: "As regras de acesso das contas." },
    { target: "#notificacoes", title: "Notificações", text: "Os avisos automáticos enviados a professores e directores." },
    { target: "definicoes-repor", title: "Repor padrão", text: "Volta aos valores de origem. Só tem efeito depois de guardar." },
    { target: "definicoes-guardar", title: "Guardar alterações", text: "Nada muda enquanto não carregar aqui." },
  ],
  "/perfil": profile,

  "/teacher/dashboard": [
    intro("Dashboard", "O ponto de situação do seu trabalho neste trimestre."),
    { target: "boas-vindas", title: "O que falta", text: "Quantos estudantes e mini-pautas ainda tem por completar." },
    { target: "resumo", title: "Resumo", text: "As suas turmas, mini-pautas concluídas e estudantes com notas em falta." },
    { target: "mini-pautas", title: "As minhas mini-pautas", text: "O progresso de cada turma, com acesso directo à mini-pauta." },
    { target: "progresso", title: "Progresso", text: "A percentagem de notas que já lançou no trimestre." },
    { target: "atividade", title: "Actividade recente", text: "As últimas notas que lançou, para confirmar que ficaram registadas." },
  ],
  "/teacher/turmas": [
    intro("Minhas turmas", "As turmas e disciplinas que a direcção lhe atribuiu. Se faltar alguma, contacte a direcção."),
    { target: "filtro:Ano lectivo", title: "Ano lectivo", text: "Consulte também as turmas de anos anteriores." },
    { target: "filtro:Trimestre", title: "Trimestre", text: "O estado de cada turma refere-se ao trimestre escolhido." },
    { target: "turmas-pesquisa", title: "Pesquisa", text: "Encontre uma turma ou disciplina pelo nome." },
    { target: "estados", title: "Estado", text: "Veja só as que estão em curso, por iniciar ou concluídas." },
    { target: "turma-cartao", title: "Turma", text: "Mostra quanto já lançou. Os botões abrem a folha de notas e a mini-pauta desta turma." },
  ],
  "/teacher/lancamento-de-notas": [
    intro("Lançamento de notas", "Só pode lançar enquanto o prazo estiver aberto."),
    tabs("Lance por turma, consulte as notas lançadas ou registe exames."),
    ...gradeSheet,
    ...launchedGrades(true),
  ],
  "/teacher/mini-pautas": [
    intro("Mini-pautas", "As notas das suas disciplinas, prontas a imprimir e entregar."),
    ...miniPauta,
  ],
  "/teacher/minha-turma": [
    intro("Minha turma", "Acompanhe a turma que dirige. Pode consultar as notas de todas as disciplinas, mas não alterá-las."),
    { target: "filtro:Turma", title: "Turma", text: "Se dirige mais do que uma turma, escolha aqui." },
    { target: "filtro:Trimestre", title: "Trimestre", text: "Mostra o trimestre em curso, ou outro que escolher." },
    { target: "direcao-destaque", title: "A turma", text: "Número de estudantes, disciplinas concluídas e média geral." },
    { target: "resumo", title: "Indicadores", text: "Notas positivas e negativas e disciplinas que ainda não terminaram o lançamento." },
    { target: "direcao-disciplinas", title: "Lançamento por disciplina", text: "Veja que colegas ainda têm notas por lançar." },
    { target: "direcao-atencao", title: "Estudantes em atenção", text: "Quem tem médias negativas e pode precisar de acompanhamento ou de contacto com o encarregado." },
    { target: "direcao-atalhos", title: "Acesso rápido", text: "Atalhos para a pauta e a estatística da turma." },
  ],
  "/teacher/estatistica-da-turma": [
    intro("Estatística da turma", "O aproveitamento da turma que dirige."),
    { target: "filtro:Trimestre", title: "Trimestre", text: "Compare o aproveitamento em cada trimestre." },
    { target: "resumo", title: "Resumo", text: "Estudantes, média da turma e total de positivas e negativas." },
    { target: "filtro:Disciplina", title: "Disciplina", text: "Veja todas as disciplinas ou apenas uma." },
    { target: "direcao-relatorio", title: "Exportar relatório", text: "Imprime a página ou guarda-a em PDF, útil para reuniões." },
    { target: "grafico-medias", title: "Média por disciplina", text: "Compare as disciplinas com a nota mínima para ter positiva." },
    { target: "grafico-aprovacao", title: "Aprovação", text: "A situação dos estudantes no trimestre." },
    { target: "desempenho", title: "Desempenho", text: "A média, as positivas e as negativas de cada disciplina." },
  ],
  "/teacher/pauta-da-turma": [
    intro("Pauta da turma", "As notas de todas as disciplinas da turma que dirige, só para consulta."),
    ...pauta(),
  ],
  "/teacher/perfil": profile,
};

export function getPageTour(pathname: string): TourStep[] | undefined {
  return PAGE_TOURS[pathname.replace(/\/+$/, "") || "/"];
}
