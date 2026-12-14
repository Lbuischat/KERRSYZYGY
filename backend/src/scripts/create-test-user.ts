// Local, explicitly invoked provisioning command. Never exposed through HTTP.
import { createConnection } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserSchema } from '../modules/accounts/user.schema';
import { databaseOptions, jwtSettings, testMode, TEST_DATABASE } from '../core/test-environment';
import { isTestRole } from '../core/security/user-role';

async function main() {
  const config = { get<T = string>(key: string): T | undefined { return process.env[key] as T | undefined; } };
  if (!testMode(config)) throw new Error('Provisioning requires KERR_TEST_MODE=1.');
  jwtSettings(config);
  const role = process.argv[2];
  if (!isTestRole(role) || process.argv.length !== 3) throw new Error('Choose dev_primary or dev_secondary.');
  const password = process.env.KERR_NEW_TEST_PASSWORD;
  if (!password || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Provide KERR_NEW_TEST_PASSWORD (12+ characters, max 72 bytes).');
  }
  const email = role === 'dev_primary' ? 'dev1@kerrsyzygy.test' : 'dev2@kerrsyzygy.test';
  const options = databaseOptions(config);
  const connection = createConnection(options.uri!, { dbName: TEST_DATABASE, serverSelectionTimeoutMS: 10000 });
  try {
    await connection.asPromise();
    if (connection.name !== TEST_DATABASE) throw new Error('Unexpected database.');
    const users = connection.model(User.name, UserSchema);
    await users.init();
    if (await users.exists({ email })) throw new Error('Account already exists; no changes made.');
    await users.create({ email, username: role === 'dev_primary' ? 'Dev Primary' : 'Dev Secondary', password: await bcrypt.hash(password, 12), role });
    console.log(`Created ${email} in ${TEST_DATABASE}. Save initializes on first login.`);
  } finally { await connection.close(); }
}
main().catch(() => { console.error('Provisioning failed. Check test settings, network, password policy or existing account. No existing account is overwritten.'); process.exitCode = 1; });
