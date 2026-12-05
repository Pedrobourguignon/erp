-- Etiquetas de produto: modelos (papel + grade + desenho) e vínculo com categorias e marcas.

CREATE TYPE "LabelMedia" AS ENUM ('SHEET', 'ROLL');

CREATE TABLE "label_templates" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "media" "LabelMedia" NOT NULL,
    "pageWidthMm" DOUBLE PRECISION NOT NULL,
    "pageHeightMm" DOUBLE PRECISION NOT NULL,
    "labelWidthMm" DOUBLE PRECISION NOT NULL,
    "labelHeightMm" DOUBLE PRECISION NOT NULL,
    "columns" INTEGER NOT NULL,
    "rows" INTEGER NOT NULL,
    "marginTopMm" DOUBLE PRECISION NOT NULL,
    "marginLeftMm" DOUBLE PRECISION NOT NULL,
    "gapXMm" DOUBLE PRECISION NOT NULL,
    "gapYMm" DOUBLE PRECISION NOT NULL,
    "elements" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "label_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "label_template_categories" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    CONSTRAINT "label_template_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "label_template_brands" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    CONSTRAINT "label_template_brands_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "label_templates_tenantId_name_key" ON "label_templates"("tenantId", "name");
CREATE INDEX "label_templates_tenantId_idx" ON "label_templates"("tenantId");
-- Um único modelo padrão por empresa: a concorrência não pode deixar dois.
CREATE UNIQUE INDEX "label_templates_tenantId_default_key" ON "label_templates"("tenantId") WHERE "isDefault";

CREATE UNIQUE INDEX "label_template_categories_categoryId_key" ON "label_template_categories"("categoryId");
CREATE INDEX "label_template_categories_tenantId_idx" ON "label_template_categories"("tenantId");
CREATE INDEX "label_template_categories_templateId_idx" ON "label_template_categories"("templateId");

CREATE UNIQUE INDEX "label_template_brands_brandId_key" ON "label_template_brands"("brandId");
CREATE INDEX "label_template_brands_tenantId_idx" ON "label_template_brands"("tenantId");
CREATE INDEX "label_template_brands_templateId_idx" ON "label_template_brands"("templateId");

ALTER TABLE "label_templates" ADD CONSTRAINT "label_templates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "label_template_categories" ADD CONSTRAINT "label_template_categories_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "label_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "label_template_categories" ADD CONSTRAINT "label_template_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "label_template_brands" ADD CONSTRAINT "label_template_brands_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "label_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "label_template_brands" ADD CONSTRAINT "label_template_brands_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Permissões de etiquetas. Em produção o seed não roda sozinho: sem isto, quem já
-- tem empresa receberia 403. Idempotente. A matriz espelha ROLE_DEFINITIONS.
INSERT INTO "permissions" ("id", "resource", "action", "description") VALUES
  ('perm_labels_read', 'labels', 'read', 'Ver modelos de etiqueta'),
  ('perm_labels_print', 'labels', 'print', 'Imprimir etiquetas de produtos'),
  ('perm_labels_manage', 'labels', 'manage', 'Criar e editar modelos de etiqueta')
ON CONFLICT ("resource", "action") DO NOTHING;

INSERT INTO "role_permissions" ("id", "roleId", "permissionId")
SELECT md5(r."id" || ':labels:' || p."action"), r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."resource" = 'labels'
WHERE r."name" IN ('owner', 'admin', 'manager', 'warehouse')
   OR (r."name" = 'seller' AND p."action" IN ('read', 'print'))
   OR (r."name" = 'viewer' AND p."action" = 'read')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
