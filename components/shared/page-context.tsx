export function PageContext({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    // Não encolhe abaixo de ~18rem: num ecrã estreito as acções passam para a linha de baixo.
    <div className="flex min-w-[min(100%,18rem)] flex-1 flex-col gap-1">
      <h2 className="font-sans text-lg font-semibold">{title}</h2>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  );
}
