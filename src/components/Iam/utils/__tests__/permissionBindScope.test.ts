import { describe, expect, it } from 'vitest';
import { isPermissionBindableForRole } from '../permissionBindScope';

describe('isPermissionBindableForRole', () => {
  it('shared role only binds shared permissions', () => {
    expect(isPermissionBindableForRole({ tenantId: null }, null)).toBe(true);
    expect(isPermissionBindableForRole({ tenantId: undefined }, null)).toBe(true);
    expect(isPermissionBindableForRole({ tenantId: 't1' }, null)).toBe(false);
  });

  it('tenant role binds own tenant and shared permissions', () => {
    expect(isPermissionBindableForRole({ tenantId: 't1' }, 't1')).toBe(true);
    expect(isPermissionBindableForRole({ tenantId: null }, 't1')).toBe(true);
    expect(isPermissionBindableForRole({ tenantId: 't2' }, 't1')).toBe(false);
  });
});
