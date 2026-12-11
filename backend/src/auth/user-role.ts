export const USER_ROLES = ['user', 'dev_primary', 'dev_secondary'] as const;
export type UserRole = typeof USER_ROLES[number];
export const TEST_ROLES = ['dev_primary', 'dev_secondary'] as const;
export type TestRole = typeof TEST_ROLES[number];
export function isTestRole(role: unknown): role is TestRole {
  return role === 'dev_primary' || role === 'dev_secondary';
}
// Legacy users have no role. Unknown roles never receive elevated permissions.
export function effectiveRole(role: unknown, testMode: boolean): UserRole {
  return testMode && isTestRole(role) ? role : 'user';
}
