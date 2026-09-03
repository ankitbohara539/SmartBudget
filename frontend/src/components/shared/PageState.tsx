import { AlertCircle, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-10 text-center">
        <AlertCircle className="mb-3 size-8 text-destructive" />
        <h2 className="font-semibold">We couldn’t load this</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
        {retry && (
          <Button className="mt-4" variant="outline" onClick={retry}>
            Try again
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-muted">
          <Inbox className="size-5 text-muted-foreground" />
        </span>
        <h2 className="mt-4 font-semibold">{title}</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
        {action && <div className="mt-4">{action}</div>}
      </CardContent>
    </Card>
  );
}
