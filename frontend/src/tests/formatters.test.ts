import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDate } from '@/src/lib/formatters';
describe('financial formatters', () => {
  it('formats money using the selected currency', () => {
    expect(formatCurrency(1250, 'NPR')).toContain('1,250');
    expect(formatCurrency(1250, 'USD')).toContain('$');
  });
  it('formats ISO dates for people', () => {
    expect(formatDate('2026-09-01')).toContain('2026');
  });
});
