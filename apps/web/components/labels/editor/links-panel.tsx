"use client";

import React, { useMemo } from "react";

import type { EntityFilterOption } from "@/components/forms/entity-filter-select";
import { useLabelTemplates } from "@/hooks/use-labels";
import { useBrands, useCategories } from "@/hooks/use-products";
import { toCategoryOptions, toEntityOptions } from "@/lib/category-options";

export interface LabelLinks {
  isDefault: boolean;
  categoryIds: string[];
  brandIds: string[];
}

export interface LinksPanelProps {
  templateId: string;
  links: LabelLinks;
  /** The template was saved as default: the flag cannot be unticked here. */
  savedAsDefault: boolean;
  onChange: (links: LabelLinks) => void;
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function Checklist({ title, options, checked, owners, onToggle, emptyText }: {
  title: string;
  options: EntityFilterOption[];
  checked: string[];
  owners: Map<string, string>;
  onToggle: (id: string) => void;
  emptyText: string;
}) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">{title}</legend>
      {options.length === 0 ? <p className="text-xs text-muted-foreground">{emptyText}</p> : (
        <div className="max-h-52 space-y-0.5 overflow-y-auto rounded-md border p-2">
          {options.map((o) => {
            const owner = owners.get(o.value);
            const isChecked = checked.includes(o.value);
            return (
              <label key={o.value} className="flex min-w-0 cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-muted/60">
                <input type="checkbox" className="h-4 w-4 shrink-0" checked={isChecked} onChange={() => onToggle(o.value)} />
                <span className="truncate whitespace-pre" title={o.label.trim()}>{o.label}</span>
                {owner ? <span className="ml-auto shrink-0 truncate text-xs text-amber-700 dark:text-amber-400" title={`Hoje usa o modelo ${owner}`}>
                    {isChecked ? `sai de ${owner}` : `usa ${owner}`}
                  </span> : null}
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

/**
 * Where this template applies. A category or brand prints with one template
 * only: ticking one that belongs to another template moves it here, and the
 * panel says so before saving. Subcategories inherit the parent's template.
 */
export function LinksPanel({ templateId, links, savedAsDefault, onChange }: LinksPanelProps) {
  const { data: templates } = useLabelTemplates();
  const { data: categories, error: categoriesError } = useCategories();
  const { data: brands, error: brandsError } = useBrands();

  const owners = useMemo(() => {
    const byCategory = new Map<string, string>();
    const byBrand = new Map<string, string>();
    for (const t of templates ?? []) {
      if (t.id === templateId) {continue;}
      t.categories.forEach((c) => byCategory.set(c.id, t.name));
      t.brands.forEach((b) => byBrand.set(b.id, t.name));
    }
    return { byCategory, byBrand };
  }, [templates, templateId]);

  return (
    <div className="space-y-4">
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4"
          checked={links.isDefault}
          disabled={savedAsDefault}
          onChange={(e) => onChange({ ...links, isDefault: e.target.checked })}
        />
        <span>
          <span className="font-medium">Modelo padrão</span>
          <span className="block text-xs text-muted-foreground">
            {savedAsDefault ? "Para trocar, marque outro modelo como padrão." : "Usado por produtos cuja categoria e marca não têm modelo."}
          </span>
        </span>
      </label>
      {categoriesError ? <p className="text-xs text-destructive">Não foi possível carregar as categorias.</p> : (
        <Checklist
          title="Categorias (as subcategorias herdam)"
          options={toCategoryOptions(categories?.data)}
          checked={links.categoryIds}
          owners={owners.byCategory}
          onToggle={(id) => onChange({ ...links, categoryIds: toggle(links.categoryIds, id) })}
          emptyText="Nenhuma categoria cadastrada."
        />
      )}
      {brandsError ? <p className="text-xs text-destructive">Não foi possível carregar as marcas.</p> : (
        <Checklist
          title="Marcas (quando a categoria não tem modelo)"
          options={toEntityOptions(brands?.data)}
          checked={links.brandIds}
          owners={owners.byBrand}
          onToggle={(id) => onChange({ ...links, brandIds: toggle(links.brandIds, id) })}
          emptyText="Nenhuma marca cadastrada."
        />
      )}
    </div>
  );
}
