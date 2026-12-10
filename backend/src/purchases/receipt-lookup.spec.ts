import { PurchasesService } from "./purchases.service";
import { PurchasesController } from "./purchases.controller";
import { Types } from "mongoose";
const user = "000000000000000000000001",
  saveId = new Types.ObjectId("000000000000000000000002"),
  requestId = "test-request-12345678";
function fixture() {
  const save = {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn(async () => ({ _id: saveId })),
  };
  const row = {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn(async (): Promise<unknown> => ({ request_id: requestId })),
  };
  const saves = { findOne: jest.fn(() => save) },
    purchases = { findOne: jest.fn(() => row) };
  const service = new PurchasesService(
    ...([{}, saves, {}, {}, purchases] as unknown as ConstructorParameters<
      typeof PurchasesService
    >),
  );
  return { service, saves, purchases, row };
}
describe("Receipt lookup", () => {
  it("uses only the owner save and original request ID", async () => {
    const f = fixture();
    await expect(f.service.getReceipt(user, requestId)).resolves.toEqual({
      receipt: { request_id: requestId },
    });
    expect(f.saves.findOne).toHaveBeenCalledWith({
      user_id: new Types.ObjectId(user),
      slot: "main",
    });
    expect(f.purchases.findOne).toHaveBeenCalledWith({
      save_id: saveId,
      request_id: requestId,
    });
  });
  it("returns null for missing receipt without issuing a mutation", async () => {
    const f = fixture();
    f.row.exec.mockResolvedValueOnce(null);
    await expect(f.service.getReceipt(user, requestId)).resolves.toEqual({
      receipt: null,
    });
  });
  it("rejects invalid IDs before any lookup", async () => {
    const f = fixture();
    await expect(f.service.getReceipt(user, "bad")).rejects.toThrow();
    expect(f.saves.findOne).not.toHaveBeenCalled();
  });
  it("requires a JWT identity in the controller", () => {
    const f = fixture();
    expect(() =>
      new PurchasesController(f.service).getReceipt({ headers: {} }, requestId),
    ).toThrow();
  });
});
