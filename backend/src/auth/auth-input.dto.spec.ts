import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import {
  DtoPipe,
  parseCreateAccount,
  parseLogin,
  parseGoogleLogin,
} from './auth-input.dto';

const login = { email: 'Example@example.test', password: ' secret123 ' };
const signup = { ...login, username: ' Example ' };

describe('Authentication DTO boundary', () => {
  it('accepts signup and preserves the original password and email case', () => {
    expect(new DtoPipe(parseCreateAccount).transform(signup)).toEqual({
      ...login,
      username: 'Example',
    });
  });
  it('accepts login and trims only the email', () => {
    expect(parseLogin({ ...login, email: ` ${login.email} ` })).toEqual(login);
  });
  it('rejects missing, non-object and extra fields', () => {
    for (const data of [
      null,
      [],
      {},
      { ...signup, credits: 100 },
      { ...signup, role: 'admin' },
    ]) {
      expect(() => parseCreateAccount(data)).toThrow(BadRequestException);
    }
  });
  it('rejects invalid signup strings and oversized UTF-8 passwords', () => {
    for (const data of [
      { ...signup, username: ' ' },
      { ...signup, email: 'invalid' },
      { ...signup, password: 'short' },
      { ...signup, password: 'é'.repeat(37) },
    ]) {
      expect(() => parseCreateAccount(data)).toThrow(BadRequestException);
    }
  });
  it('rejects query operators in authentication data', () => {
    expect(() => parseLogin({ ...login, email: { $ne: null } })).toThrow(
      UnauthorizedException,
    );
    expect(() => parseLogin({ ...login, password: { $gt: '' } })).toThrow(
      UnauthorizedException,
    );
  });
  it('validates the Google request shape without claiming to verify the token', () => {
    expect(parseGoogleLogin({ credential: 'test-token' })).toEqual({
      credential: 'test-token',
    });
    expect(() => parseGoogleLogin({ credential: ' ' })).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      parseGoogleLogin({ credential: 'test-token', userId: 'other' }),
    ).toThrow(BadRequestException);
  });
});
