// A revision belongs to one authenticated session and one confirmed cloud snapshot.
// Never fetch a newer revision and silently replay a conflicting local write.
export class PreferenceAutoSave<T extends Record<string, boolean | number | string>> {
  private revision: number;
  private confirmed: string;
  constructor(readonly accountId: string, readonly token: string, revision: number, preferences: T) {
    this.revision = revision;
    this.confirmed = JSON.stringify(preferences);
  }
  matches(accountId: string | null, token: string | null): boolean {
    return accountId === this.accountId && token === this.token;
  }
  next(preferences: T): {revision: number; preferences: T} | null {
    return JSON.stringify(preferences) === this.confirmed ? null : {revision: this.revision, preferences: {...preferences}};
  }
  confirm(sent: {revision: number; preferences: T}, result: {revision: number; preferences: T | null}): void {
    if (sent.revision !== this.revision || result.revision !== this.revision + 1 || JSON.stringify(result.preferences) !== JSON.stringify(sent.preferences)) {
      throw new Error('Cloud settings not confirmed.');
    }
    this.revision = result.revision;
    this.confirmed = JSON.stringify(sent.preferences);
  }
}
