import {
  observationImage,
  ObservatoryService,
  parseObservationUnlock,
} from './observatory.service';
const uid = '000000000000000000000001';
const observation = {
  date: '2014-09-26',
  title: 'MAVEN at Mars',
  explanation: 'Test',
  media_type: 'image',
  hdurl: 'https://science.nasa.gov/iuvsMaven_annotated.png',
  permalink: 'https://science.nasa.gov/test',
  credit: 'NASA / Colorado',
};
function fixture(credits = 100, raw = observation) {
  const expiresAt = Date.now() + 3600000;
  const state: {
    credits: number;
    astronomical_observation_id?: string;
    astronomical_observation_expires_at?: number;
  } = { credits };
  const query = (v: unknown) => ({
    select() {
      return this;
    },
    lean() {
      return this;
    },
    exec: async () => v,
  });
  const saves = {
    findOne: jest.fn((f) =>
      query(String(f.user_id) === uid ? { ...state } : null),
    ),
    findOneAndUpdate: jest.fn((f, u) => {
      if (
        String(f.user_id) !== uid ||
        state.credits < f.credits.$gte ||
        state.astronomical_observation_id ===
          u.$set.astronomical_observation_id ||
        (state.astronomical_observation_expires_at ?? 0) >=
          u.$set.astronomical_observation_expires_at
      )
        return query(null);
      state.credits += u.$inc.credits;
      Object.assign(state, u.$set);
      return query({ ...state });
    }),
  };
  const service = new ObservatoryService(
    ...([
      { getCurrentObservation: async () => ({ observation: raw, expiresAt }) },
      saves,
    ] as unknown as ConstructorParameters<typeof ObservatoryService>),
  );
  return {
    service,
    state,
    saves,
    body: { observationId: `${raw.date}:${expiresAt}` },
  };
}
describe('Sirius server-side entitlement', () => {
  it('retains allowlist and refuses unsupported image rights or hosts', () => {
    expect(observationImage(observation)).toBe(observation.hdurl);
    expect(
      observationImage({ ...observation, copyright: 'Third party' }),
    ).toBeUndefined();
    expect(
      observationImage({
        ...observation,
        hdurl: 'https://example.com/iuvsMaven_annotated.png',
      }),
    ).toBeUndefined();
  });
  it('rejects client price and wrong observation', async () => {
    const f = fixture();
    expect(() => parseObservationUnlock({ ...f.body, price: 1 })).toThrow();
    await expect(
      f.service.unlock(uid, { observationId: '2014-09-29:1234567890123' }),
    ).rejects.toThrow();
    expect(f.state.credits).toBe(100);
  });
  it('charges only once even across concurrent calls', async () => {
    const f = fixture();
    const results = await Promise.all([
      f.service.unlock(uid, f.body),
      f.service.unlock(uid, f.body),
    ]);
    expect(results.every((r) => r.unlocked)).toBe(true);
    expect(f.state.credits).toBe(50);
    expect((await f.service.getStatus(uid)).unlocked).toBe(true);
  });
  it('rejects insufficient balance and different identity', async () => {
    const f = fixture(10);
    await expect(f.service.unlock(uid, f.body)).rejects.toThrow();
    await expect(
      f.service.unlock('000000000000000000000009', f.body),
    ).rejects.toThrow();
    expect(f.state.credits).toBe(10);
  });
  it('leaves free preview free', async () => {
    const f = fixture(100, { ...observation, credit: 'Copyright other' });
    expect(await f.service.unlock(uid, f.body)).toMatchObject({
      balance: 100,
      freePreview: true,
      unlocked: true,
      price: 0,
    });
    expect(f.saves.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
