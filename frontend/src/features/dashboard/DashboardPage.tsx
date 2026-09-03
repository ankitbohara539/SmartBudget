'use client';
import {
  ArrowDownRight,
  ArrowUpRight,
  CircleDollarSign,
  Plus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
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
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ErrorState, LoadingState } from '@/src/components/shared/PageState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import { formatCurrency, formatDate } from '@/src/lib/formatters';
import type { Dashboard } from '@/src/types';
const chartConfig = {
  income: { label: 'Income', color: 'var(--chart-1)' },
  expenses: { label: 'Expenses', color: 'var(--chart-2)' },
} satisfies ChartConfig;
export function DashboardPage() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get<Dashboard>('/dashboard/summary')).data,
  });
  if (query.isLoading) return <LoadingState rows={7} />;
  if (query.isError || !query.data)
    return (
      <ErrorState
        message={apiErrorMessage(query.error)}
        retry={() => query.refetch()}
      />
    );
  const data = query.data;
  const currency = user?.preferred_currency ?? 'NPR';
  const overall = data.budgets.find((item) => !item.category);
  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Financial overview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Your money, clearly understood.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live totals from your financial records for this month.
          </p>
        </div>
        <Button nativeButton={false} render={<Link to="/transactions/new" />}>
          <Plus data-icon="inline-start" />
          Add transaction
        </Button>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          title="Income"
          value={formatCurrency(data.income, currency)}
          icon={<ArrowDownRight className="text-emerald-600" />}
          note="Money received this month"
        />
        <Metric
          title="Expenses"
          value={formatCurrency(data.expenses, currency)}
          icon={<ArrowUpRight className="text-amber-600" />}
          note="Money spent this month"
        />
        <Metric
          title="Balance"
          value={formatCurrency(data.balance, currency)}
          icon={<CircleDollarSign className="text-primary" />}
          note="Income minus expenses"
        />
        <Card
          className={
            overall?.status === 'EXCEEDED'
              ? 'border-destructive/40'
              : overall?.status === 'WARNING'
                ? 'border-amber-300'
                : ''
          }
        >
          <CardHeader>
            <CardDescription>Monthly budget</CardDescription>
            <CardAction>
              <Target className="size-5" />
            </CardAction>
            <CardTitle className="text-2xl">
              {overall ? formatCurrency(overall.spent, currency) : 'Not set'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overall ? (
              <>
                <div className="mb-2 flex justify-between text-xs">
                  <span>
                    {Number(overall.utilization_percentage).toFixed(0)}% used
                  </span>
                  <span className="text-muted-foreground">
                    of {formatCurrency(overall.limit_amount, currency)}
                  </span>
                </div>
                <Progress
                  value={Math.min(100, Number(overall.utilization_percentage))}
                />
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link to="/budgets" />}
              >
                Set a budget
              </Button>
            )}
          </CardContent>
        </Card>
      </section>
      <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Income and spending</CardTitle>
            <CardDescription>
              Actual totals for the last six months
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.monthly_trend.length ? (
              <ChartContainer
                config={chartConfig}
                className="h-[280px] w-full aspect-auto"
              >
                <BarChart
                  data={data.monthly_trend.map((item) => ({
                    ...item,
                    income: Number(item.income),
                    expenses: Number(item.expenses),
                    month: new Date(
                      `${item.month}T00:00:00`,
                    ).toLocaleDateString('en', { month: 'short' }),
                  }))}
                  accessibilityLayer
                >
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} />
                  <YAxis
                    tickFormatter={(v) => `${v / 1000}k`}
                    tickLine={false}
                    axisLine={false}
                    width={42}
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
            ) : (
              <p className="py-20 text-center text-sm text-muted-foreground">
                Add transactions to see your trend.
              </p>
            )}
          </CardContent>
        </Card>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="bg-primary text-primary-foreground">
            <CardHeader>
              <CardDescription className="text-primary-foreground/65">
                Next month’s estimate
              </CardDescription>
              <CardAction>
                <TrendingUp className="size-5" />
              </CardAction>
              <CardTitle className="text-3xl">
                {data.prediction.available && data.prediction.predicted_expense
                  ? formatCurrency(data.prediction.predicted_expense, currency)
                  : 'Not enough history'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-primary-foreground/70">
                {data.prediction.available
                  ? data.prediction.disclaimer
                  : `Add expense history across at least 4 months. Current history: ${data.prediction.trained_rows} month(s).`}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Expense mix</CardTitle>
              <CardDescription>Where this month’s money went</CardDescription>
            </CardHeader>
            <CardContent>
              {data.category_breakdown.length ? (
                <ChartContainer
                  config={{ total: { label: 'Spent' } }}
                  className="h-[190px] w-full aspect-auto"
                >
                  <PieChart>
                    <Pie
                      data={data.category_breakdown.map((item) => ({
                        ...item,
                        total: Number(item.total),
                      }))}
                      dataKey="total"
                      nameKey="category_name"
                      innerRadius={45}
                      outerRadius={76}
                    >
                      {data.category_breakdown.map((item) => (
                        <Cell key={item.category_id} fill={item.color} />
                      ))}
                    </Pie>
                    <ChartTooltip
                      content={<ChartTooltipContent nameKey="category_name" />}
                    />
                  </PieChart>
                </ChartContainer>
              ) : (
                <p className="py-14 text-center text-sm text-muted-foreground">
                  No expense data this month.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
      <Card>
        <CardHeader>
          <CardTitle>Recent transactions</CardTitle>
          <CardDescription>Your latest account activity</CardDescription>
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link to="/transactions" />}
            >
              View all
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {data.recent_transactions.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Merchant</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Category
                  </TableHead>
                  <TableHead className="hidden md:table-cell">Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recent_transactions.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      {item.merchant ||
                        item.description ||
                        'Untitled transaction'}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {item.category.name}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {formatDate(item.transaction_date)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium ${item.type === 'INCOME' ? 'text-emerald-600' : ''}`}
                    >
                      {item.type === 'INCOME' ? '+' : '−'}
                      {formatCurrency(item.amount, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No transactions yet. Add your first one to begin.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
function Metric({
  title,
  value,
  note,
  icon,
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardAction>{icon}</CardAction>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
