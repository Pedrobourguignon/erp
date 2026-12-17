-- Módulos contratados por empresa. As empresas que já existem começam sem o
-- Fiscal: o dono do HubScale liga só para quem contratar (npm run tenant:modules).
ALTER TABLE "tenants" ADD COLUMN "modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
