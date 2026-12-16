import { Suspense } from "react";

import { GradesTabs } from "./_components/grades-tabs";

export default function GradeEntryPage() {
  return (
    <Suspense fallback={null}>
      <GradesTabs />
    </Suspense>
  );
}
