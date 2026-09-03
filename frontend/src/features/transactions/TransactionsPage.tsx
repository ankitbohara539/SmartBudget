'use client';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/src/components/shared/PageState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { api, apiErrorMessage } from '@/src/lib/api/client';
import { formatCurrency, formatDate } from '@/src/lib/formatters';
import type { Pagination, Transaction } from '@/src/types';
export function TransactionsPage() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['transactions', search, type, page],
    queryFn: async () =>
      (
        await api.get<Pagination<Transaction>>('/transactions', {
          params: {
            search: search || undefined,
            type: type || undefined,
            page,
            page_size: 20,
          },
        })
      ).data,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/transactions/${id}`),
    onSuccess: () => {
      toast.success('Transaction deleted');
      client.invalidateQueries({ queryKey: ['transactions'] });
      client.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  function confirmDelete(id: string) {
    if (
      window.confirm(
        'Delete this transaction? It will be removed from totals and reports.',
      )
    )
      remove.mutate(id);
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-primary">Money journal</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search, filter, correct, or remove your income and expenses.
          </p>
        </div>
        <Button nativeButton={false} render={<Link to="/transactions/new" />}>
          <Plus data-icon="inline-start" />
          Add transaction
        </Button>
      </header>
      <Card>
        <CardContent className="grid gap-3 pt-4 sm:grid-cols-[1fr_180px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search transactions"
              placeholder="Search merchant or description"
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label="Filter by type"
            className="h-8 rounded-lg border bg-background px-3 text-sm"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="EXPENSE">Expenses</option>
            <option value="INCOME">Income</option>
          </select>
        </CardContent>
      </Card>
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          message={apiErrorMessage(query.error)}
          retry={() => query.refetch()}
        />
      ) : !query.data?.items.length ? (
        <EmptyState
          title="No matching transactions"
          description="Try another filter or record a new income or expense."
          action={
            <Button
              nativeButton={false}
              render={<Link to="/transactions/new" />}
            >
              Add transaction
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {query.data.pagination.total_items} transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Merchant</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Category
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">Source</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-muted-foreground">
                      {formatDate(item.transaction_date)}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">
                        {item.merchant || 'No merchant'}
                      </p>
                      <p className="max-w-48 truncate text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {item.category.name}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                      {item.categorization_source}
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium ${item.type === 'INCOME' ? 'text-emerald-600' : ''}`}
                    >
                      {item.type === 'INCOME' ? '+' : '−'}
                      {formatCurrency(item.amount, user?.preferred_currency)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Edit transaction"
                          nativeButton={false}
                          render={<Link to={`/transactions/${item.id}/edit`} />}
                        >
                          <Edit3 />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Delete transaction"
                          onClick={() => confirmDelete(item.id)}
                          disabled={remove.isPending}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {query.data.pagination.page} of{' '}
                {Math.max(1, query.data.pagination.total_pages)}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= query.data.pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
