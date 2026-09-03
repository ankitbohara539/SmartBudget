'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/src/features/auth/AuthProvider';
import { AppLayout } from '@/src/components/layout/AppLayout';
import { AuthPage } from '@/src/features/auth/AuthPage';
import { DashboardPage } from '@/src/features/dashboard/DashboardPage';
import { TransactionsPage } from '@/src/features/transactions/TransactionsPage';
import { TransactionFormPage } from '@/src/features/transactions/TransactionFormPage';
import { BudgetsPage } from '@/src/features/budgets/BudgetsPage';
import { ReportsPage } from '@/src/features/reports/ReportsPage';
import { ProfilePage } from '@/src/features/profile/ProfilePage';
import { NotFoundPage } from '@/src/routes/NotFoundPage';
export function SmartBudgetApp() {
  const isClient = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
      }),
  );
  if (!isClient) return <SessionLoading />;
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </QueryClientProvider>
  );
}
function SessionLoading() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="text-center">
        <div className="mx-auto size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="mt-3 text-sm text-muted-foreground">
          Restoring your secure session…
        </p>
      </div>
    </div>
  );
}
function AppRoutes() {
  const { user, restoring } = useAuth();
  if (restoring)
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="text-center">
          <div className="mx-auto size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="mt-3 text-sm text-muted-foreground">
            Restoring your secure session…
          </p>
        </div>
      </div>
    );
  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <AuthPage mode="login" />
          )
        }
      />
      <Route
        path="/register"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <AuthPage mode="register" />
          )
        }
      />
      <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/transactions/new" element={<TransactionFormPage />} />
        <Route
          path="/transactions/:transactionId/edit"
          element={<TransactionFormPage />}
        />
        <Route path="/budgets" element={<BudgetsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route
        path="/"
        element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
