import type { LabelElement } from '@erp/validators';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import { SAMPLE_LABEL_VARIABLES } from '@/lib/label-sample';

import { VariablesReference } from './variables-reference';

const text: LabelElement = { id: 't', type: 'text', x: 1, y: 1, w: 30, h: 5, content: 'Tam:', fontSize: 8, bold: false, align: 'left', maxLines: 1 };

describe('VariablesReference', () => {
  it('lists every field with what it means and what it prints for the preview product', () => {
    render(<VariablesReference variables={SAMPLE_LABEL_VARIABLES} selected={null} dispatch={vi.fn()} />);
    expect(screen.getByRole('button', { name: /\{\{nome\}\}.*Nome do produto.*Camiseta Básica/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\{\{parcelado\}\}/ })).toBeInTheDocument();
  });

  it('says when the preview product has no value for a field', () => {
    render(<VariablesReference variables={{ ...SAMPLE_LABEL_VARIABLES, marca: '' }} selected={null} dispatch={vi.fn()} />);
    expect(screen.getByRole('button', { name: /\{\{marca\}\}.*vazio neste produto/ })).toBeInTheDocument();
  });

  it('with a text selected, appends the field to it', () => {
    const dispatch = vi.fn();
    render(<VariablesReference variables={SAMPLE_LABEL_VARIABLES} selected={text} dispatch={dispatch} />);
    fireEvent.click(screen.getByRole('button', { name: /\{\{variacao\}\}/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'update', id: 't', patch: { content: 'Tam: {{variacao}}' } });
  });

  it('with nothing selected, adds a new text with the field', () => {
    const dispatch = vi.fn();
    render(<VariablesReference variables={SAMPLE_LABEL_VARIABLES} selected={null} dispatch={dispatch} />);
    fireEvent.click(screen.getByRole('button', { name: /\{\{sku\}\}/ }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'add', elementType: 'text', patch: { content: '{{sku}}' } });
  });
});
