'use client';

import { AuthProvider, RequireAuth } from '@/components/auth';
import { ExamRoom } from '@/components/exam/ExamRoom';

export default function ExamPage() {
  return (
    <AuthProvider portal="student">
      <RequireAuth>
        <ExamRoom />
      </RequireAuth>
    </AuthProvider>
  );
}
