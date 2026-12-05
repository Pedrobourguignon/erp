"use client";

import { Loader2, Plus, Printer, Tags } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

import { Can } from "@/components/auth/can";
import { PermissionDeniedState } from "@/components/auth/permission-denied-state";
import { RequirePermission } from "@/components/auth/require-permission";
import { NewTemplateDialog } from "@/components/labels/new-template-dialog";
import { TemplateCard } from "@/components/labels/template-card";
import { ListPageHeader } from "@/components/layouts/list-page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  useCreateLabelTemplate,
  useDeleteLabelTemplate,
  useDuplicateLabelTemplate,
  useLabelTemplates,
  useUpdateLabelTemplate,
  type LabelTemplate,
  type LabelTemplatePayload,
} from "@/hooks/use-labels";
import { isPermissionError } from "@/lib/api-errors";
import { getMutationErrorMessage } from "@/lib/mutation-error";

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-10 text-center">
      <Tags className="h-10 w-10 text-muted-foreground" />
      <h2 className="text-lg font-semibold">Nenhum modelo de etiqueta ainda</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Crie um modelo para a sua impressora: térmica (rolo) ou comum (folha A4). O primeiro modelo vira o
        padrão, e você pode criar outros para categorias ou marcas que pedem etiqueta diferente.
      </p>
      <Can permission="labels:manage" mode="disable">
        <Button onClick={onCreate}><Plus className="mr-2 h-4 w-4" />Criar primeiro modelo</Button>
      </Can>
    </div>
  );
}

function LabelTemplatesContent() {
  const router = useRouter();
  const { addToast } = useToast();
  const { data: templates, isLoading, error, refetch } = useLabelTemplates();
  const create = useCreateLabelTemplate();
  const update = useUpdateLabelTemplate();
  const duplicate = useDuplicateLabelTemplate();
  const remove = useDeleteLabelTemplate();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<LabelTemplate | null>(null);

  async function run(action: () => Promise<unknown>, success: string, fallback: string) {
    try {
      await action();
      addToast(success, "success");
      return true;
    } catch (err) {
      addToast(getMutationErrorMessage(err, fallback), "error");
      return false;
    }
  }

  async function handleCreate(payload: LabelTemplatePayload) {
    try {
      const created = await create.mutateAsync(payload);
      addToast("Modelo criado. Agora ajuste o desenho da etiqueta.", "success");
      router.push(`/estoque/etiquetas/${created.id}`);
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao criar o modelo."), "error");
    }
  }

  if (isLoading) {
    return <div className="flex min-h-[30vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (error) {
    return isPermissionError(error) ? <PermissionDeniedState subject="os modelos de etiqueta" /> : (
      <div className="rounded-lg border p-6 text-center">
        <p className="text-sm text-destructive">Não foi possível carregar os modelos de etiqueta.</p>
        <Button variant="outline" className="mt-3" onClick={() => refetch()}>Tentar de novo</Button>
      </div>
    );
  }

  const list = templates ?? [];
  const defaultTemplate = list.find((t) => t.isDefault);

  return (
    <div className="space-y-4">
      <ListPageHeader
        title="Etiquetas"
        description="Modelos de etiqueta de produto. Cada produto imprime com o modelo da sua categoria, senão o da marca, senão o padrão."
        actions={
          <>
            <Can permission="labels:manage" mode="disable">
              <Button variant="outline" onClick={() => setCreating(true)}><Plus className="mr-2 h-4 w-4" />Novo modelo</Button>
            </Can>
            <Can permission="labels:print" mode="disable">
              <Button asChild><Link href="/estoque/etiquetas/imprimir"><Printer className="mr-2 h-4 w-4" />Imprimir etiquetas</Link></Button>
            </Can>
          </>
        }
      />

      {list.length === 0 ? <EmptyState onCreate={() => setCreating(true)} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <TemplateCard
              key={t.id}
              template={t}
              onMakeDefault={(tpl) => run(() => update.mutateAsync({ id: tpl.id, isDefault: true }), `"${tpl.name}" agora é o modelo padrão.`, "Erro ao definir o modelo padrão.")}
              onDuplicate={(tpl) => run(() => duplicate.mutateAsync(tpl.id), "Modelo duplicado.", "Erro ao duplicar o modelo.")}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      <NewTemplateDialog open={creating} onOpenChange={setCreating} loading={create.isPending} onSubmit={handleCreate} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Excluir modelo de etiqueta"
        destructive
        loading={remove.isPending}
        message={deleting?.isDefault && list.length > 1
          ? "Este é o modelo padrão. Marque outro como padrão antes de excluí-lo."
          : `Excluir "${deleting?.name}"? ${deleting && (deleting.categories.length + deleting.brands.length) > 0
            ? `As categorias e marcas dele passam a imprimir com o modelo padrão${defaultTemplate && defaultTemplate.id !== deleting.id ? ` (${defaultTemplate.name})` : ""}.`
            : ""}`}
        confirmLabel="Excluir"
        onConfirm={async () => {
          if (!deleting) {return;}
          if (await run(() => remove.mutateAsync(deleting.id), "Modelo excluído.", "Erro ao excluir o modelo.")) {setDeleting(null);}
        }}
      />
    </div>
  );
}

export default function LabelTemplatesPage() {
  return (
    <RequirePermission permission="labels:read" subject="os modelos de etiqueta">
      <LabelTemplatesContent />
    </RequirePermission>
  );
}
