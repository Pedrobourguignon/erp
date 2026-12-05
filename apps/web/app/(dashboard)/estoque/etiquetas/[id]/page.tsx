"use client";

import { Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import React from "react";

import { PermissionDeniedState } from "@/components/auth/permission-denied-state";
import { RequirePermission } from "@/components/auth/require-permission";
import { LabelEditor } from "@/components/labels/editor/label-editor";
import { Button } from "@/components/ui/button";
import { useLabelTemplate } from "@/hooks/use-labels";
import { isPermissionError } from "@/lib/api-errors";

function EditorLoader({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useLabelTemplate(id);
  if (isLoading) {
    return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (error || !data) {
    if (isPermissionError(error)) {return <PermissionDeniedState subject="o modelo de etiqueta" />;}
    return (
      <div className="rounded-lg border p-6 text-center">
        <p className="text-sm text-destructive">Não foi possível carregar o modelo de etiqueta.</p>
        <Button variant="outline" className="mt-3" onClick={() => refetch()}>Tentar de novo</Button>
      </div>
    );
  }
  // The key restarts the editor when another template is opened in the same tab.
  return <LabelEditor key={data.id} template={data} />;
}

export default function LabelTemplateEditorPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequirePermission permission="labels:manage" subject="a edição de modelos de etiqueta">
      <EditorLoader id={id} />
    </RequirePermission>
  );
}
