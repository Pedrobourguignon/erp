-- Fila de impressão de etiquetas, compartilhada pela empresa.

CREATE TABLE "label_queue_items" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "quantity" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "label_queue_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "label_queue_items_tenantId_itemKey_key" ON "label_queue_items"("tenantId", "itemKey");
CREATE INDEX "label_queue_items_tenantId_createdAt_idx" ON "label_queue_items"("tenantId", "createdAt");

ALTER TABLE "label_queue_items" ADD CONSTRAINT "label_queue_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "label_queue_items" ADD CONSTRAINT "label_queue_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
