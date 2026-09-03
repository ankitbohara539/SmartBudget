'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  WalletCards,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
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
import { apiErrorMessage } from '@/src/lib/api/client';

export const authSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(10, 'Use at least 10 characters')
    .regex(/[A-Za-z]/, 'Include a letter')
    .regex(/[0-9]/, 'Include a number'),
});
const registerSchema = authSchema.extend({
  fullName: z.string().trim().min(2, 'Enter your full name'),
});
type FormValues = z.infer<typeof authSchema>;
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(mode === 'register' ? registerSchema : authSchema),
    defaultValues: { email: '', password: '', fullName: '' },
  });
  async function submit(values: FormValues) {
    setServerError('');
    try {
      if (mode === 'login') await login(values.email, values.password);
      else
        await createAccount(
          values.fullName ?? '',
          values.email,
          values.password,
        );
      navigate('/dashboard');
    } catch (error) {
      setServerError(apiErrorMessage(error));
    }
  }
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
      <section className="hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-white/10">
            <WalletCards />
          </span>
          <span className="font-semibold">Smart Budget Tracker</span>
        </div>
        <div className="max-w-xl">
          <p className="text-sm font-medium text-primary-foreground/60">
            Your private financial control room
          </p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight">
            Make every rupee understandable — and every month more intentional.
          </h1>
          <div className="mt-8 space-y-3 text-sm text-primary-foreground/75">
            {[
              'Private records with account-level ownership',
              'Explainable category suggestions',
              'Honest forecasts from your own history',
            ].map((item) => (
              <p key={item} className="flex items-center gap-2">
                <CheckCircle2 className="size-4" />
                {item}
              </p>
            ))}
          </div>
        </div>
        <p className="text-xs text-primary-foreground/50">
          Built as a production-minded BIT capstone project.
        </p>
      </section>
      <section className="grid place-items-center p-5 sm:p-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck />
            </div>
            <CardTitle className="text-2xl">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </CardTitle>
            <CardDescription>
              {mode === 'login'
                ? 'Sign in to see your actual financial picture.'
                : 'Start tracking income, spending, and monthly budgets.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              noValidate
              onSubmit={handleSubmit(submit)}
            >
              {mode === 'register' && (
                <Field
                  label="Full name"
                  htmlFor="full-name"
                  error={errors.fullName?.message}
                >
                  <Input
                    id="full-name"
                    autoComplete="name"
                    {...register('fullName')}
                  />
                </Field>
              )}
              <Field
                label="Email address"
                htmlFor="email"
                error={errors.email?.message}
              >
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                />
              </Field>
              <Field
                label="Password"
                htmlFor="password"
                error={errors.password?.message}
              >
                <Input
                  id="password"
                  type="password"
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  {...register('password')}
                />
              </Field>
              {serverError && (
                <p
                  role="alert"
                  className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {serverError}
                </p>
              )}
              <Button
                className="w-full"
                size="lg"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === 'login'
                ? 'New to Smart Budget?'
                : 'Already have an account?'}{' '}
              <Link
                className="font-medium text-primary hover:underline"
                to={mode === 'login' ? '/register' : '/login'}
              >
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
