import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
}));

vi.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => auth,
}));

import { AuthPage } from '@/src/features/auth/AuthPage';

function renderAuthPage(mode: 'login' | 'register') {
  return render(
    <MemoryRouter initialEntries={[`/${mode}`]}>
      <Routes>
        <Route path={`/${mode}`} element={<AuthPage mode={mode} />} />
        <Route path="/dashboard" element={<p>Dashboard loaded</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('authentication forms', () => {
  afterEach(cleanup);

  beforeEach(() => {
    auth.login.mockReset().mockResolvedValue(undefined);
    auth.register.mockReset().mockResolvedValue(undefined);
  });

  it('submits normalized login credentials and navigates', async () => {
    const user = userEvent.setup();
    renderAuthPage('login');

    await user.type(screen.getByLabelText('Email address'), ' Demo@Example.com ');
    await user.type(screen.getByLabelText('Password'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(auth.login).toHaveBeenCalledWith(
      'Demo@Example.com',
      'StrongPass123',
    );
    expect(await screen.findByText('Dashboard loaded')).toBeInTheDocument();
  });

  it('submits registration details and navigates', async () => {
    const user = userEvent.setup();
    renderAuthPage('register');

    await user.type(screen.getByLabelText('Full name'), 'New User');
    await user.type(screen.getByLabelText('Email address'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(auth.register).toHaveBeenCalledWith(
      'New User',
      'new@example.com',
      'StrongPass123',
    );
    expect(await screen.findByText('Dashboard loaded')).toBeInTheDocument();
  });
});
