'use client';

import { FilePlus2, LayoutDashboard, Library, UserCog, Sparkles } from 'lucide-react';
import { AuthProvider, RequireAuth } from '@/components/auth';
import { PanelShell } from '@/components/PanelShell';

const nav = [
  { href: '/teacher', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/teacher/exams', label: 'My exams', icon: Library },
  { href: '/teacher/new', label: 'Create exam', icon: FilePlus2 },
  { href: '/teacher/account', label: 'Account', icon: UserCog },
];

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider portal="teacher">
      <RequireAuth>
        <PanelShell nav={nav} cta={{ href: '/teacher/new', title: 'Create a new exam', text: 'Quiz, written or coding contest, ready in minutes.', icon: Sparkles }}>{children}</PanelShell>
      </RequireAuth>
    </AuthProvider>
  );
}
