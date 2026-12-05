-- Preço parcelado na etiqueta: em até quantas vezes e a parcela mínima (centavos).
ALTER TABLE "label_templates" ADD COLUMN "installments" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "label_templates" ADD COLUMN "minInstallmentCents" INTEGER NOT NULL DEFAULT 0;
