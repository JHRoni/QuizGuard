'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { Button, Card, Input, PageHeader } from '@/components/ui';

export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  function go(e: FormEvent) {
    e.preventDefault();
    if (code.trim()) router.push(`/student/join/${encodeURIComponent(code.trim().toUpperCase())}`);
  }
  return (
    <div className="mx-auto max-w-lg animate-fade-up pt-8">
      <PageHeader title="Join an exam" subtitle="Your teacher shares a short access code." />
      <Card className="p-6">
        <form onSubmit={go} className="space-y-4">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-500 text-white shadow-glow">
            <KeyRound className="h-6 w-6" />
          </div>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ACCESS CODE" autoFocus
            className="h-14 text-center font-mono text-2xl font-bold tracking-[0.3em]" />
          <Button type="submit" size="lg" className="w-full">Find exam <ArrowRight className="h-4 w-4" /></Button>
        </form>
      </Card>
    </div>
  );
}
