import { buildLabelVariables } from '@erp/validators';
import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { buildPrintPlan } from '@/lib/label-print-plan';

import { LabelPages, type PrintableTemplate } from './label-pages';
import { LabelPrintFrame } from './label-print-frame';

const printWindow = vi.fn();
vi.mock('@/lib/print-window', () => ({ printWindow: (w: Window) => printWindow(w) }));

const template: PrintableTemplate = {
  id: 'lt-1', name: 'Térmica', media: 'ROLL', pageWidthMm: 85, pageHeightMm: 25, labelWidthMm: 40, labelHeightMm: 25,
  columns: 2, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 2, gapYMm: 0,
  elements: [{ id: 'n', type: 'text', x: 1, y: 1, w: 30, h: 5, content: '{{nome}}', fontSize: 8, bold: false, align: 'left', maxLines: 1 }],
};
const data = buildLabelVariables(
  { name: 'Brinco', sku: 'BR-1', ean: null, salePrice: 10, promoPrice: null, categoryName: null, brandName: null, variantName: null },
  { companyName: 'Loja', todayKey: '2026-12-05' },
);
const plan = buildPrintPlan([{ key: 'p', quantity: 3, templateId: 'lt-1', data }], new Map([['lt-1', template]]), {});

describe('LabelPages', () => {
  it('renders one page per row of the roll, with every label', () => {
    const { container, getAllByText } = render(<LabelPages groups={plan.groups} />);
    expect(container.querySelectorAll('.label-page-lt-1')).toHaveLength(2);
    expect(getAllByText('Brinco')).toHaveLength(3);
  });

  it('shifts the content by the printer offset', () => {
    const { container } = render(<LabelPages groups={plan.groups} offsets={{ 'lt-1': { x: 1.5, y: -0.5 } }} />);
    const shifted = container.querySelector('.label-page-lt-1 > div') as HTMLElement;
    expect(shifted.style.transform).toBe('translate(1.5mm, -0.5mm)');
  });
});

describe('LabelPrintFrame', () => {
  it('opens the print dialog once and reports it is done', async () => {
    const onDone = vi.fn();
    render(
      <LabelPrintFrame templates={[template]} onDone={onDone}>
        <LabelPages groups={plan.groups} />
      </LabelPrintFrame>,
    );
    await waitFor(() => expect(printWindow).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
