'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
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
import { Textarea } from '@/components/ui/textarea';
import { ErrorState, LoadingState } from '@/src/components/shared/PageState';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import type { Category, Transaction } from '@/src/types';

export const transactionSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z
    .string()
    .refine(
      (value) => Number(value) > 0 && Number(value) <= 999999999999.99,
      'Amount must be greater than zero',
    ),
  transaction_date: z.string().min(1, 'Choose a date'),
  category_id: z.string().optional(),
  merchant: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
});
type Values = z.infer<typeof transactionSchema>;
export function TransactionFormPage() {
  const { transactionId } = useParams();
  const editing = Boolean(transactionId);
  const navigate = useNavigate();
  const client = useQueryClient();
  const existing = useQuery({
    queryKey: ['transaction', transactionId],
    enabled: editing,
    queryFn: async () =>
      (await api.get<Transaction>(`/transactions/${transactionId}`)).data,
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<Category[]>('/categories')).data,
  });
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: 'EXPENSE',
      amount: '',
      transaction_date: new Date().toISOString().slice(0, 10),
      category_id: '',
      merchant: '',
      description: '',
    },
  });
  useEffect(() => {
    if (existing.data)
      reset({
        type: existing.data.type,
        amount: String(existing.data.amount),
        transaction_date: existing.data.transaction_date,
        category_id: existing.data.category.id,
        merchant: existing.data.merchant ?? '',
        description: existing.data.description ?? '',
      });
  }, [existing.data, reset]);
  const selectedType = watch('type');
  const save = useMutation({
    mutationFn: async (values: Values) => {
      const payload = {
        ...values,
        category_id: values.category_id || null,
        merchant: values.merchant || null,
        description: values.description || null,
      };
      return editing
        ? api.patch(`/transactions/${transactionId}`, payload)
        : api.post('/transactions', payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Transaction updated' : 'Transaction added');
      client.invalidateQueries({ queryKey: ['transactions'] });
      client.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/transactions');
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  if (existing.isLoading || categories.isLoading) return <LoadingState />;
  if (existing.isError || categories.isError)
    return <ErrorState message="The transaction form could not be loaded." />;
  const matching =
    categories.data?.filter((item) => item.type === selectedType) ?? [];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link to="/transactions" />}
        >
          <ArrowLeft data-icon="inline-start" />
          Transactions
        </Button>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          {editing ? 'Edit transaction' : 'Add transaction'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Amounts are stored precisely and included in your reports immediately.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Transaction details</CardTitle>
          <CardDescription>
            Leave category blank and Smart Budget will suggest one from the
            merchant and description.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((values) => save.mutate(values))}
            className="grid gap-5 sm:grid-cols-2"
          >
            <Field label="Type" error={errors.type?.message}>
              <select
                className="h-8 w-full rounded-lg border bg-background px-3 text-sm"
                {...register('type')}
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </Field>
            <Field label="Amount" error={errors.amount?.message}>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                {...register('amount')}
              />
            </Field>
            <Field label="Date" error={errors.transaction_date?.message}>
              <Input type="date" {...register('transaction_date')} />
            </Field>
            <Field label="Category" error={errors.category_id?.message}>
              <select
                className="h-8 w-full rounded-lg border bg-background px-3 text-sm"
                {...register('category_id')}
              >
                <option value="">Suggest automatically</option>
                {matching.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.is_system ? '' : ' (custom)'}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Merchant" error={errors.merchant?.message}>
              <Input placeholder="e.g. WorldLink" {...register('merchant')} />
            </Field>
            <div className="hidden sm:block" />
            <div className="sm:col-span-2">
              <Field label="Description" error={errors.description?.message}>
                <Textarea
                  rows={4}
                  placeholder="What was this for?"
                  {...register('description')}
                />
              </Field>
            </div>
            <div className="sm:col-span-2 flex items-center justify-between gap-4 border-t pt-5">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="size-4" />
                Rule suggestions are deterministic and can always be corrected.
              </p>
              <Button type="submit" disabled={isSubmitting || save.isPending}>
                {save.isPending
                  ? 'Saving…'
                  : editing
                    ? 'Save changes'
                    : 'Add transaction'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
