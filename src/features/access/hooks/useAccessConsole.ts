import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { accessApi } from '../api/accessApi'

export function useRoles(institutionId: string) {
  return useQuery({
    queryKey: ['access', institutionId, 'roles'],
    queryFn: () => accessApi.listRoles(),
    enabled: !!institutionId,
  })
}

export function useRoleTemplates(institutionId: string) {
  return useQuery({
    queryKey: ['access', institutionId, 'role-templates'],
    queryFn: () => accessApi.getRoleTemplates(),
    enabled: !!institutionId,
  })
}

export function usePermissionCatalog(institutionId: string) {
  return useQuery({
    queryKey: ['access', institutionId, 'permission-catalog'],
    queryFn: () => accessApi.getPermissionCatalog(),
    enabled: !!institutionId,
  })
}

export function useAssignments(institutionId: string, params?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['access', institutionId, 'assignments', params],
    queryFn: () => accessApi.listAssignments(params),
    enabled: !!institutionId,
  })
}

export function useAccessUsers(institutionId: string, params?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['access', institutionId, 'users', params],
    queryFn: () => accessApi.listUsers(params),
    enabled: !!institutionId,
  })
}

export function useEffectiveAccess(institutionId: string, userId: string) {
  return useQuery({
    queryKey: ['access', institutionId, 'effective-access', userId],
    queryFn: () => accessApi.getEffectiveAccess(userId),
    enabled: !!institutionId && !!userId,
  })
}

export function useAuditLog(institutionId: string, params?: Record<string, unknown>) {
  return useQuery({
    queryKey: ['access', institutionId, 'audit-log', params],
    queryFn: () => accessApi.getAuditLog(params),
    enabled: !!institutionId,
  })
}

export function useAccessMutations(institutionId: string) {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['access', institutionId] })
  }
  return {
    createRole: useMutation({ mutationFn: (b: import('../types').SaveRoleRequest) => accessApi.createRole(b), onSuccess: invalidate }),
    updateRole: useMutation({ mutationFn: ({ key, body }: { key: string; body: import('../types').SaveRoleRequest }) => accessApi.updateRole(key, body), onSuccess: invalidate }),
    deleteRole: useMutation({ mutationFn: (key: string) => accessApi.deleteRole(key), onSuccess: invalidate }),
    cloneRole: useMutation({ mutationFn: ({ key, body }: { key: string; body: { new_role_key: string; new_name?: string } }) => accessApi.cloneRole(key, body), onSuccess: invalidate }),
    resetRole: useMutation({ mutationFn: (key: string) => accessApi.resetRole(key), onSuccess: invalidate }),
    saveCapabilities: useMutation({ mutationFn: ({ key, caps }: { key: string; caps: Record<string, boolean> }) => accessApi.saveCapabilities(key, caps), onSuccess: invalidate }),
    createAssignment: useMutation({ mutationFn: (b: import('../types').CreateAccessAssignmentRequest) => accessApi.createAssignment(b), onSuccess: invalidate }),
    deleteAssignment: useMutation({ mutationFn: (id: string) => accessApi.deleteAssignment(id), onSuccess: invalidate }),
    provision: useMutation({ mutationFn: (b: { email: string; name: string; role_key: string; campus_ids: string[]; confirm_high_privilege: boolean }) => accessApi.provision(b), onSuccess: invalidate }),
    deactivateUser: useMutation({ mutationFn: (id: string) => accessApi.deactivateUser(id), onSuccess: invalidate }),
    resetPassword: useMutation({ mutationFn: (id: string) => accessApi.resetPassword(id), onSuccess: invalidate }),
  }
}

export function useInvitations(institutionId: string, params?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: ['access', institutionId, 'invitations', params],
    queryFn: () => accessApi.listInvitations(params),
    enabled: !!institutionId,
  })
}

export function useInvitationMutations(institutionId: string) {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['access', institutionId, 'invitations'] })
  return {
    create: useMutation({ mutationFn: (b: import('../types').CreateInvitationRequest) => accessApi.createInvitation(b), onSuccess: invalidate }),
    revoke: useMutation({ mutationFn: (id: string) => accessApi.revokeInvitation(id), onSuccess: invalidate }),
  }
}

export function useAcceptInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { token: string }) => accessApi.acceptInvitation(b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'context'] }),
  })
}

export function useChangePassword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (b: { new_password: string }) => accessApi.changePassword(b),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'context'] }),
  })
}
