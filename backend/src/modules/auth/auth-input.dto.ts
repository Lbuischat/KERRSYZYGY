import {
  BadRequestException,
  PipeTransform,
  UnauthorizedException,
} from '@nestjs/common';

export interface LoginDto {
  email: string;
  password: string;
}

export interface CreateAccountDto extends LoginDto {
  username: string;
}

export interface GoogleLoginDto {
  credential: string;
}

// Reusable boundary validation without additional runtime dependencies.
export class DtoPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly parse: (value: unknown) => T) {}

  transform(value: unknown): T {
    return this.parse(value);
  }
}

function exactBody(value: unknown, fields: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Invalid request body.');
  }
  const data = value as Record<string, unknown>;
  if (
    Object.keys(data).some((key) => !fields.includes(key)) ||
    fields.some((key) => !Object.prototype.hasOwnProperty.call(data, key))
  ) {
    throw new BadRequestException('Invalid request fields.');
  }
  return data;
}

export function parseCreateAccount(value: unknown): CreateAccountDto {
  const { username, email, password } = exactBody(value, [
    'username',
    'email',
    'password',
  ]);
  if (
    typeof username !== 'string' ||
    !username.trim() ||
    username.trim().length > 100
  ) {
    throw new BadRequestException('Invalid username.');
  }
  if (
    typeof email !== 'string' ||
    email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw new BadRequestException('Invalid email address.');
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new BadRequestException('Invalid password length.');
  }
  return { username: username.trim(), email: email.trim(), password };
}

export function parseLogin(value: unknown): LoginDto {
  const { email, password } = exactBody(value, ['email', 'password']);
  if (
    typeof email !== 'string' ||
    !email.trim() ||
    email.trim().length > 254 ||
    typeof password !== 'string' ||
    !password ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new UnauthorizedException('Invalid email or password.');
  }
  // Do not normalize case or modify passwords; existing accounts must still work.
  return { email: email.trim(), password };
}

export function parseGoogleLogin(value: unknown): GoogleLoginDto {
  const { credential } = exactBody(value, ['credential']);
  if (
    typeof credential !== 'string' ||
    !credential.trim() ||
    credential.length > 16384
  ) {
    throw new UnauthorizedException('Invalid Google credential.');
  }
  // Signature, audience and identity are still verified by UsersService.
  return { credential };
}

export interface ChangeUsernameDto { username: string; }
export interface ChangePasswordDto { currentPassword: string; newPassword: string; }

export function parseChangeUsername(value: unknown): ChangeUsernameDto {
  const { username } = exactBody(value, ['username']);
  if (typeof username !== 'string' || !username.trim() || username.trim().length > 100 || /[\u0000-\u001f\u007f]/u.test(username)) {
    throw new BadRequestException('Invalid username.');
  }
  return { username: username.trim() };
}

export function parseChangePassword(value: unknown): ChangePasswordDto {
  const { currentPassword, newPassword } = exactBody(value, ['currentPassword', 'newPassword']);
  if (typeof currentPassword !== 'string' || !currentPassword || Buffer.byteLength(currentPassword, 'utf8') > 72 ||
      typeof newPassword !== 'string' || newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72 ||
      currentPassword === newPassword) {
    throw new BadRequestException('Invalid password change.');
  }
  return { currentPassword, newPassword };
}
