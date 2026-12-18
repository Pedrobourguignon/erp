import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CashbackRedeemField, type CashbackFormValues } from './cashback-redeem-field';

const state = vi.hoisted(() => ({
  enabled: true,
  permissions: [] as string[],
  query: {} as Record<string, unknown>,
  asked: [] as string[],
}));
vi.mock('@/hooks/use-tenant-module', () => ({ useTenantModule: () => ({ enabled: state.enabled }) }));
vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ canAll: (list: string[]) => list.every((p) => state.permissions.includes(p)) }),
}));
vi.mock('@/hooks/use-cashback', () => ({
  useCustomerCashback: (id: string) => {
    state.asked.push(id);
    return state.query;
  },
}));

const balance = {
  available: 30, pending: 12, nextReleaseAt: '2026-12-25T03:00:00.000Z',
  nextExpirationAt: null, nextExpirationAmount: 0,
  rules: { minPayableAmount: 50, maxRedeemPercentage: null },
};

function Sale({ customerId = 'c1', productsTotal = 100 }: { customerId?: string; productsTotal?: number }) {
  const { control, watch } = useForm<CashbackFormValues>({
    defaultValues: { customerId: '', cashback: 0, cashbackLimit: 0 },
  });
  return (
    <>
      <CashbackRedeemField control={control} customerId={customerId} productsTotal={productsTotal} />
      <output>{JSON.stringify([watch('cashback'), watch('cashbackLimit')])}</output>
    </>
  );
}

const form = () => JSON.parse(screen.getByRole('status').textContent ?? '[]') as number[];
const field = () => screen.getByLabelText('Usar cashback');

beforeEach(() => {
  state.enabled = true;
  state.permissions = ['cashback:read', 'cashback:redeem', 'customers:read'];
  state.query = { data: balance, isLoading: false, isFetching: false, refetch: vi.fn() };
  state.asked = [];
});

describe('CashbackRedeemField', () => {
  it('does not exist for a company without the module, nor asks the API', () => {
    state.enabled = false;
    render(<Sale />);
    expect(screen.queryByText(/cashback/i)).not.toBeInTheDocument();
    expect(state.asked).toEqual([]);
  });

  it('does not exist for who cannot redeem, or before there is a customer', () => {
    state.permissions = ['cashback:read', 'customers:read'];
    const { unmount } = render(<Sale />);
    expect(screen.queryByText(/cashback/i)).not.toBeInTheDocument();
    unmount();
    state.permissions = ['cashback:read', 'cashback:redeem', 'customers:read'];
    render(<Sale customerId="" />);
    expect(screen.queryByText(/cashback/i)).not.toBeInTheDocument();
  });

  it('uses the maximum this sale accepts', () => {
    render(<Sale productsTotal={70} />);
    expect(screen.getByTestId('redeem-available')).toHaveTextContent('30,00');
    fireEvent.click(screen.getByRole('button', { name: /Usar R\$\s20,00/ }));
    expect(form()).toEqual([20, 20]);
  });

  it('removes the cashback in use, and only then offers to use it again', () => {
    render(<Sale />);
    expect(screen.queryByRole('button', { name: 'Remover cashback' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Usar R\$\s30,00/ }));
    expect(form()).toEqual([30, 30]);
    expect(screen.getByRole('button', { name: /Usar R\$\s30,00/ })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Remover cashback' }));
    expect(form()).toEqual([0, 30]);
    expect(screen.getByRole('button', { name: /Usar R\$\s30,00/ })).toBeEnabled();
  });

  it('cannot use what the sale does not accept', () => {
    render(<Sale productsTotal={40} />);
    expect(screen.getByRole('button', { name: /Usar R\$\s0,00/ })).toBeDisabled();
  });

  it('points out the value that no longer fits when the items change', () => {
    const { rerender } = render(<Sale />);
    fireEvent.change(field(), { target: { value: '3000' } });
    expect(form()).toEqual([30, 30]);

    rerender(<Sale productsTotal={60} />);
    expect(screen.getByText(/aceita até R\$\s10,00 de cashback/)).toBeInTheDocument();
    expect(form()).toEqual([30, 10]);

    rerender(<Sale productsTotal={40} />);
    expect(screen.getByText(/não aceita cashback\. Apague/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remover cashback' }));
    expect(form()).toEqual([0, 0]);
  });

  it('forgets the value when the customer changes or is removed', () => {
    const { rerender } = render(<Sale />);
    fireEvent.change(field(), { target: { value: '1000' } });
    expect(form()[0]).toBe(10);
    rerender(<Sale customerId="c2" />);
    expect(form()[0]).toBe(0);

    fireEvent.change(field(), { target: { value: '1000' } });
    rerender(<Sale customerId="" />);
    expect(form()[0]).toBe(0);
  });

  it('shows what is waiting for release without offering it', () => {
    state.query = { ...state.query, data: { ...balance, available: 0 } };
    render(<Sale />);
    expect(screen.getByText(/R\$\s12,00 a liberar a partir de 25\/12\/2026/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Usar cashback')).not.toBeInTheDocument();
  });

  it('does not say "zero" when the balance could not be read', () => {
    state.query = { ...state.query, data: undefined };
    render(<Sale />);
    expect(screen.getByText(/Não foi possível consultar o cashback/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });
});
