import { Suspense } from "react";

import { AdminMiniPautas } from "./_components/admin-mini-pautas";

export default function AdminMiniPautasPage() {
  return (
    <Suspense fallback={null}>
      <AdminMiniPautas />
    </Suspense>
  );
}
