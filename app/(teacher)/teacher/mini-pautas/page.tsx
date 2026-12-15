import { Suspense } from "react";

import { TeacherMiniPautas } from "./_components/teacher-mini-pautas";

export default function TeacherMiniPautasPage() {
  return (
    <Suspense fallback={null}>
      <TeacherMiniPautas />
    </Suspense>
  );
}
