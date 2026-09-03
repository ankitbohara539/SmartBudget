import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
export function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Compass />
        </span>
        <p className="mt-5 text-sm font-medium text-primary">404</p>
        <h1 className="mt-1 text-3xl font-semibold">
          This page wandered off budget.
        </h1>
        <p className="mt-2 text-muted-foreground">
          The page you’re looking for does not exist.
        </p>
        <Button
          className="mt-6"
          nativeButton={false}
          render={<Link to="/dashboard" />}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to dashboard
        </Button>
      </div>
    </main>
  );
}
