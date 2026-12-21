'use client';

import { History, KeyRound, LayoutDashboard, UserCog, Rocket } from 'lucide-react';
import { AuthProvider, RequireAuth } from '@/components/auth';
import { PanelShell } from '@/components/PanelShell';

const nav = [
  { href: '/student', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/student/join', label: 'Join an exam', icon: KeyRound },
  { href: '/student/history', label: 'My results', icon: History },
  { href: '/student/account', label: 'Account', icon: UserCog },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider portal="student">
      <RequireAuth>
        <PanelShell nav={nav} cta={{ href: '/student/join', title: 'Have an access code?', text: 'Join your next exam in one click.', icon: Rocket }}>{children}</PanelShell>
      </RequireAuth>
    </AuthProvider>
  );
}
