import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AppController } from '../../app.controller';
import { UsersController } from '../../modules/accounts/users.controller';
import { UserSchema } from '../../modules/accounts/user.schema';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard';
import { IS_PUBLIC_KEY, Public } from './public.decorator';

class TestRoutes {
  @Public()
  open() {}

  restricted() {}
}

describe('Default authentication and account privacy', () => {
  const secret = 'unit-test-only-not-a-production-secret';
  const jwt = new JwtService({ secret, signOptions: { algorithm: 'HS256' } });
  const guard = new JwtAuthGuard(jwt, new Reflector());
  const userId = '000000000000000000000001';

  function context(
    handler: (...args: never[]) => unknown,
    request: AuthenticatedRequest,
    controller = TestRoutes,
  ) {
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('allows explicitly public routes without a token', async () => {
    await expect(
      guard.canActivate(context(TestRoutes.prototype.open, { headers: {} })),
    ).resolves.toBe(true);
  });

  it('rejects a route without explicit public metadata and without a token', async () => {
    await expect(
      guard.canActivate(
        context(TestRoutes.prototype.restricted, { headers: {} }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('authenticates a valid token and assigns its identity', async () => {
    const token = await jwt.signAsync({ sub: userId }, { expiresIn: '1h' });
    const request: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${token}` },
    };
    await expect(
      guard.canActivate(context(TestRoutes.prototype.restricted, request)),
    ).resolves.toBe(true);
    expect(request.user).toEqual({ sub: userId });
  });

  it('rejects expired tokens and invalid identities', async () => {
    for (const token of [
      await jwt.signAsync({ sub: userId }, { expiresIn: -1 }),
      await jwt.signAsync({ sub: 'invalid' }, { expiresIn: '1h' }),
    ]) {
      await expect(
        guard.canActivate(
          context(TestRoutes.prototype.restricted, {
            headers: { authorization: `Bearer ${token}` },
          }),
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });

  it('keeps login, signup and health routes public while protecting user queries', () => {
    const reflector = new Reflector();
    const routes = [
      AppController.prototype.getHello,
      AppController.prototype.getTest,
      UsersController.prototype.createUser,
      UsersController.prototype.login,
      UsersController.prototype.googleLogin,
    ];
    for (const handler of routes)
      expect(reflector.get(IS_PUBLIC_KEY, handler)).toBe(true);
    for (const handler of [
      UsersController.prototype.findUser,
      UsersController.prototype.getProfile,
    ]) {
      expect(reflector.get(IS_PUBLIC_KEY, handler)).toBeUndefined();
    }
  });

  it('excludes password hashes from normal Mongoose queries', () => {
    expect(UserSchema.path('password').options.select).toBe(false);
  });
});
