export const TEST_DATABASE = 'kerrsyzygy_test';
export interface ConfigReader { get<T = string>(key: string): T | undefined }

export function testMode(config: ConfigReader): boolean {
  const flag = config.get('KERR_TEST_MODE');
  if (flag !== undefined && flag !== '' && flag !== '0' && flag !== '1') {
    throw new Error('KERR_TEST_MODE must be 0 or 1.');
  }
  if (flag === '1' && config.get('NODE_ENV') === 'production') {
    throw new Error('Test mode cannot run in production.');
  }
  return flag === '1';
}

export function databaseOptions(config: ConfigReader) {
  if (!testMode(config)) return { uri: config.get('MONGODB_URI') };
  const uri = config.get('KERR_TEST_MONGODB_URI');
  if (!uri || !/^mongodb(?:\+srv)?:\/\//.test(uri)) {
    throw new Error('Set KERR_TEST_MONGODB_URI to a dedicated test connection.');
  }
  // Fixed database name: a path in the URI cannot redirect test writes to production.
  return { uri, dbName: TEST_DATABASE };
}

export function jwtSettings(config: ConfigReader) {
  if (!testMode(config)) {
    const secret = config.get('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET is required.');
    return { secret };
  }
  const secret = config.get('KERR_TEST_JWT_SECRET');
  if (!secret || secret.length < 32 || secret === config.get('JWT_SECRET')) {
    throw new Error('Use a separate test JWT secret of at least 32 characters.');
  }
  return { secret, issuer: 'kerrsyzygy-test', audience: 'kerrsyzygy-test' };
}
