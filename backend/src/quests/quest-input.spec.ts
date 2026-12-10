import {
  parsePersonalQuest,
  parseQuestCommand,
  questTransition,
} from "./quest-input";
import { QuestsService } from "./quests.service";
import { Types } from "mongoose";
const draft = {
  clientId: "test-quest-00000001",
  title: "Tarefa de teste",
  details: "",
  mode: "focus",
  difficulty: "easy",
  durationSeconds: 60,
  syncConsent: true,
};
const a = "000000000000000000000001",
  b = "000000000000000000000002",
  id = "000000000000000000000003";
describe("Personal quest persistence", () => {
  it("requires consent and rejects economy, owner or private task fields", () => {
    expect(parsePersonalQuest(draft).title).toBe(draft.title);
    for (const value of [
      { ...draft, syncConsent: false },
      { ...draft, credits: 100 },
      { ...draft, save_id: a },
      { ...draft, privateQuest: true },
      { ...draft, durationSeconds: 0 },
      { ...draft, title: "" },
    ])
      expect(() => parsePersonalQuest(value)).toThrow();
  });
  it("uses server time and prevents premature completion", () => {
    const q = {
      status: "pending",
      mode: "focus",
      duration_seconds: 60,
      ends_at: null,
    };
    const start = questTransition(q, "start", new Date(1000));
    expect(start.ends_at).toEqual(new Date(61000));
    expect(() =>
      questTransition(
        { ...q, status: "active", ends_at: new Date(61000) },
        "complete",
        new Date(60999),
      ),
    ).toThrow();
    expect(
      questTransition(
        { ...q, status: "active", ends_at: new Date(61000) },
        "complete",
        new Date(61000),
      ).status,
    ).toBe("completed");
    expect(() =>
      questTransition(
        { ...q, status: "completed" },
        "complete",
        new Date(61000),
      ),
    ).toThrow();
    expect(() =>
      parseQuestCommand({ action: "complete", revision: 0, completed_at: 1 }),
    ).toThrow();
  });
  it("scopes all changes to the authenticated save and rejects stale revisions", async () => {
    const stored = {
      status: "pending",
      mode: "normal",
      duration_seconds: 0,
      ends_at: null,
      revision: 0,
    };
    const model = {
      findOne: jest.fn((f) => ({
        exec: async () => (String(f.save_id) === a ? stored : null),
      })),
      findOneAndUpdate: jest.fn((f, u) => ({
        exec: async () => {
          expect(String(f.save_id)).toBe(a);
          expect(f.revision).toBe(0);
          expect(u.$set.status).toBe("completed");
          return { ...stored, ...u.$set, revision: 1 };
        },
      })),
    };
    const service = new QuestsService(
      {
        getCurrentSave: async (u: string) => ({ _id: new Types.ObjectId(u) }),
      } as any,
      model as any,
    );
    await expect(
      service.change(b, id, { action: "complete", revision: 0 }),
    ).rejects.toThrow("Quest not found");
    await expect(
      service.change(a, id, { action: "complete", revision: 1 }),
    ).rejects.toThrow("Quest changed");
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    await expect(
      service.change(a, id, { action: "complete", revision: 0 }),
    ).resolves.toMatchObject({ status: "completed", revision: 1 });
  });
  it("requires a unique index and reuses the same task on retries", async () => {
    let indexed = false;
    let row: any = null;
    let writes = 0;
    const model = {
      init: async () => {},
      listIndexes: async () =>
        indexed
          ? [
              {
                unique: true,
                key: { save_id: 1, client_id: 1 },
                partialFilterExpression: { kind: "personal" },
              },
            ]
          : [],
      findOneAndUpdate: (key, u) => ({
        exec: async () => {
          expect(String(key.save_id)).toBe(a);
          if (!row) {
            writes++;
            row = { ...u.$setOnInsert, get: (k: string) => row[k] };
          }
          return row;
        },
      }),
    };
    const service = new QuestsService(
      { getCurrentSave: async () => ({ _id: new Types.ObjectId(a) }) } as any,
      model as any,
    );
    await expect(service.create(a, draft)).rejects.toThrow(
      "Quest storage is not ready",
    );
    indexed = true;
    await service.create(a, draft);
    await service.create(a, draft);
    expect(writes).toBe(1);
    await expect(
      service.create(a, { ...draft, title: "Outro teste" }),
    ).rejects.toThrow("Quest ID already used");
  });
});
