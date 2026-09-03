'use client';
import { Download } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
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
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { ErrorState, LoadingState } from '@/src/components/shared/PageState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import { formatCurrency } from '@/src/lib/formatters';
import type { Breakdown, Trend } from '@/src/types';
const config = {
  income: { label: 'Income', color: 'var(--chart-1)' },
  expenses: { label: 'Expenses', color: 'var(--chart-2)' },
} satisfies ChartConfig;
export function ReportsPage() {
  const now = new Date();
  const [dateFrom, setDateFrom] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10),
  );
  const [dateTo, setDateTo] = useState(now.toISOString().slice(0, 10));
  const { user } = useAuth();
  const breakdown = useQuery({
    queryKey: ['breakdown', dateFrom, dateTo],
    queryFn: async () =>
      (
        await api.get<Breakdown[]>('/reports/category-breakdown', {
          params: { date_from: dateFrom, date_to: dateTo },
        })
      ).data,
  });
  const trend = useQuery({
    queryKey: ['trend'],
    queryFn: async () =>
      (
        await api.get<Trend[]>('/reports/monthly-trend', {
          params: { months: 6 },
        })
      ).data,
  });
  async function downloadCsv() {
    try {
      const response = await api.get('/reports/export.csv', {
        params: { date_from: dateFrom, date_to: dateTo },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `smart-budget-${dateFrom}-${dateTo}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  }
  if (breakdown.isLoading || trend.isLoading) return <LoadingState rows={6} />;
  if (breakdown.isError || trend.isError)
    return (
      <ErrorState
        message="Reports could not be loaded."
        retry={() => {
          breakdown.refetch();
          trend.refetch();
        }}
      />
    );
  const totalExpenses =
    breakdown.data?.reduce((sum, item) => sum + Number(item.total), 0) ?? 0;
  const latest = trend.data?.at(-1);
  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Financial analysis</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Explore real totals, category patterns, and downloadable records.
          </p>
        </div>
        <Button variant="outline" onClick={downloadCsv}>
          <Download data-icon="inline-start" />
          Export CSV
        </Button>
      </header>
      <Card>
        <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input
              type="date"
              value={dateFrom}
              max={dateTo}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
      <section className="grid gap-4 sm:grid-cols-3">
        <Summary
          label="Selected expenses"
          value={formatCurrency(totalExpenses, user?.preferred_currency)}
        />
        <Summary
          label="Latest monthly income"
          value={formatCurrency(latest?.income ?? 0, user?.preferred_currency)}
        />
        <Summary
          label="Latest monthly balance"
          value={formatCurrency(latest?.balance ?? 0, user?.preferred_currency)}
        />
      </section>
      <section className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category breakdown</CardTitle>
            <CardDescription>
              Expenses within the selected dates
            </CardDescription>
          </CardHeader>
          <CardContent>
            {breakdown.data?.length ? (
              <ChartContainer
                config={{ total: { label: 'Spent' } }}
                className="h-[300px] w-full aspect-auto"
              >
                <PieChart>
                  <Pie
                    data={breakdown.data.map((item) => ({
                      ...item,
                      total: Number(item.total),
                    }))}
                    dataKey="total"
                    nameKey="category_name"
                    outerRadius={100}
                  >
                    {breakdown.data.map((item) => (
                      <Cell key={item.category_id} fill={item.color} />
                    ))}
                  </Pie>
                  <ChartTooltip
                    content={<ChartTooltipContent nameKey="category_name" />}
                  />
                </PieChart>
              </ChartContainer>
            ) : (
              <p className="py-28 text-center text-sm text-muted-foreground">
                No expenses in this date range.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Six-month trend</CardTitle>
            <CardDescription>Income versus expenses</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={config}
              className="h-[300px] w-full aspect-auto"
            >
              <BarChart
                data={trend.data?.map((item) => ({
                  ...item,
                  income: Number(item.income),
                  expenses: Number(item.expenses),
                  month: new Date(`${item.month}T00:00:00`).toLocaleDateString(
                    'en',
                    { month: 'short' },
                  ),
                }))}
              >
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis
                  tickFormatter={(v) => `${v / 1000}k`}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="income"
                  fill="var(--color-income)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  fill="var(--color-expenses)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
function Summary({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
