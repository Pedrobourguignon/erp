-- Histórico de atividades: nova permissão `audit:read`, concedida só ao dono e
-- ao administrador de cada empresa.
--
-- O guard lê as permissões do banco (não do código) e, em produção, o seed não
-- roda sozinho: sem esta migration, quem já tem empresa cadastrada receberia 403
-- no histórico mesmo sendo dono. É idempotente — rodar duas vezes não duplica.

INSERT INTO "permissions" ("id", "resource", "action", "description")
VALUES ('perm_audit_read', 'audit', 'read', 'Ver o histórico de atividades da equipe')
ON CONFLICT ("resource", "action") DO NOTHING;

INSERT INTO "role_permissions" ("id", "roleId", "permissionId")
SELECT md5(r."id" || ':audit:read'), r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."resource" = 'audit' AND p."action" = 'read'
WHERE r."name" IN ('owner', 'admin')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
