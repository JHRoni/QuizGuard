'use client';

import { History } from 'lucide-react';
import { Card, EmptyState, PageHeader, PageLoader } from '@/components/ui';
import { AttemptList, type StudentAttempt } from '@/components/student/AttemptList';
import { useApi } from '@/lib/useApi';

export default function HistoryPage() {
  const { data } = useApi<StudentAttempt[]>('/student/dashboard');
  if (!data) return <PageLoader />;
  return (
    <div className="animate-fade-up">
      <PageHeader title="My results" subtitle="Every exam you have taken." />
      <Card>
        {data.length === 0 ? <EmptyState icon={<History className="h-6 w-6" />} title="Nothing here yet" /> : <AttemptList attempts={data} />}
      </Card>
    </div>
  );
}
