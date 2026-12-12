import { Suspense } from "react";

import { GradesTabs } from "./_components/grades-tabs";

export default function GradeEntryPage() {
  // Conteúdo 100% do cliente (IndexedDB/API): não há nada útil a pré-renderizar.
  return (
    <Suspense fallback={null}>
      <GradesTabs />
    </Suspense>
  );
}
