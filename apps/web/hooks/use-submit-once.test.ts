import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSubmitOnce } from './use-submit-once';

describe('useSubmitOnce', () => {
  it('ignores the second click while the first is still running', async () => {
    let finish: (done: boolean) => void = () => undefined;
    const submit = vi.fn(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useSubmitOnce(submit));

    const first = result.current('venda');
    await result.current('venda');
    finish(true);
    await first;
    await result.current('venda');

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('lets the user try again after a refusal or an error', async () => {
    const submit = vi.fn<(data: string) => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(true);
    const { result } = renderHook(() => useSubmitOnce(submit));

    await result.current('venda');
    await expect(result.current('venda')).rejects.toThrow('offline');
    await result.current('venda');

    expect(submit).toHaveBeenCalledTimes(3);
  });
});
