import type { LabelVariables } from '@erp/validators';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import type { PrintableTemplate } from '@/components/labels/label-pages';
import type { PlanGroup } from '@/lib/label-print-plan';
import { SAMPLE_LABEL_VARIABLES } from '@/lib/label-sample';

import { ZplDownload } from './zpl-download';

const template: PrintableTemplate = {
  id: 'rolo', name: 'Gôndola', media: 'ROLL', labelWidthMm: 40, labelHeightMm: 25, columns: 1, rows: 1, pageWidthMm: 43,
  pageHeightMm: 25, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 2, gapYMm: 0,
  elements: [{ id: 't', type: 'text', x: 1, y: 1, w: 30, h: 6, content: '{{nome}}', fontSize: 10, bold: false, align: 'left', maxLines: 1 }],
};
const group: PlanGroup<PrintableTemplate, LabelVariables> = {
  template, labels: 1, sheets: 1, pages: [[{ slot: { x: 1.5, y: 0 }, data: SAMPLE_LABEL_VARIABLES }]],
};

describe('ZplDownload', () => {
  let saved: Blob | undefined;
  beforeEach(() => {
    saved = undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return 'blob:zpl';
    });
    URL.revokeObjectURL = vi.fn();
  });

  it('downloads the group as a .zpl at the chosen resolution', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<ZplDownload group={group} offset={{ x: 0, y: 0 }} />);

    fireEvent.click(screen.getByRole('radio', { name: '300 dpi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Baixar ZPL' }));

    expect(click).toHaveBeenCalled();
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(saved!);
    });
    expect(text).toContain('^XA');
    expect(text).toContain('^PW508'); // 43 mm a 300 dpi
  });
});
