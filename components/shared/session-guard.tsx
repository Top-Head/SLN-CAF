"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/hooks/auth/use-auth";
import { authStore } from "@/stores/use-auth.store";

const CHECK_MS = 60_000;

/** Só mostra a área privada com sessão iniciada; quando a sessão termina, volta ao login. */
export function SessionGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, status, endedBy } = useAuth();
  const authenticated = status === "authenticated";

  useEffect(() => {
    if (!hydrated || authenticated) return;
    if (endedBy === "logout") router.replace("/login");
    // Navegação completa, para não ficarem em memória dados da sessão anterior.
    else window.location.replace(endedBy === "expired" ? "/login?motivo=expirada" : "/login");
  }, [hydrated, authenticated, endedBy, router]);

  useEffect(() => {
    if (!authenticated) return;
    const check = () => {
      if (document.visibilityState === "visible") void authStore.verifySession();
    };
    check();
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [authenticated]);

  const ready = hydrated && authenticated;

  return (
    <>
      {!ready && (
        <div role="status" className="flex min-h-dvh w-full items-center justify-center">
          <Loader2 aria-hidden className="size-6 animate-spin text-primary" />
          <span className="sr-only">A verificar a sessão...</span>
        </div>
      )}
      {/* Antes de ler a sessão a página já existe, mas escondida, para o Next a poder pré-renderizar. */}
      {(ready || !hydrated) && <div className={ready ? "contents" : "hidden"}>{children}</div>}
    </>
  );
}
