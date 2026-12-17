import { QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth.store';

import { useClearCacheOnLogout } from './use-clear-cache-on-logout';

vi.mock('@/lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('useClearCacheOnLogout', () => {
  it('forgets the previous company when the user leaves, and only then', () => {
    const client = new QueryClient();
    client.setQueryData(['tenant', 'current'], { modules: ['cashback'] });
    useAuthStore.setState({ token: 'abc' });
    renderHook(() => useClearCacheOnLogout(client));

    act(() => useAuthStore.setState({ roleName: 'owner' }));
    expect(client.getQueryData(['tenant', 'current'])).toBeDefined();

    act(() => useAuthStore.getState().logout());
    expect(client.getQueryData(['tenant', 'current'])).toBeUndefined();
  });
});
