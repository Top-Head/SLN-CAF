"use client";

import {
  Download,
  MonitorSmartphone,
  Share,
  SquarePlus,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { installApp, startInstallWatcher, useInstallState } from "@/lib/pwa/install";
import { cn } from "@/lib/utils";

const BENEFITS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: WifiOff,
    title: "Funciona sem internet",
    text: "As notas ficam guardadas no dispositivo e sincronizam quando a ligação voltar.",
  },
  {
    icon: Zap,
    title: "Abre num toque",
    text: "Fica no ecrã inicial, sem precisar de procurar o link.",
  },
  {
    icon: MonitorSmartphone,
    title: "Ecrã inteiro",
    text: "Sem as barras do navegador, com mais espaço para as pautas.",
  },
];

type Step = { icon: LucideIcon; text: React.ReactNode };

const IOS_STEPS: Step[] = [
  { icon: Share, text: <>Toque em <strong>Partilhar</strong> na barra do Safari.</> },
  { icon: SquarePlus, text: <>Escolha <strong>Adicionar ao ecrã principal</strong>.</> },
  { icon: Download, text: <>Confirme em <strong>Adicionar</strong>. A app aparece no ecrã inicial.</> },
];

const MAC_SAFARI_STEPS: Step[] = [
  { icon: Share, text: <>No menu <strong>Ficheiro</strong> do Safari, escolha <strong>Adicionar à Dock</strong>.</> },
  { icon: Download, text: <>Confirme em <strong>Adicionar</strong>. A app abre a partir da Dock.</> },
];

export function InstallAppDialog() {
  const { modalOpen, platform, canPrompt } = useInstallState();
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    startInstallWatcher();
  }, []);

  const steps = canPrompt ? null : platform === "ios" ? IOS_STEPS : platform === "macos-safari" ? MAC_SAFARI_STEPS : null;

  async function install() {
    setInstalling(true);
    try {
      const outcome = await installApp.prompt();
      if (outcome === "accepted") toast.success("App instalada! Já a pode abrir a partir do ecrã inicial.");
    } finally {
      setInstalling(false);
    }
  }

  return (
    <Dialog open={modalOpen} onOpenChange={(open) => !open && installApp.close()}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[440px] sm:p-0">
        <div className="relative flex flex-col items-center bg-gradient-to-b from-accent to-background px-6 pt-8 pb-5 text-center">
          <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-white shadow-[0_10px_30px_rgb(27_122_52/0.25)] ring-1 ring-black/5">
            <Image src="/icons/pwa/icon-192.png" alt="" width={56} height={56} className="rounded-2xl" priority />
          </span>
          <DialogHeader className="mt-4 items-center gap-1.5 pr-0 text-center">
            <DialogTitle className="font-sans text-xl font-bold text-foreground">Baixe a app SLN CAF</DialogTitle>
            <DialogDescription className="max-w-[320px] text-[13px] leading-relaxed">
              Instale no seu dispositivo e lance notas mais depressa, mesmo sem internet.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex flex-col gap-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          {steps ? (
            <ol className="flex flex-col gap-2.5" aria-label="Como instalar">
              {steps.map(({ icon: Icon, text }, index) => (
                <li key={index} className="flex items-center gap-3 rounded-lg border bg-card px-3.5 py-3 text-[13px]">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="flex-1 leading-snug">{text}</span>
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                </li>
              ))}
            </ol>
          ) : (
            <ul className="flex flex-col gap-3.5">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-semibold">{title}</span>
                    <span className="text-xs leading-relaxed text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            {steps ? (
              <button
                type="button"
                onClick={installApp.close}
                className="flex h-12 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Entendi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void install()}
                disabled={installing}
                autoFocus
                className={cn(
                  "flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-[0_6px_16px_rgb(27_122_52/0.3)] transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-70",
                )}
              >
                <Download className="size-[18px]" aria-hidden />
                {installing ? "A instalar..." : "Baixar app"}
              </button>
            )}
            <button
              type="button"
              onClick={installApp.close}
              className="flex h-11 w-full items-center justify-center rounded-lg text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Agora não
            </button>
            {!steps && (
              <p className="text-center text-[11px] text-muted-foreground">Gratuita · ocupa pouco espaço · sem loja de apps</p>
            )}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function InstallAppButton({ className }: { className?: string }) {
  const { installed, canPrompt, platform } = useInstallState();
  if (installed || (!canPrompt && platform !== "ios" && platform !== "macos-safari")) return null;

  return (
    <button type="button" onClick={installApp.open} className={className}>
      <Download className="size-4 shrink-0" aria-hidden />
      Baixar a app
    </button>
  );
}
