import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles, RolesGuard } from './roles.guard';
import type { UsersService } from '../../modules/accounts/users.service';

class Routes {
  @Roles('dev_primary','dev_secondary') both() {}
  @Roles('dev_primary') primary() {}
  ordinary() {}
}
function context(handler: keyof Routes, sub?: string): ExecutionContext {
  return {getHandler:()=>Routes.prototype[handler],getClass:()=>Routes,
    switchToHttp:()=>({getRequest:()=>({user:sub ? {sub, role:'dev_primary'} : undefined})})} as unknown as ExecutionContext;
}
function guard(role: string) {
  return new RolesGuard(new Reflector(), {findUserById: async () => ({role})} as unknown as UsersService);
}
describe('RolesGuard reads the current database role', () => {
  it('allows both developers on the shared dev route', async () => {
    for(const role of ['dev_primary','dev_secondary']) await expect(guard(role).canActivate(context('both','id'))).resolves.toBe(true);
  });
  it('prevents secondary developer from accessing primary-only capabilities', async () => {
    await expect(guard('dev_secondary').canActivate(context('primary','id'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard('dev_primary').canActivate(context('primary','id'))).resolves.toBe(true);
  });
  it('rejects a regular user even if a client-supplied role claims primary access', async () => {
    await expect(guard('user').canActivate(context('both','id'))).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects missing authentication or missing role metadata', async () => {
    await expect(guard('dev_primary').canActivate(context('both'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard('dev_primary').canActivate(context('ordinary','id'))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
