import { resolveLabelTemplate, type LabelTemplateRouting } from './resolve-label-template';

/**
 * Na impressão em massa cada produto sai no modelo da sua categoria (ou da
 * categoria-pai mais próxima), senão no da marca, senão no padrão da empresa.
 */

function routing(overrides: Partial<LabelTemplateRouting> = {}): LabelTemplateRouting {
  return {
    // Roupas › Camisetas › Manga longa ; Acessórios
    parentOf: new Map([
      ['roupas', null],
      ['camisetas', 'roupas'],
      ['manga-longa', 'camisetas'],
      ['acessorios', null],
    ]),
    byCategory: new Map([['roupas', 'tpl-roupa']]),
    byBrand: new Map([['marca-joia', 'tpl-joia']]),
    defaultTemplateId: 'tpl-padrao',
    ...overrides,
  };
}

describe('resolveLabelTemplate', () => {
  it('uses the template of the product category', () => {
    expect(resolveLabelTemplate({ categoryId: 'roupas', brandId: null }, routing())).toEqual({
      templateId: 'tpl-roupa',
      source: 'category',
    });
  });

  it('a subcategory inherits the template of the nearest parent', () => {
    expect(resolveLabelTemplate({ categoryId: 'manga-longa', brandId: null }, routing()).templateId).toBe('tpl-roupa');
  });

  it('the nearest assignment wins over a farther one', () => {
    const r = routing({ byCategory: new Map([['roupas', 'tpl-roupa'], ['camisetas', 'tpl-camiseta']]) });
    expect(resolveLabelTemplate({ categoryId: 'manga-longa', brandId: null }, r).templateId).toBe('tpl-camiseta');
  });

  it('the category wins over the brand', () => {
    expect(resolveLabelTemplate({ categoryId: 'camisetas', brandId: 'marca-joia' }, routing()).source).toBe('category');
  });

  it('falls back to the brand when the category has no template', () => {
    expect(resolveLabelTemplate({ categoryId: 'acessorios', brandId: 'marca-joia' }, routing())).toEqual({
      templateId: 'tpl-joia',
      source: 'brand',
    });
  });

  it('falls back to the company default', () => {
    expect(resolveLabelTemplate({ categoryId: 'acessorios', brandId: null }, routing())).toEqual({
      templateId: 'tpl-padrao',
      source: 'default',
    });
  });

  it('answers null when the company has no template at all', () => {
    const r = routing({ byCategory: new Map(), byBrand: new Map(), defaultTemplateId: null });
    expect(resolveLabelTemplate({ categoryId: 'roupas', brandId: null }, r)).toEqual({ templateId: null, source: null });
  });

  it('does not hang on a parent cycle', () => {
    const r = routing({ parentOf: new Map([['a', 'b'], ['b', 'a']]), byCategory: new Map() });
    expect(resolveLabelTemplate({ categoryId: 'a', brandId: null }, r).source).toBe('default');
  });
});
