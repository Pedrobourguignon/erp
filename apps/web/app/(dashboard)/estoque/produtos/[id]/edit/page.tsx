"use client";

import {
  isValidNCM,
  isValidCEST,
  isValidGTIN,
  isValidCFOP,
  FISCAL_MESSAGES,
} from "@erp/validators";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Save, Loader2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import React, { useState, useEffect, useRef } from "react";
import { type FieldErrors, useForm } from "react-hook-form";
import { z } from "zod";

import { MoneyInput } from "@/components/forms/money-input";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { GenerateBarcodeButton, InternalBarcodeHint } from "@/components/products/generate-barcode-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { useInvalidSubmit } from "@/hooks/use-invalid-submit";
import { useProduct, useUpdateProduct, useCategories, useBrands } from "@/hooks/use-products";
import { scheduleScrollToFirstError } from "@/lib/form-errors";
import { countErrorsByTab, firstTabWithError } from "@/lib/form-tabs";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { PRODUCT_FIELD_LABELS, PRODUCT_FIELDS_BY_TAB } from "@/lib/product-form-fields";
import { cn } from "@/lib/utils";

// ─── Schema ─────────────────────────────────────────────────────────────

// Convert NaN to undefined for optional numbers, NaN to 0 for required numbers
const optionalNumber = z.preprocess(
  (val) => (val === "" || val === null || val === undefined || Number.isNaN(val) ? undefined : Number(val)),
  z.number({ invalid_type_error: "Deve ser um número" }).min(0, "Não pode ser negativo").optional()
);

const productSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres").max(255, "Nome muito longo"),
  sku: z.string().min(1, "SKU é obrigatório").max(50, "SKU muito longo"),
  description: z.string().max(2000, "Descrição muito longa").optional(),
  category: z.string().optional(),
  brand: z.string().optional(),
  costPrice: z.preprocess(
    (val) => (val === "" || Number.isNaN(val) ? undefined : Number(val)),
    z.number({ required_error: "Preço de custo é obrigatório", invalid_type_error: "Preço de custo deve ser um número" }).min(0, "Preço de custo não pode ser negativo"),
  ),
  markup: optionalNumber,
  salePrice: z.preprocess(
    (val) => (val === "" || Number.isNaN(val) ? undefined : Number(val)),
    z.number({ required_error: "Preço de venda é obrigatório", invalid_type_error: "Preço de venda deve ser um número" }).min(0.01, "Preço de venda é obrigatório"),
  ),
  promoPrice: optionalNumber,
  defaultMinStock: z.preprocess(
    (val) => (val === "" || val === undefined || Number.isNaN(val) ? 0 : Number(val)),
    z
      .number()
      .int("Estoque mínimo deve ser um número inteiro")
      .min(0, "Estoque mínimo não pode ser negativo"),
  ),
  // AE-08: a edição valida igual ao cadastro — senão basta editar o produto
  // para colocar `ncm: 'ABCDEFG'` de volta no banco.
  ncm: z
    .string()
    .max(10, "NCM deve ter no máximo 10 caracteres")
    .optional()
    .refine((v) => !v || isValidNCM(v), FISCAL_MESSAGES.ncm),
  cest: z
    .string()
    .max(9, "CEST deve ter no máximo 9 caracteres")
    .optional()
    .refine((v) => !v || isValidCEST(v), FISCAL_MESSAGES.cest),
  ean: z
    .string()
    .max(18, "EAN deve ter no máximo 18 caracteres")
    .optional()
    .refine((v) => !v || isValidGTIN(v), FISCAL_MESSAGES.ean),
  cfop: z
    .string()
    .max(4, "CFOP tem 4 dígitos")
    .optional()
    .refine((v) => !v || isValidCFOP(v), FISCAL_MESSAGES.cfop),
  weight: optionalNumber,
  height: optionalNumber,
  width: optionalNumber,
  length: optionalNumber,
});

type ProductFormValues = z.infer<typeof productSchema>;

// ─── Tabs ───────────────────────────────────────────────────────────────

const tabs = [
  { id: "geral", label: "Dados Gerais" },
  { id: "precos", label: "Preços" },
  { id: "fiscal", label: "Fiscal" },
  { id: "dimensoes", label: "Dimensões" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const TAB_ORDER = tabs.map((tab) => tab.id);

// ─── Page ───────────────────────────────────────────────────────────────

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const [activeTab, setActiveTab] = useState<TabId>("geral");
  const formRef = useRef<HTMLFormElement>(null);

  const { data: productResp, isLoading: loadingProduct } = useProduct(productId);
  const updateProduct = useUpdateProduct();
  const { addToast } = useToast();
  const product = productResp?.data;

  const { data: categoriesResp } = useCategories();
  const { data: brandsResp } = useBrands();

  const categoryOptions = (categoriesResp?.data ?? []).map((c: { id: string; name: string }) => ({
    value: c.id,
    label: c.name,
  }));

  const brandOptions = (brandsResp?.data ?? []).map((b: { id: string; name: string }) => ({
    value: b.id,
    label: b.name,
  }));

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "", sku: "", description: "", category: "", brand: "",
      costPrice: 0, markup: 0, salePrice: 0, promoPrice: 0,
      defaultMinStock: 0,
      ncm: "", cest: "", ean: "", cfop: "",
      weight: 0, height: 0, width: 0, length: 0,
    },
  });

  useEffect(() => {
    if (product) {
      reset({
        name: product.name,
        sku: product.sku,
        description: product.description ?? "",
        costPrice: product.costPrice,
        defaultMinStock: product.defaultMinStock ?? 0,
        salePrice: product.salePrice,
        promoPrice: product.promoPrice ?? 0,
        markup: product.markup ?? 0,
        category: product.categoryId ?? "",
        brand: product.brandId ?? product.brand ?? "",
        ncm: product.ncm ?? "",
        cest: product.cest ?? "",
        ean: product.ean ?? "",
        cfop: product.cfop ?? "",
        weight: product.weight ?? 0,
        height: product.height ?? 0,
        width: product.width ?? 0,
        length: product.length ?? 0,
      });
    }
  }, [product, reset]);

  const costPrice = watch("costPrice");
  const markup = watch("markup");

  const handleMarkupCalc = () => {
    if (costPrice && markup) {
      setValue("salePrice", Math.round(costPrice * (1 + markup / 100) * 100) / 100);
    }
  };

  const onSubmit = async (data: ProductFormValues) => {
    try {
      await updateProduct.mutateAsync({
        id: productId,
        name: data.name,
        sku: data.sku,
        description: data.description,
        categoryId: data.category || undefined,
        brandId: data.brand || undefined,
        costPrice: data.costPrice,
        defaultMinStock: data.defaultMinStock,
        salePrice: data.salePrice,
        promoPrice: data.promoPrice,
        markup: data.markup,
        ncm: data.ncm,
        cfop: data.cfop,
        cest: data.cest,
        ean: data.ean,
        weight: data.weight,
        height: data.height,
        width: data.width,
        length: data.length,
        status: product?.status ?? "ACTIVE",
      });
      addToast("Produto atualizado com sucesso!", "success");
      router.push(`/estoque/produtos/${productId}`);
    } catch (err) {
      addToast(
        getMutationErrorMessage(
          err,
          "Erro ao atualizar produto. Tente novamente."
        ),
        "error"
      );
    }
  };

  // FN-13: nenhum submit pode morrer em silêncio. O toast nomeia o campo, a
  // tela vai para a aba dele (AE-11) e rola até ele, marcado em vermelho.
  // Os erros chegam como argumento: o `errors` do closure é o de antes do submit.
  const onInvalid = useInvalidSubmit((submitErrors: FieldErrors) => {
    const target = firstTabWithError(
      submitErrors as Record<string, unknown>,
      PRODUCT_FIELDS_BY_TAB,
      TAB_ORDER
    );
    if (target) {setActiveTab(target as TabId);}
    scheduleScrollToFirstError(() => formRef.current);
  }, PRODUCT_FIELD_LABELS);

  const errorsByTab = countErrorsByTab(errors as Record<string, unknown>, PRODUCT_FIELDS_BY_TAB);

  const fieldError = (field: keyof ProductFormValues) =>
    errors[field]?.message as string | undefined;

  /** O erro embaixo do campo, ligado a ele por `aria-describedby`. */
  const errorText = (field: keyof ProductFormValues) =>
    fieldError(field) ? (
      <p id={`produto-${field}-erro`} className="text-xs text-destructive">{fieldError(field)}</p>
    ) : null;

  /** Marca o controle como inválido (borda vermelha no `Input`). */
  const invalidProps = (field: keyof ProductFormValues) => ({
    "aria-invalid": fieldError(field) ? true : undefined,
    "aria-describedby": fieldError(field) ? `produto-${field}-erro` : undefined,
  });

  if (loadingProduct) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Produto não encontrado</p>
        <Button variant="outline" onClick={() => router.back()}>Voltar</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Tooltip content="Voltar">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Tooltip>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Editar Produto</h1>
          <p className="text-muted-foreground">{product.name}</p>
        </div>
      </div>

      <form ref={formRef} onSubmit={handleSubmit(onSubmit, onInvalid)}
        noValidate
      >
        <div className="mb-6 flex gap-1 overflow-x-auto border-b">
          {tabs.map((tab) => {
            const tabErrors = errorsByTab[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                  activeTab === tab.id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:border-muted-foreground/30 hover:text-foreground",
                  tabErrors > 0 && activeTab !== tab.id && "text-destructive"
                )}
              >
                {tab.label}
                {/* AE-11: o contador revela o erro que mora em outra aba */}
                {tabErrors > 0 && (
                  <span
                    aria-label={`${tabErrors} ${tabErrors === 1 ? "campo com erro" : "campos com erro"}`}
                    className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-destructive-foreground"
                  >
                    {tabErrors}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "geral" && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Dados Gerais</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="produto-name" className="text-sm font-medium">Nome *</label>
                  <Input id="produto-name" {...register("name")} {...invalidProps("name")} placeholder="Nome do produto" maxLength={255} />
                  {errorText("name")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-sku" className="text-sm font-medium">SKU *</label>
                  <Input id="produto-sku" {...register("sku")} {...invalidProps("sku")} placeholder="SKU do produto" maxLength={50} />
                  {errorText("sku")}
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="produto-description" className="text-sm font-medium">Descrição</label>
                <textarea
                  id="produto-description"
                  {...register("description")}
                  {...invalidProps("description")}
                  rows={4}
                  maxLength={2000}
                  placeholder="Descrição detalhada do produto..."
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive"
                />
                {errorText("description")}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <SearchableSelect name="category" control={control} options={categoryOptions} label="Categoria" placeholder="Selecionar categoria..." />
                <SearchableSelect name="brand" control={control} options={brandOptions} label="Marca" placeholder="Selecionar marca..." />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="produto-defaultMinStock" className="text-sm font-medium">Estoque mínimo</label>
                  <Input
                    id="produto-defaultMinStock"
                    type="number"
                    min={0}
                    step={1}
                    {...register("defaultMinStock", { valueAsNumber: true })}
                    {...invalidProps("defaultMinStock")}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">
                    Gera alerta quando o estoque do produto ficar neste nível ou
                    abaixo. Vale para cada depósito onde o produto tiver estoque.
                  </p>
                  {errorText("defaultMinStock")}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "precos" && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Preços</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <MoneyInput name="costPrice" control={control} label="Preço de Custo" error={fieldError("costPrice")} />
                <div className="space-y-1">
                  <label htmlFor="produto-markup" className="text-sm font-medium">Markup %</label>
                  <div className="flex gap-2">
                    <Input id="produto-markup" type="number" step="0.01" {...register("markup", { valueAsNumber: true })} {...invalidProps("markup")} placeholder="0,00" className="flex-1" />
                    <Button type="button" variant="outline" onClick={handleMarkupCalc}>Calcular</Button>
                  </div>
                  {errorText("markup")}
                </div>
                <MoneyInput name="salePrice" control={control} label="Preço de Venda *" error={fieldError("salePrice")} />
              </div>
              <div className="max-w-xs">
                <MoneyInput name="promoPrice" control={control} label="Preço Promocional" error={fieldError("promoPrice")} />
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "fiscal" && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Dados Fiscais</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label htmlFor="produto-ncm" className="text-sm font-medium">NCM</label>
                  <Input id="produto-ncm" {...register("ncm")} {...invalidProps("ncm")} placeholder="Ex: 8471.30.19" maxLength={10} />
                  {errorText("ncm")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-cest" className="text-sm font-medium">CEST</label>
                  <Input id="produto-cest" {...register("cest")} {...invalidProps("cest")} placeholder="Ex: 21.063.00" maxLength={9} />
                  {errorText("cest")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-ean" className="text-sm font-medium">EAN / GTIN</label>
                  <div className="flex gap-2">
                    <Input id="produto-ean" {...register("ean")} {...invalidProps("ean")} placeholder="Código de barras" maxLength={18} />
                    <GenerateBarcodeButton current={watch("ean")} onCode={(code) => setValue("ean", code, { shouldValidate: true, shouldDirty: true })} />
                  </div>
                  {errorText("ean")}
                  <InternalBarcodeHint value={watch("ean")} />
                </div>
                {/* O CFOP é validado e enviado; sem o campo, um CFOP inválido
                    vindo do banco travava o salvar sem ter onde corrigir. */}
                <div className="space-y-1">
                  <label htmlFor="produto-cfop" className="text-sm font-medium">CFOP</label>
                  <Input id="produto-cfop" {...register("cfop")} {...invalidProps("cfop")} placeholder="Ex: 5102" inputMode="numeric" maxLength={4} />
                  {errorText("cfop")}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === "dimensoes" && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Dimensões e Peso</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1">
                  <label htmlFor="produto-weight" className="text-sm font-medium">Peso (kg)</label>
                  <Input id="produto-weight" type="number" step="0.001" {...register("weight", { valueAsNumber: true })} {...invalidProps("weight")} placeholder="0,000" />
                  {errorText("weight")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-height" className="text-sm font-medium">Altura (cm)</label>
                  <Input id="produto-height" type="number" step="0.1" {...register("height", { valueAsNumber: true })} {...invalidProps("height")} placeholder="0,0" />
                  {errorText("height")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-width" className="text-sm font-medium">Largura (cm)</label>
                  <Input id="produto-width" type="number" step="0.1" {...register("width", { valueAsNumber: true })} {...invalidProps("width")} placeholder="0,0" />
                  {errorText("width")}
                </div>
                <div className="space-y-1">
                  <label htmlFor="produto-length" className="text-sm font-medium">Comprimento (cm)</label>
                  <Input id="produto-length" type="number" step="0.1" {...register("length", { valueAsNumber: true })} {...invalidProps("length")} placeholder="0,0" />
                  {errorText("length")}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mt-6 flex items-center justify-end gap-3 border-t pt-6">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancelar</Button>
          <Button type="submit" disabled={isSubmitting || updateProduct.isPending}>
            {updateProduct.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar Alterações
          </Button>
        </div>
      </form>
    </div>
  );
}
