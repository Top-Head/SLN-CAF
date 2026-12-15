import { Suspense } from "react";

import { AdminMiniPautas } from "./_components/admin-mini-pautas";

export default function AdminMiniPautasPage() {
  // Conteúdo 100% do cliente (API): não há nada útil a pré-renderizar.
  return (
    <Suspense fallback={null}>
      <AdminMiniPautas />
    </Suspense>
  );
}
