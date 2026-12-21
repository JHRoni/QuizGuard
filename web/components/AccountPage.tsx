'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from './auth';
import { useToast } from './toast';
import { Alert, Avatar, Button, Card, CardHeader, Field, Input, PageHeader } from './ui';

export function AccountPage() {
  const { user, portal } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (form.newPassword !== form.confirm) return setError('The new passwords do not match.');
    setSaving(true);
    try {
      await api(`/auth/${portal}/password`, { method: 'PATCH', body: { currentPassword: form.currentPassword, newPassword: form.newPassword } });
      toast('Password updated');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Account" subtitle="Your profile and password." />
      <Card className="mb-6 flex items-center gap-4 p-5">
        <Avatar name={user!.name} className="h-14 w-14 text-base" />
        <div>
          <p className="text-lg font-semibold text-slate-900">{user!.name}</p>
          <p className="text-sm text-slate-500">ID: <span className="font-mono">{user!.loginId}</span>{user!.email ? ` · ${user!.email}` : ''}</p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Change password" icon={<KeyRound className="h-4 w-4" />} />
        <form onSubmit={submit} className="space-y-4 p-5">
          <Field label="Current password"><Input type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required /></Field>
          <Field label="New password" hint="At least 8 characters."><Input type="password" minLength={8} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required /></Field>
          <Field label="Confirm new password"><Input type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required /></Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" loading={saving}>Update password</Button>
        </form>
      </Card>
    </div>
  );
}
