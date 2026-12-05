"use client";

import { Copy, Pencil, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import React from "react";

import { Can } from "@/components/auth/can";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { TruncatedText } from "@/components/ui/truncated-text";
import type { LabelTemplate } from "@/hooks/use-labels";
import { describeLabelPaper } from "@/lib/label-sample";

import { LabelThumbnail } from "./label-thumbnail";

export interface TemplateCardProps {
  template: LabelTemplate;
  onDuplicate: (t: LabelTemplate) => void;
  onMakeDefault: (t: LabelTemplate) => void;
  onDelete: (t: LabelTemplate) => void;
}

/** Where a template is used, in one line: "Padrão · Roupas, Calçados · Marca Joias Lu". */
function UsageChips({ template }: { template: LabelTemplate }) {
  const links = [
    ...template.categories.map((c) => ({ id: `c-${c.id}`, label: c.name, kind: "Categoria" })),
    ...template.brands.map((b) => ({ id: `b-${b.id}`, label: b.name, kind: "Marca" })),
  ];
  if (links.length === 0 && !template.isDefault) {
    return <p className="text-xs text-muted-foreground">Não vinculado — use na impressão escolhendo este modelo.</p>;
  }
  return (
    <div className="flex min-w-0 flex-wrap gap-1">
      {template.isDefault ? <Badge variant="success">Padrão</Badge> : null}
      {links.slice(0, 4).map((l) => (
        <Badge key={l.id} variant="outline" className="max-w-[18ch]" title={`${l.kind}: ${l.label}`}>
          <span className="truncate">{l.label}</span>
        </Badge>
      ))}
      {links.length > 4 && <Badge variant="secondary">+{links.length - 4}</Badge>}
    </div>
  );
}

export function TemplateCard({ template, onDuplicate, onMakeDefault, onDelete }: TemplateCardProps) {
  return (
    <Card className="flex min-w-0 flex-col overflow-hidden">
      <Link
        href={`/estoque/etiquetas/${template.id}`}
        className="flex h-40 items-center justify-center bg-muted/40 p-4 transition-colors hover:bg-muted/70"
        aria-label={`Editar o modelo ${template.name}`}
      >
        <LabelThumbnail
          widthMm={template.labelWidthMm}
          heightMm={template.labelHeightMm}
          elements={template.elements}
          maxWidthPx={240}
          maxHeightPx={128}
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <TruncatedText as="h3" text={template.name} className="font-semibold" />
        <p className="text-xs text-muted-foreground">{describeLabelPaper(template)}</p>
        <UsageChips template={template} />
        <div className="mt-auto flex items-center justify-end gap-1 pt-2">
          <Can permission="labels:manage" mode="disable">
            {!template.isDefault && (
              <Tooltip content="Tornar padrão">
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => onMakeDefault(template)} aria-label="Tornar padrão">
                  <Star className="h-4 w-4" />
                </Button>
              </Tooltip>
            )}
            <Tooltip content="Duplicar">
              <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => onDuplicate(template)} aria-label="Duplicar">
                <Copy className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content="Editar">
              <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                <Link href={`/estoque/etiquetas/${template.id}`} aria-label="Editar">
                  <Pencil className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            <Tooltip content="Excluir">
              <Button variant="ghost" action="delete" size="icon" className="h-9 w-9" onClick={() => onDelete(template)} aria-label="Excluir">
                <Trash2 className="h-4 w-4" />
              </Button>
            </Tooltip>
          </Can>
        </div>
      </div>
    </Card>
  );
}
