import { FarmResourceService } from "./farm-resource.service";
import { Types } from "mongoose";
const user = "000000000000000000000001";
const sid = new Types.ObjectId("000000000000000000000002");
const iid = new Types.ObjectId("000000000000000000000003");
function fixture() {
  let cooldown = 0,
    quantity = 0,
    fail = false;
  const session = {
    withTransaction: async (fn: () => Promise<unknown>) => {
      const before = [cooldown, quantity];
      try {
        return await fn();
      } catch (e) {
        [cooldown, quantity] = before;
        throw e;
      }
    },
    endSession: jest.fn(async () => {}),
  };
  const read = (v: unknown) => ({
    session: (s: unknown) => {
      expect(s).toBe(session);
      return { exec: async () => v };
    },
  });
  const saves = {
    findOne: jest.fn((f) =>
      read(
        String(f.user_id) === user
          ? {
              _id: sid,
              start_completed: true,
              farm_cooldowns: new Map([["egg1", cooldown]]),
            }
          : null,
      ),
    ),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f._id).toEqual(sid);
        expect(o.session).toBe(session);
        cooldown = u.$set["farm_cooldowns.egg1"];
        return { matchedCount: 1 };
      },
    })),
  };
  const items = {
    findOne: jest.fn((f) => {
      expect(f.code).toBe("farm-egg");
      return read({ _id: iid });
    }),
  };
  const inventory = {
    findOne: jest.fn((f) => {
      expect(f.save_id).toEqual(sid);
      return read({ quantity });
    }),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f.save_id).toEqual(sid);
        expect(o.session).toBe(session);
        if (fail) throw new Error("inventory write failed");
        quantity += u.$inc.quantity;
        return { matchedCount: 1 };
      },
    })),
  };
  const service = new FarmResourceService(
    ...([
      { startSession: async () => session },
      saves,
      items,
      inventory,
      { ensureReady: async () => {} },
    ] as unknown as ConstructorParameters<typeof FarmResourceService>),
  );
  return {
    service,
    session,
    state: () => ({ cooldown, quantity }),
    fail: () => {
      fail = true;
    },
  };
}
describe("Internal farm transaction", () => {
  it("grants exactly one item and stores cooldown in the same session", async () => {
    const f = fixture();
    const r = await f.service.collectVerifiedInteraction(user, "egg1");
    expect(r.itemCode).toBe("farm-egg");
    expect(f.state()).toEqual({ cooldown: r.readyAt, quantity: 1 });
    await expect(
      f.service.collectVerifiedInteraction(user, "egg1"),
    ).rejects.toThrow("regenerating");
    expect(f.state().quantity).toBe(1);
    expect(f.session.endSession).toHaveBeenCalledTimes(2);
  });
  it("rejects replay using the old cooldown version", async () => {
    const f=fixture(); await f.service.claimBoundedNode(user,"egg1",0);
    await expect(f.service.claimBoundedNode(user,"egg1",0)).rejects.toThrow("Resource changed");
    expect(f.state().quantity).toBe(1);
  });
  it("rolls back the cooldown if item delivery fails", async () => {
    const f = fixture();
    f.fail();
    await expect(
      f.service.collectVerifiedInteraction(user, "egg1"),
    ).rejects.toThrow("inventory write failed");
    expect(f.state()).toEqual({ cooldown: 0, quantity: 0 });
    expect(f.session.endSession).toHaveBeenCalledTimes(1);
  });
  it("rejects unknown nodes and missing saves", async () => {
    const f = fixture();
    await expect(
      f.service.collectVerifiedInteraction(user, "constructor"),
    ).rejects.toThrow("Invalid farm interaction");
    await expect(
      f.service.collectVerifiedInteraction("000000000000000000000004", "egg1"),
    ).rejects.toThrow("Save not found");
    expect(f.state()).toEqual({ cooldown: 0, quantity: 0 });
  });
});
