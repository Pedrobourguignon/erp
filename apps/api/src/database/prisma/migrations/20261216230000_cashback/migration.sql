-- Módulo Cashback (contratado por empresa; ADR 0013).
-- CreateEnum
CREATE TYPE "CashbackMovementType" AS ENUM ('EARNED', 'REDEEMED', 'RESTORED', 'REVOKED');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "cashbackRedeemed" DECIMAL(15,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "cashback_settings" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "activatedAt" TIMESTAMP(3),
    "percentage" DECIMAL(5,2) NOT NULL,
    "releaseDays" INTEGER NOT NULL,
    "validityDays" INTEGER NOT NULL,
    "minPurchaseAmount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "minPayableAmount" DECIMAL(15,2) NOT NULL,
    "maxRedeemPercentage" DECIMAL(5,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cashback_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashback_credits" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "baseAmount" DECIMAL(15,2) NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "redeemed" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cashback_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashback_movements" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "creditId" TEXT NOT NULL,
    "type" "CashbackMovementType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cashback_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cashback_settings_tenantId_key" ON "cashback_settings"("tenantId");

-- CreateIndex
CREATE INDEX "cashback_credits_tenantId_customerId_expiresAt_idx" ON "cashback_credits"("tenantId", "customerId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "cashback_credits_tenantId_orderId_key" ON "cashback_credits"("tenantId", "orderId");

-- CreateIndex
CREATE INDEX "cashback_movements_tenantId_customerId_createdAt_idx" ON "cashback_movements"("tenantId", "customerId", "createdAt");

-- CreateIndex
CREATE INDEX "cashback_movements_tenantId_orderId_idx" ON "cashback_movements"("tenantId", "orderId");

-- AddForeignKey
ALTER TABLE "cashback_settings" ADD CONSTRAINT "cashback_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashback_credits" ADD CONSTRAINT "cashback_credits_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashback_movements" ADD CONSTRAINT "cashback_movements_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashback_movements" ADD CONSTRAINT "cashback_movements_creditId_fkey" FOREIGN KEY ("creditId") REFERENCES "cashback_credits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Permissões de cashback. Em produção o seed não roda sozinho: sem isto, quem já
-- tem empresa receberia 403. Idempotente. A matriz espelha ROLE_DEFINITIONS.
INSERT INTO "permissions" ("id", "resource", "action", "description") VALUES
  ('perm_cashback_read', 'cashback', 'read', 'Ver o cashback dos clientes'),
  ('perm_cashback_redeem', 'cashback', 'redeem', 'Usar o cashback do cliente na venda'),
  ('perm_cashback_manage', 'cashback', 'manage', 'Configurar as regras do cashback')
ON CONFLICT ("resource", "action") DO NOTHING;

INSERT INTO "role_permissions" ("id", "roleId", "permissionId")
SELECT md5(r."id" || ':cashback:' || p."action"), r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."resource" = 'cashback'
WHERE r."name" IN ('owner', 'admin')
   OR (r."name" IN ('manager', 'seller') AND p."action" IN ('read', 'redeem'))
   OR (r."name" IN ('financial', 'viewer') AND p."action" = 'read')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
