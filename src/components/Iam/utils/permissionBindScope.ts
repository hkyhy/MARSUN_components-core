import type { IamPermission } from '../types';

/**
 * 与 SSO setRolePermissions 的租户规则对齐：共享角色（tenantId=null）只可绑共享权限，
 * 租户角色可绑本租户副本 + 共享权限；其余租户副本保存会报「permissionIds 含无效项」。
 */
export function isPermissionBindableForRole(
  permission: Pick<IamPermission, 'tenantId'>,
  roleTenantId: string | null | undefined,
): boolean {
  const permTenantId = permission.tenantId ?? null;
  if (!roleTenantId) return permTenantId === null;
  return permTenantId === null || permTenantId === roleTenantId;
}
