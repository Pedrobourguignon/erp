import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RequireTenantModule } from './require-tenant-module';

const state = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/hooks/use-tenant-module', () => ({ useTenantModule: () => state.value }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const page = (value: Record<string, unknown>) => {
  state.value = { enabled: false, isLoading: false, isError: false, refetch: vi.fn(), ...value };
  return render(
    <RequireTenantModule module="cashback">
      <p>conteúdo</p>
    </RequireTenantModule>,
  );
};

describe('RequireTenantModule', () => {
  it('opens the page for a company that has the module', () => {
    page({ enabled: true });
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
  });

  it('is an ordinary "not found" for a company without it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => page({})).toThrow('NEXT_NOT_FOUND');
  });

  it('waits while the company loads and does not deny on a failed request', () => {
    page({ isLoading: true });
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument();
    page({ isError: true });
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
