import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  parsePreferencesUpdate,
} from "./preferences";
import { SavesService } from "./saves.service";
import { Types } from "mongoose";
const user = "000000000000000000000001";
const draft = {
  revision: 0,
  preferences: { ...DEFAULT_PREFERENCES },
  syncConsent: true,
};
function fixture() {
  const query = {
    exec: jest.fn(async (): Promise<unknown> => ({
      preferences_revision: 1,
      cloud_preferences: draft.preferences,
    })),
  };
  const model = { findOneAndUpdate: jest.fn(() => query) };
  const users = { findUserById: jest.fn(async () => ({})) };
  const service = new SavesService(
    ...([model, users] as unknown as ConstructorParameters<
      typeof SavesService
    >),
  );
  return { service, model, query, users };
}
describe("Cloud preferences", () => {
  it("validates all defaults and rejects unknown economy and position fields", () => {
    expect(parsePreferences(DEFAULT_PREFERENCES)).toEqual(DEFAULT_PREFERENCES);
    expect(() =>
      parsePreferences({ ...DEFAULT_PREFERENCES, credits: 100 }),
    ).toThrow();
    expect(() =>
      parsePreferences({ ...DEFAULT_PREFERENCES, x: 100 }),
    ).toThrow();
  });
  it("requires explicit consent and checks ranges", () => {
    expect(() =>
      parsePreferencesUpdate({ ...draft, syncConsent: false }),
    ).toThrow();
    expect(() =>
      parsePreferences({ ...DEFAULT_PREFERENCES, difficulty: 0 }),
    ).toThrow();
    expect(() =>
      parsePreferences({ ...DEFAULT_PREFERENCES, masterVolume: 101 }),
    ).toThrow();
    expect(() =>
      parsePreferences({ ...DEFAULT_PREFERENCES, graphicsQuality: "invalid" }),
    ).toThrow();
  });
  it("writes only owner preferences and supports legacy saves without revision", async () => {
    const f = fixture();
    await expect(f.service.updatePreferences(user, draft)).resolves.toEqual({
      revision: 1,
      preferences: draft.preferences,
    });
    expect(f.model.findOneAndUpdate).toHaveBeenCalledWith(
      {
        user_id: new Types.ObjectId(user),
        slot: "main",
        $or: [
          { preferences_revision: 0 },
          { preferences_revision: { $exists: false } },
        ],
      },
      {
        $set: { cloud_preferences: draft.preferences },
        $inc: { preferences_revision: 1 },
      },
      { new: true, runValidators: true },
    );
  });
  it("rejects stale updates rather than overwriting a newer revision", async () => {
    const f = fixture();
    f.query.exec.mockResolvedValueOnce(null);
    await expect(
      f.service.updatePreferences(user, { ...draft, revision: 2 }),
    ).rejects.toThrow("Preferences changed");
  });
});
