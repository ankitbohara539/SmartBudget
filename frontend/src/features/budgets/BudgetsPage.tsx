'use client';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { Progress } from '@/components/ui/progress';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/src/components/shared/PageState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import { formatCurrency } from '@/src/lib/formatters';
import type { Budget, Category } from '@/src/types';
export function BudgetsPage() {
  const month = new Date().toISOString().slice(0, 7) + '-01';
  const [limit, setLimit] = useState('');
  const [threshold, setThreshold] = useState('80');
  const [categoryId, setCategoryId] = useState('');
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['budgets', month],
    queryFn: async () =>
      (await api.get<Budget[]>('/budgets', { params: { month } })).data,
  });
  const categories = useQuery({
    queryKey: ['categories', 'EXPENSE'],
    queryFn: async () =>
      (
        await api.get<Category[]>('/categories', {
          params: { type: 'EXPENSE' },
        })
      ).data,
  });
  const save = useMutation({
    mutationFn: () =>
      api.put(`/budgets/${month}`, {
        budgets: [
          {
            category_id: categoryId || null,
            limit_amount: limit,
            alert_threshold_percentage: Number(threshold),
          },
        ],
      }),
    onSuccess: () => {
      toast.success('Budget saved');
      setLimit('');
      setCategoryId('');
      client.invalidateQueries({ queryKey: ['budgets'] });
      client.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/budgets/${id}`),
    onSuccess: () => {
      toast.success('Budget removed');
      client.invalidateQueries({ queryKey: ['budgets'] });
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-primary">Monthly guardrails</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Budgets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set one overall limit or focused limits for expense categories.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Add or update a budget</CardTitle>
          <CardDescription>
            Saving the same category again updates its current-month limit.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <select
              className="h-8 w-full rounded-lg border bg-background px-3 text-sm"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Overall monthly budget</option>
              {categories.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Limit amount</Label>
            <Input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="70000"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Alert at (%)</Label>
            <Input
              type="number"
              min="1"
              max="100"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
          </div>
          <Button
            disabled={!limit || Number(limit) <= 0 || save.isPending}
            onClick={() => save.mutate()}
          >
            <Plus data-icon="inline-start" />
            {save.isPending ? 'Saving…' : 'Save budget'}
          </Button>
        </CardContent>
      </Card>
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={apiErrorMessage(query.error)}
          retry={() => query.refetch()}
        />
      ) : !query.data?.length ? (
        <EmptyState
          title="No budget for this month"
          description="Set an overall limit to see utilization and proactive warnings."
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data.map((budget) => (
            <Card
              key={budget.id}
              className={
                budget.status === 'EXCEEDED'
                  ? 'border-destructive/50'
                  : budget.status === 'WARNING'
                    ? 'border-amber-300'
                    : ''
              }
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>
                      {budget.category?.name ?? 'Overall budget'}
                    </CardTitle>
                    <CardDescription>
                      {budget.status === 'EXCEEDED'
                        ? 'Limit exceeded'
                        : budget.status === 'WARNING'
                          ? 'Threshold reached'
                          : 'On track'}
                    </CardDescription>
                  </div>
                  {budget.status === 'ON_TRACK' ? (
                    <CheckCircle2 className="size-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle
                      className={`size-5 ${budget.status === 'EXCEEDED' ? 'text-destructive' : 'text-amber-600'}`}
                    />
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">
                  {formatCurrency(budget.spent, user?.preferred_currency)}{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    of{' '}
                    {formatCurrency(
                      budget.limit_amount,
                      user?.preferred_currency,
                    )}
                  </span>
                </p>
                <div className="my-3">
                  <Progress
                    value={Math.min(100, Number(budget.utilization_percentage))}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {Number(budget.utilization_percentage).toFixed(1)}% used ·{' '}
                    {formatCurrency(budget.remaining, user?.preferred_currency)}{' '}
                    left
                  </span>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Delete budget"
                    onClick={() =>
                      window.confirm('Remove this budget?') &&
                      remove.mutate(budget.id)
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}
