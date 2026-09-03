'use client';
import { CalendarDays, Mail, Save, UserRound } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import type { User } from '@/src/types';
export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [currency, setCurrency] = useState(user?.preferred_currency ?? 'NPR');
  const update = useMutation({
    mutationFn: async () =>
      (
        await api.patch<User>('/users/me', {
          full_name: fullName,
          preferred_currency: currency,
        })
      ).data,
    onSuccess: (data) => {
      setUser(data);
      toast.success('Profile updated');
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="text-sm font-medium text-primary">Account preferences</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update how your identity and currency appear throughout Smart Budget.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Personal details</CardTitle>
          <CardDescription>
            Your email is the permanent sign-in identifier for this MVP.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <div className="relative">
                <UserRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Preferred currency</Label>
              <select
                className="h-8 w-full rounded-lg border bg-background px-3 text-sm"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="NPR">NPR — Nepalese Rupee</option>
                <option value="USD">USD — US Dollar</option>
                <option value="INR">INR — Indian Rupee</option>
                <option value="EUR">EUR — Euro</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 rounded-xl bg-muted/50 p-4 text-sm sm:grid-cols-2">
            <p className="flex items-center gap-2 text-muted-foreground">
              <Mail className="size-4" />
              <span>
                <strong className="block text-foreground">Email</strong>
                {user?.email}
              </span>
            </p>
            <p className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="size-4" />
              <span>
                <strong className="block text-foreground">Member since</strong>
                {user ? new Date(user.created_at).toLocaleDateString() : '—'}
              </span>
            </p>
          </div>
          <div className="flex justify-end">
            <Button
              onClick={() => update.mutate()}
              disabled={
                fullName.trim().length < 2 ||
                currency.length !== 3 ||
                update.isPending
              }
            >
              <Save data-icon="inline-start" />
              {update.isPending ? 'Saving…' : 'Save profile'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
