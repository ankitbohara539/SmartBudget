import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/src/components/shared/PageState';
describe('server-state feedback', () => {
  it('renders loading, empty, and error states accessibly', () => {
    const { rerender } = render(<LoadingState rows={2} />);
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    rerender(
      <EmptyState title="Nothing here" description="Add your first item" />,
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    rerender(<ErrorState message="Network unavailable" />);
    expect(screen.getByText('Network unavailable')).toBeInTheDocument();
  });
});
