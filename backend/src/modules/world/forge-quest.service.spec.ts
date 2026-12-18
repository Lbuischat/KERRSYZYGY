import { Types } from "mongoose";
import {
  ForgeQuestService,
  parseForgeQuestCommand,
  FORGE_QUEST_GEAR,
} from "./forge-quest.service";
const user = "000000000000000000000001";
const sid = new Types.ObjectId("000000000000000000000002");
function fixture() {
  let state: any = {
    _id: sid,
    user_id: new Types.ObjectId(user),
    slot: "main",
    start_completed: true,
    current_levels: 1,
    xp: 0,
    credits: 0,
    shop_xp: 0,
  };
  let stock: Record<string, number> = {};
  let failCode = "";
  const session = {
    withTransaction: async (fn: () => Promise<unknown>) => {
      const old = { ...state };
      const oldStock = { ...stock };
      try {
        return await fn();
      } catch (e) {
        state = old;
        stock = oldStock;
        throw e;
      }
    },
    endSession: jest.fn(async () => {}),
  };
  const read = (v: unknown) => ({
    exec: async () => v,
    session: (s: unknown) => {
      expect(s).toBe(session);
      return { exec: async () => v };
    },
  });
  const saves = {
    findOne: jest.fn((f) =>
      read(
        String(f.user_id) === user && f.slot === "main" ? { ...state } : null,
      ),
    ),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f._id).toEqual(sid);
        expect(String(f.user_id)).toBe(user);
        expect(o.session).toBe(session);
        Object.assign(state, u.$set);
        return { matchedCount: 1 };
      },
    })),
  };
  const items = { findOne: jest.fn((f) => read({ _id: f.code })) };
  const inventory = {
    findOne: jest.fn((f) => {
      expect(f.save_id).toEqual(sid);
      return read(
        stock[f.item_id] === undefined ? null : { quantity: stock[f.item_id] },
      );
    }),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f.save_id).toEqual(sid);
        expect(o.session).toBe(session);
        if (failCode === f.item_id) throw new Error("simulated failure");
        stock[f.item_id] = (stock[f.item_id] ?? 0) + u.$inc.quantity;
        return { matchedCount: 1 };
      },
    })),
  };
  const service = new ForgeQuestService(
    ...([
      { startSession: async () => session },
      saves,
      items,
      inventory,
      { ensureReady: async () => {} },
    ] as unknown as ConstructorParameters<typeof ForgeQuestService>),
  );
  const cmd = (action: string) => service.command(user, { action });
  const ready = async () => {
    await cmd("accept");
    await cmd("receive-pickaxe");
    await service.recordVerifiedGuardianDefeat(user);
  };
  const collect = async () => {
    for (const node of ["iron-a", "iron-b", "iron-c", "crystal"])
      await service.collectVerifiedOre(user, node, 3);
    for (const node of ["wood-a", "wood-b"])
      await service.collectVerifiedWood(user, node);
  };
  return {
    service,
    cmd,
    ready,
    collect,
    session,
    state: () => state,
    stock: () => stock,
    fail: (code: string) => {
      failCode = code;
    },
  };
}
describe("Forge quest transactions", () => {
  it("rejects forged rewards, guardian claims and unexpected fields", () => {
    for (const raw of [
      { action: "guardian" },
      { action: "complete", credits: 100 },
      { action: "complete", userId: user },
      null,
    ])
      expect(() => parseForgeQuestCommand(raw)).toThrow();
  });
  it("requires the pickaxe stage before recording a trusted guardian defeat",async()=>{
    const f=fixture();await expect(f.service.recordVerifiedGuardianDefeat(user)).rejects.toThrow("Receive the pickaxe");
    expect(f.state().forge_guardian_defeated).toBeUndefined();
  });
  it("accepts once and delivers one pickaxe even after retries", async () => {
    const f = fixture();
    await expect(f.cmd("receive-pickaxe")).rejects.toThrow("Accept");
    await f.cmd("accept");
    await f.cmd("accept");
    await f.cmd("receive-pickaxe");
    await f.cmd("receive-pickaxe");
    expect(f.stock()["forge-pickaxe"]).toBe(1);
    expect(f.state().forge_quest_stage).toBe(2);
  });
  it("prevents mining before guardian, with fewer hits or insufficient level", async () => {
    const f = fixture();
    await f.cmd("accept");
    await f.cmd("receive-pickaxe");
    await expect(
      f.service.collectVerifiedOre(user, "iron-a", 3),
    ).rejects.toThrow("requirements");
    await f.service.recordVerifiedGuardianDefeat(user);
    await expect(
      f.service.collectVerifiedOre(user, "iron-a", 2),
    ).rejects.toThrow("requirements");
    await expect(
      f.service.collectVerifiedOre(user, "steel-a", 3),
    ).rejects.toThrow("requirements");
    expect(f.stock()["forge-iron"]).toBeUndefined();
  });
  it("keeps each node unique and rejects unknown wood", async () => {
    const f = fixture();
    await f.ready();
    await f.service.collectVerifiedOre(user, "iron-a", 3);
    await f.service.collectVerifiedOre(user, "iron-a", 3);
    await f.service.collectVerifiedWood(user, "wood-a");
    await f.service.collectVerifiedWood(user, "wood-a");
    await expect(
      f.service.collectVerifiedWood(user, "constructor"),
    ).rejects.toThrow("Unknown");
    expect(f.stock()["forge-iron"]).toBe(1);
    expect(f.stock()["forge-wood"]).toBe(1);
  });
  it("requires verified guardian and recipe; rolls back partial material consumption", async () => {
    const f = fixture();
    await f.cmd("accept");
    await f.cmd("receive-pickaxe");
    await expect(f.cmd("complete")).rejects.toThrow("requirements");
    await f.service.recordVerifiedGuardianDefeat(user);
    for (const node of ["iron-a", "iron-b", "iron-c"])
      await f.service.collectVerifiedOre(user, node, 3);
    await expect(f.cmd("complete")).rejects.toThrow("Missing");
    expect(f.stock()["forge-iron"]).toBe(3);
    expect(f.state().credits).toBe(0);
    expect(f.state().forge_quest_stage).toBe(2);
  });
  it("completes exactly once, consumes recipe, grants original gear and rewards", async () => {
    const f = fixture();
    await f.ready();
    await f.collect();
    const result = await f.cmd("complete");
    expect(result.stage).toBe(3);
    expect(result.unlocked).toBe(true);
    await f.cmd("complete");
    expect(f.state().credits).toBe(100);
    expect(f.state().shop_xp).toBe(25);
    expect(f.state().current_levels).toBe(2);
    expect(f.state().xp).toBe(0);
    for (const code of FORGE_QUEST_GEAR) expect(f.stock()[code]).toBe(1);
    for (const code of ["forge-iron", "forge-wood", "forge-crystal"])
      expect(f.stock()[code]).toBe(0);
  });
  it("rolls back materials, rewards and unlocking when gear delivery fails", async () => {
    const f = fixture();
    await f.ready();
    await f.collect();
    f.fail("forge-catalyst");
    await expect(f.cmd("complete")).rejects.toThrow("simulated failure");
    expect(f.state().forge_quest_stage).toBe(2);
    expect(f.state().credits).toBe(0);
    expect(f.stock()["forge-iron"]).toBe(3);
    expect(f.stock()["forge-sword"]).toBeUndefined();
    expect(f.session.endSession).toHaveBeenCalled();
  });
  it("cannot read or update another account save", async () => {
    const f = fixture();
    const other = "000000000000000000000004";
    await expect(f.service.get(other)).rejects.toThrow("Save not found");
    await expect(
      f.service.command(other, { action: "accept" }),
    ).rejects.toThrow("Save not found");
    expect(f.state().forge_quest_stage).toBeUndefined();
  });
});
