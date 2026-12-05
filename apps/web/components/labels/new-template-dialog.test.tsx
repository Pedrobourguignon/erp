import { labelTemplateSchema } from '@erp/validators';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast: vi.fn() }) }));

import { NewTemplateDialog, templateFromPreset } from './new-template-dialog';

describe('templateFromPreset', () => {
  it('builds a template the API accepts, with a starting design', () => {
    const payload = templateFromPreset('  Gôndola  ', 'a4-65');
    expect(payload).toMatchObject({ name: 'Gôndola', media: 'SHEET', columns: 5, rows: 13 });
    expect(payload.elements.length).toBeGreaterThan(0);
    expect(labelTemplateSchema.safeParse(payload).success).toBe(true);
  });
});

describe('NewTemplateDialog', () => {
  it('creates with the chosen paper', async () => {
    const onSubmit = vi.fn();
    render(<NewTemplateDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Nome do modelo'), 'Joias');
    await userEvent.click(screen.getByRole('radio', { name: /Térmica 33 × 22 mm, 3 colunas/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Criar e editar' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Joias', labelWidthMm: 33, columns: 3, media: 'ROLL' }));
  });

  it('refuses a template without a name, saying why', async () => {
    const onSubmit = vi.fn();
    render(<NewTemplateDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Criar e editar' }));
    expect(await screen.findByText('Informe o nome do modelo')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
