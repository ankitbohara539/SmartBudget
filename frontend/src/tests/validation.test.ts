import { describe, expect, it } from 'vitest';
import { authSchema } from '@/src/features/auth/AuthPage';
import { transactionSchema } from '@/src/features/transactions/TransactionFormPage';
describe('form validation', () => {
  it('rejects malformed authentication data', () => {
    expect(
      authSchema.safeParse({ email: 'bad', password: 'short' }).success,
    ).toBe(false);
    expect(
      authSchema.safeParse({
        email: 'user@example.com',
        password: 'StrongPass123',
      }).success,
    ).toBe(true);
  });
  it('requires a positive transaction amount and valid date', () => {
    expect(
      transactionSchema.safeParse({
        type: 'EXPENSE',
        amount: '0',
        transaction_date: '',
      }).success,
    ).toBe(false);
    expect(
      transactionSchema.safeParse({
        type: 'EXPENSE',
        amount: '25.50',
        transaction_date: '2026-09-01',
      }).success,
    ).toBe(true);
  });
});
