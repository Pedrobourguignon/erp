-- Código de barras interno (EAN-13, prefixo 20): sequência por empresa.
CREATE TABLE "internal_barcode_sequences" (
    "tenantId" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "internal_barcode_sequences_pkey" PRIMARY KEY ("tenantId")
);

ALTER TABLE "internal_barcode_sequences" ADD CONSTRAINT "internal_barcode_sequences_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
