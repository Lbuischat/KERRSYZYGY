import { WorldController } from "./world.controller";
import { Types } from "mongoose";
describe("Visual discovery persistence", () => {
  it("uses authenticated save only and merges without changing progression", async () => {
    const account = "000000000000000000000001";
    const req = { headers: {}, user: { sub: account } };
    const filter = { user_id: new Types.ObjectId(account), slot: "main" };
    let regions = ["village"];
    const read = () => ({
      select: (field: string) => {
        expect(field).toBe("visual_discoveries");
        return {
          lean: () => ({ exec: async () => ({ visual_discoveries: regions }) }),
        };
      },
    });
    const model = {
      findOne: jest.fn((f) => {
        expect(f).toEqual(filter);
        return read();
      }),
      findOneAndUpdate: jest.fn((f, u) => {
        expect(f).toEqual(filter);
        expect(Object.keys(u)).toEqual(["$addToSet"]);
        regions = [
          ...new Set([...regions, ...u.$addToSet.visual_discoveries.$each]),
        ];
        return read();
      }),
    };
    const controller = new WorldController(model as any);
    await expect(controller.get(req)).resolves.toEqual({
      regions: ["village"],
    });
    await expect(controller.patch(req, { regions: ["farm"] })).resolves.toEqual(
      { regions: ["village", "farm"] },
    );
    await expect(controller.patch(req, { regions: ["farm"] })).resolves.toEqual(
      { regions: ["village", "farm"] },
    );
    await expect(
      controller.patch(req, { regions: ["farm"], credits: 100 }),
    ).rejects.toThrow();
    await expect(controller.get({ headers: {} })).rejects.toThrow();
    expect(model.findOneAndUpdate).toHaveBeenCalledTimes(2);
  });
});
