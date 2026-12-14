import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../modules/accounts/users.service';
import type { AuthenticatedRequest } from './jwt-auth.guard';
import type { UserRole } from './user-role';

const ROLES_KEY = 'kerr:roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly users: UsersService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    const userId = context.switchToHttp().getRequest<AuthenticatedRequest>().user?.sub;
    // The JWT authenticates identity; the current database role authorizes access.
    // No role is taken from client data, headers or local storage.
    if (!userId || !roles?.length || !roles.includes((await this.users.findUserById(userId)).role)) {
      throw new ForbiddenException('Insufficient role.');
    }
    return true;
  }
}
