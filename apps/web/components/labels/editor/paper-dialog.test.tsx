import type { LabelLayout } from '@erp/validators';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast: vi.fn() }) }));

import { PaperDialog, normalizeLayout } from './paper-dialog';

const sheet: LabelLayout = {
  media: 'SHEET', pageWidthMm: 210, pageHeightMm: 297, labelWidthMm: 38.1, labelHeightMm: 21.2,
  columns: 5, rows: 13, marginTopMm: 10.7, marginLeftMm: 4.75, gapXMm: 2.5, gapYMm: 0,
};

describe('normalizeLayout', () => {
  it('derives the page of a roll from its labels', () => {
    expect(normalizeLayout({ ...sheet, media: 'ROLL', labelWidthMm: 40, labelHeightMm: 25, columns: 2, gapXMm: 2, marginLeftMm: 1.5 })).toMatchObject({
      pageWidthMm: 85, pageHeightMm: 25, rows: 1, marginTopMm: 0, gapYMm: 0,
    });
  });

  it('keeps a sheet as typed', () => {
    expect(normalizeLayout(sheet)).toEqual(sheet);
  });
});

describe('PaperDialog', () => {
  it('applies the new measures', async () => {
    const onSubmit = vi.fn();
    render(<PaperDialog open onOpenChange={vi.fn()} layout={sheet} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Linhas por folha'), { target: { value: '12' } });
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ rows: 12, columns: 5 }));
  });

  it('refuses a grid that does not fit the sheet, on the field', async () => {
    const onSubmit = vi.fn();
    render(<PaperDialog open onOpenChange={vi.fn()} layout={sheet} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Colunas'), { target: { value: '6' } });
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText(/As 6 colunas ocupam 245,85 mm/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
