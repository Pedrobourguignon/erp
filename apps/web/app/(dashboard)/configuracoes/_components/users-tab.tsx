"use client";

import { Loader2, UserPlus } from "lucide-react";
import React, { useState } from "react";

import { Can } from "@/components/auth/can";
import { PermissionDeniedState } from "@/components/auth/permission-denied-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useProfileQuery } from "@/hooks/use-profile";
import { useRoles, useUpdateUser, useUsers, type TenantRole, type TenantUser } from "@/hooks/use-users";
import { isPermissionError } from "@/lib/api-errors";
import { getMutationErrorMessage } from "@/lib/mutation-error";

import { InviteUserDialog } from "./invite-user-dialog";
import { UserRow } from "./user-row";

/**
 * Users tab (FN-08).
 *
 * It used to render three invented people — "João Silva / Maria Santos / Pedro
 * Oliveira" — as the answer to *who has access to this system*. That is worse
 * than an empty screen: it is a confident wrong answer to a security question.
 */
export function UsersTab() {
  const { data, isLoading, isError, error } = useUsers();
  const updateUser = useUpdateUser();
  const roles = useRoles();
  const profile = useProfileQuery();
  const { addToast } = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);

  const users = data?.data ?? [];

  const handleToggleStatus = async (user: TenantUser) => {
    const nextStatus = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await updateUser.mutateAsync({ id: user.id, status: nextStatus });
      addToast(
        nextStatus === "ACTIVE"
          ? `${user.name} foi reativado.`
          : `${user.name} foi desativado.`,
        "success"
      );
    } catch (err) {
      addToast(
        getMutationErrorMessage(err, "Erro ao alterar o status do usuário."),
        "error"
      );
    }
  };

  const handleChangeRole = async (user: TenantUser, roleId: string) => {
    if (roleId === user.roleId) {
      return;
    }
    try {
      await updateUser.mutateAsync({ id: user.id, roleId });
      const label = roles.data?.find((r) => r.id === roleId)?.label ?? "novo papel";
      addToast(`${user.name} agora é ${label}.`, "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao alterar o papel do usuário."), "error");
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="min-w-0">
            <CardTitle className="text-lg">Usuários</CardTitle>
            <CardDescription>Gerencie os membros da equipe</CardDescription>
          </div>
          <Can permission="users:create" mode="disable">
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              Convidar
            </Button>
          </Can>
        </CardHeader>
        <CardContent>
          <UsersList
            users={users}
            isLoading={isLoading}
            isError={isError}
            error={error}
            roles={roles.data ?? []}
            currentUserId={profile.data?.id}
            onToggleStatus={handleToggleStatus}
            onChangeRole={handleChangeRole}
            isMutating={updateUser.isPending}
          />
        </CardContent>
      </Card>

      <InviteUserDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </>
  );
}

// ─── List ───────────────────────────────────────────────────────────────

interface UsersListProps {
  users: TenantUser[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  roles: TenantRole[];
  currentUserId: string | undefined;
  onToggleStatus: (user: TenantUser) => void;
  onChangeRole: (user: TenantUser, roleId: string) => void;
  isMutating: boolean;
}

function UsersList({
  users,
  isLoading,
  isError,
  error,
  roles,
  currentUserId,
  onToggleStatus,
  onChangeRole,
  isMutating,
}: UsersListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando usuários...
      </div>
    );
  }

  // AE-28: a request that failed is not an empty list.
  if (isError) {
    return isPermissionError(error) ? (
      <PermissionDeniedState subject="os usuários" />
    ) : (
      <p className="py-8 text-sm text-destructive">
        {getMutationErrorMessage(error, "Não foi possível carregar os usuários.")}
      </p>
    );
  }

  if (users.length === 0) {
    return <p className="py-8 text-sm text-muted-foreground">Nenhum usuário cadastrado.</p>;
  }

  return (
    <div className="divide-y">
      {users.map((user) => (
        <UserRow
          key={user.id}
          user={user}
          roles={roles}
          isSelf={user.id === currentUserId}
          isMutating={isMutating}
          onToggleStatus={onToggleStatus}
          onChangeRole={onChangeRole}
        />
      ))}
    </div>
  );
}
