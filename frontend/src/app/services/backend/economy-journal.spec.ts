import {
  EconomyJournal,
  validateIntent,
  receiptMatches,
} from "./economy-journal";
import type { EconomyIntent } from "./economy-journal";
const a = "mongo-000000000000000000000001",
  b = "mongo-000000000000000000000002";
const intent: EconomyIntent = {
  accountId: a,
  operation: "shop",
  itemCode: "copper-filament",
  quantity: 1,
  requestId: "test-request-12345678",
};
const receipt = {
  _id: "000000000000000000000003",
  request_id: intent.requestId,
  merchant: "shop",
  action: "buy",
  quantity: 1,
};
function fixture() {
  const rows = new Map<string, string>();
  const storage = {
    getItem: (k: string) => rows.get(k) ?? null,
    setItem: (k: string, v: string) => {
      rows.set(k, v);
    },
    removeItem: (k: string) => {
      rows.delete(k);
    },
  };
  return { storage, rows, journal: new EconomyJournal(storage) };
}
describe("Economy journal", () => {
  it("recovers the same ID after recreation", () => {
    const f = fixture();
    f.journal.reserve(intent);
    expect(new EconomyJournal(f.storage).read(a)).toEqual(intent);
  });
  it("keeps separate account journals", () => {
    const f = fixture();
    f.journal.reserve(intent);
    expect(f.journal.read(b)).toBeNull();
    f.journal.reserve({ ...intent, accountId: b });
    expect(f.journal.read(a)).toEqual(intent);
  });
  it("rejects a second unresolved operation but accepts retry", () => {
    const f = fixture();
    f.journal.reserve(intent);
    expect(() => f.journal.reserve(intent)).not.toThrow();
    expect(() =>
      f.journal.reserve({ ...intent, requestId: "different-request-123456" }),
    ).toThrow();
  });
  it("does not clear on missing or mismatched receipt", () => {
    const f = fixture();
    f.journal.reserve(intent);
    expect(() => f.journal.acknowledge(intent, null)).toThrow();
    expect(() =>
      f.journal.acknowledge(intent, { ...receipt, merchant: "guild" }),
    ).toThrow();
    expect(f.journal.read(a)).toEqual(intent);
  });
  it("clears only the matching operation", () => {
    const f = fixture();
    f.journal.reserve(intent);
    expect(receiptMatches(intent, receipt)).toBe(true);
    f.journal.acknowledge(intent, receipt);
    expect(f.journal.read(a)).toBeNull();
  });
  it("rejects unexpected fields and forged accounts", () => {
    expect(() => validateIntent({ ...intent, token: "fake" }, a)).toThrow();
    expect(() => validateIntent(intent, b)).toThrow();
  });
  it("fails closed when storage is unavailable", () => {
    const f = fixture();
    const journal = new EconomyJournal({
      ...f.storage,
      setItem: () => {
        throw new Error("storage blocked");
      },
    });
    expect(() => journal.reserve(intent)).toThrow();
  });
});
