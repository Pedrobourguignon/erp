"use client";

import { getRoleLabel } from "@erp/constants";
import React from "react";

import { Can } from "@/components/auth/can";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TenantRole, TenantUser } from "@/hooks/use-users";
import { formatDateTime } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Ativo",
  INACTIVE: "Inativo",
  BLOCKED: "Bloqueado",
};

const STATUS_VARIANTS: Record<string, "success" | "secondary" | "destructive"> = {
  ACTIVE: "success",
  INACTIVE: "secondary",
  BLOCKED: "destructive",
};

interface UserRowProps {
  user: TenantUser;
  roles: TenantRole[];
  /** É a própria pessoa logada: não pode se desativar nem trocar o próprio papel. */
  isSelf: boolean;
  isMutating: boolean;
  onToggleStatus: (user: TenantUser) => void;
  onChangeRole: (user: TenantUser, roleId: string) => void;
}

export function UserRow({ user, roles, isSelf, isMutating, onToggleStatus, onChangeRole }: UserRowProps) {
  return (
    <div
      data-testid="user-row"
      className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
    >
      <div className="min-w-0">
        <p className="truncate font-medium">
          {user.name}
          {isSelf ? <span className="ml-2 text-xs font-normal text-muted-foreground">Você</span> : null}
        </p>
        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        <p className="text-xs text-muted-foreground">
          {user.lastLoginAt ? `Último acesso em ${formatDateTime(user.lastLoginAt)}` : "Nunca acessou"}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Can permission="users:update" mode="disable">
          <Select
            value={user.roleId ?? undefined}
            onValueChange={(roleId) => onChangeRole(user, roleId)}
            disabled={isSelf || isMutating || roles.length === 0}
          >
            <SelectTrigger aria-label={`Papel de ${user.name}`} className="w-44">
              <SelectValue placeholder={user.role ? getRoleLabel(user.role.name) : "Sem papel"} />
            </SelectTrigger>
            <SelectContent>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {role.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Can>
        <Badge variant={STATUS_VARIANTS[user.status] ?? "secondary"}>
          {STATUS_LABELS[user.status] ?? user.status}
        </Badge>
        {isSelf ? null : (
          <Can permission="users:update" mode="disable">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isMutating}
              onClick={() => onToggleStatus(user)}
            >
              {user.status === "ACTIVE" ? "Desativar" : "Reativar"}
            </Button>
          </Can>
        )}
      </div>
    </div>
  );
}
