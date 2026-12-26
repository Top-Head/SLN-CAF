"use client";

import { Lock, Monitor, ShieldCheck, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function SecurityItem({
  icon: Icon,
  title,
  description,
  soon = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  soon?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className={cn("flex items-center gap-3", soon && "opacity-55 select-none")}>
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-lg bg-[#f4f4f6]">
        <Icon className="size-[18px] text-neutral" strokeWidth={1.5} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="text-[13px] font-medium">
          {title}
        </span>
        <span className="truncate text-xs text-muted-foreground">{description}</span>
      </div>
      {soon && (
        <span className="shrink-0 rounded-sm bg-neutral-soft px-2 py-[3px] text-[11px] font-medium whitespace-nowrap text-neutral">
          Em breve
        </span>
      )}
      {children}
    </li>
  );
}

export function SecurityCard({ onChangePassword }: { onChangePassword: () => void }) {
  return (
    <section data-tour="perfil-seguranca" className="flex flex-col gap-4 rounded-lg border bg-card p-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-sans text-[15px] font-semibold">Segurança</h2>
        <p className="text-xs text-muted-foreground">Proteja o acesso à sua conta</p>
      </div>

      <ul className="flex flex-col gap-4">
        <SecurityItem icon={Lock} title="Palavra-passe" description="Mudá-la termina as sessões noutros dispositivos">
          <button
            type="button"
            onClick={onChangePassword}
            className="h-[34px] shrink-0 rounded-md border bg-card px-3.5 text-[13px] font-medium transition-colors hover:bg-muted"
          >
            Alterar
          </button>
        </SecurityItem>
        <hr className="border-border" />
        <SecurityItem
          icon={ShieldCheck}
          title="Verificação em dois passos"
          description="Pedir um código adicional ao iniciar sessão"
          soon
        />
        <hr className="border-border" />
        <SecurityItem
          icon={Monitor}
          title="Sessões activas"
          description="Ver e terminar sessões noutros dispositivos"
          soon
        />
      </ul>
    </section>
  );
}
