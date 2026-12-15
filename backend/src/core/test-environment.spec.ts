import { databaseOptions, jwtSettings, testMode, TEST_DATABASE } from './test-environment';
import { effectiveRole, isTestRole } from './security/user-role';
import { parseCreateAccount } from '../modules/auth/auth-input.dto';

const config = (values: Record<string,string>) => ({ get<T = string>(key: string): T | undefined { return values[key] as T | undefined; } });
describe('Isolated test roles', () => {
  it('preserves ordinary and legacy accounts', () => {
    expect(effectiveRole(undefined,false)).toBe('user');
    expect(effectiveRole('admin',true)).toBe('user');
    expect(effectiveRole('dev_primary',false)).toBe('user');
    expect(effectiveRole('dev_secondary',true)).toBe('dev_secondary');
    expect(isTestRole('guest')).toBe(false);
  });
  it('never grants roles through public signup', () => {
    expect(() => parseCreateAccount({username:'test',email:'test@example.test',password:'long-password',role:'dev_primary'})).toThrow();
  });
  it('keeps the normal URI unchanged', () => {
    expect(databaseOptions(config({MONGODB_URI:'mongodb://example/kerrsyzygy'}))).toEqual({uri:'mongodb://example/kerrsyzygy'});
  });
  it('forces a separate test database even if URI specifies another DB', () => {
    expect(databaseOptions(config({KERR_TEST_MODE:'1',KERR_TEST_MONGODB_URI:'mongodb://example/kerrsyzygy'}))).toEqual({uri:'mongodb://example/kerrsyzygy',dbName:TEST_DATABASE});
  });
  it('does not fall back to the normal database or secret', () => {
    expect(() => databaseOptions(config({KERR_TEST_MODE:'1',MONGODB_URI:'mongodb://example/normal'}))).toThrow();
    expect(() => jwtSettings(config({KERR_TEST_MODE:'1',JWT_SECRET:'a'.repeat(32),KERR_TEST_JWT_SECRET:'a'.repeat(32)}))).toThrow();
    expect(() => jwtSettings(config({KERR_TEST_MODE:'1'}))).toThrow();
  });
  it('rejects production test mode and malformed flags', () => {
    expect(() => testMode(config({KERR_TEST_MODE:'1',NODE_ENV:'production'}))).toThrow();
    expect(() => testMode(config({KERR_TEST_MODE:'true'}))).toThrow();
  });
});
