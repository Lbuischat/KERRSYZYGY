import { model, Types } from 'mongoose';
import {
  parseProgressItem,
  progressFromItem,
  emptyUpgrades,
} from './progression';
import { PurchasesService } from './purchases.service';
import { Purchase, PurchaseSchema } from './purchase.schema';
import { PurchasesController } from './purchases.controller';
import { InventoryService } from '../inventory/inventory.service';
import { InventoryController } from '../inventory/inventory.controller';

const uid = '000000000000000000000001';
const sid = new Types.ObjectId('000000000000000000000002');
const iid = new Types.ObjectId('000000000000000000000003');
const input = { itemCode: 'character-exp', requestId: 'consume-request-0001' };
const save = {
  current_levels: 1,
  xp: 0,
  shop_xp: 0,
  permanent_upgrades: emptyUpgrades(),
};
const xp = { usable: true, effect: { type: 'xp', value: 55 } };
function fixture() {
  let state = { ...structuredClone(save), quantity: 1, receipts: [] as any[], artifacts: [] as any[] };
  let fail = false;
  let item: any = { _id: iid, ...xp };
  const session = {
    withTransaction: async (fn: () => Promise<unknown>) => {
      const previous = structuredClone(state);
      try {
        return await fn();
      } catch (e) {
        state = previous;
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
        String(f.user_id) === uid && f.slot === 'main'
          ? { _id: sid, ...state }
          : null,
      ),
    ),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f._id).toEqual(sid);
        expect(o.session).toBe(session);
        Object.assign(state, u.$set);
        return { matchedCount: 1 };
      },
    })),
  };
  const items = { findOne: jest.fn(() => read(item)) };
  const inventory = {
    findOne: jest.fn((f) => {
      expect(f.save_id).toEqual(sid);
      return read({ quantity: state.quantity });
    }),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(f.save_id).toEqual(sid);
        expect(o.session).toBe(session);
        if (state.quantity < 1) return { matchedCount: 0 };
        state.quantity += u.$inc.quantity;
        return { matchedCount: 1 };
      },
    })),
  };
  const purchases = {
    findOne: jest.fn((f) => {
      expect(f.save_id).toEqual(sid);
      const r = state.receipts.find((r) => r.request_id === f.request_id);
      return read(r ? { ...r, toObject: () => r } : null);
    }),
    create: jest.fn(async (rows, o) => {
      expect(o.session).toBe(session);
      if (fail) throw new Error('receipt failure');
      state.receipts.push(rows[0]);
      return [{ toObject: () => rows[0] }];
    }),
  };
  const artifacts={init:async()=>{},listIndexes:async()=>[{key:{save_id:1,item_id:1,bonus_type:1},unique:true,partialFilterExpression:{kind:'permanent-upgrade'}}],findOne:(f:any)=>read(state.artifacts.find(r=>r.bonus_type===f.bonus_type)),updateOne:(f:any,u:any,o:any)=>({exec:async()=>{expect(o.session).toBe(session);state.artifacts.push({...f,...u.$set});return {matchedCount:1};}})};
  const service = new PurchasesService(
    ...([
      { startSession: async () => session, model:()=>artifacts },
      saves,
      items,
      inventory,
      purchases,
    ] as unknown as ConstructorParameters<typeof PurchasesService>),
  );
  service.ensureReady = jest.fn(async () => {});
  return {
    service,
    session,
    state: () => state,
    fail: () => {
      fail = true;
    },
    setItem: (v: any) => {
      item = v;
    },
  };
}

describe('Server progression and item use', () => {
  it('records real applied artifact bonuses atomically, including retries and rollback',async()=>{
    const f=fixture();f.setItem({_id:iid,usable:true,effect:{type:'upgrade',stats:{damage:0.2}}});
    await f.service.consumeProgressItem(uid,input);await f.service.consumeProgressItem(uid,input);
    expect(f.state().artifacts).toHaveLength(1);expect(f.state().artifacts[0]).toMatchObject({bonus_type:'damage',bonus_value:0.2,upgrade_level:1});
    const rollback=fixture();rollback.setItem({_id:iid,usable:true,effect:{type:'upgrade',stats:{damage:0.2}}});rollback.fail();
    await expect(rollback.service.consumeProgressItem(uid,input)).rejects.toThrow();expect(rollback.state().artifacts).toHaveLength(0);expect(rollback.state().quantity).toBe(1);expect(rollback.state().permanent_upgrades.damage).toBe(0);
  });
  it('rejects client supplied reward, quantity and account', () => {
    expect(parseProgressItem(input)).toEqual(input);
    for (const fields of [
      { xp: 1000 },
      { quantity: 2 },
      { userId: uid },
      { credits: 100 },
    ])
      expect(() => parseProgressItem({ ...input, ...fields })).toThrow();
  });
  it('preserves level offset and overflow', () => {
    expect(progressFromItem(save, xp)).toEqual({ current_levels: 2, xp: 5 });
    expect(
      progressFromItem(
        { ...save, permanent_upgrades: { ...emptyUpgrades(), xpGain: 0.5 } },
        xp,
      ),
    ).toEqual({ current_levels: 2, xp: 33 });
  });
  it('applies Shop XP independently', () => {
    expect(
      progressFromItem(save, {
        usable: true,
        effect: { type: 'shopXp', value: 20 },
      }),
    ).toEqual({ shop_xp: 20 });
  });
  it('rounds and clamps permanent upgrades and refuses waste at the limit', () => {
    const item = {
      usable: true,
      effect: { type: 'upgrade', stats: { damage: 0.2 } },
    };
    expect(
      progressFromItem(
        { ...save, permanent_upgrades: { ...emptyUpgrades(), damage: 0.65 } },
        item,
      ),
    ).toEqual({ permanent_upgrades: { ...emptyUpgrades(), damage: 0.7 } });
    expect(() =>
      progressFromItem(
        { ...save, permanent_upgrades: { ...emptyUpgrades(), damage: 0.7 } },
        item,
      ),
    ).toThrow();
  });
  it('rejects temporary effects, gear and malformed definitions', () => {
    for (const item of [
      { ...xp, buff: { type: 'xpGain', duration: 5 } },
      { ...xp, gear: {} },
      { usable: true, effect: { type: 'upgrade', stats: { credits: 99 } } },
      { usable: true, effect: { type: 'xp', value: -5 } },
    ])
      expect(() => progressFromItem(save, item)).toThrow();
  });
  it('consumes exactly one item and records a zero-cost operation; retry does not grant again', async () => {
    const f = fixture();
    const first = await f.service.consumeProgressItem(uid, input);
    expect(first.action).toBe('consume');
    expect(first.total_price).toBe(0);
    expect(f.state().quantity).toBe(0);
    expect(f.state().xp).toBe(5);
    expect(await f.service.consumeProgressItem(uid, input)).toEqual(first);
    expect(f.state().receipts).toHaveLength(1);
    expect(f.state().xp).toBe(5);
    await expect(
      f.service.consumeProgressItem(uid, {
        ...input,
        requestId: 'consume-request-0002',
      }),
    ).rejects.toThrow();
    expect(f.session.endSession).toHaveBeenCalledTimes(3);
  });
  it('rolls back both inventory and progression when the receipt fails', async () => {
    const f = fixture();
    f.fail();
    await expect(f.service.consumeProgressItem(uid, input)).rejects.toThrow();
    expect(f.state().quantity).toBe(1);
    expect(f.state().xp).toBe(0);
    expect(f.state().receipts).toHaveLength(0);
    expect(f.session.endSession).toHaveBeenCalledTimes(1);
  });
  it('blocks another account and unsupported consumables without touching inventory', async () => {
    const f = fixture();
    await expect(
      f.service.consumeProgressItem('000000000000000000000009', input),
    ).rejects.toThrow();
    f.setItem({ _id: iid, usable: true, buff: { type: 'health', value: 20 } });
    await expect(f.service.consumeProgressItem(uid, input)).rejects.toThrow();
    expect(f.state().quantity).toBe(1);
  });
  it('accepts valid consume receipts but refuses paid consumption', async () => {
    const M = model<Purchase>('ProgressReceiptTest', PurchaseSchema);
    const base = {
      save_id: sid,
      item_id: iid,
      quantity: 1,
      unit_price: 0,
      total_price: 0,
      currency: 'credits',
      request_id: input.requestId,
      merchant: 'inventory',
      action: 'consume',
    };
    await expect(new M(base).validate()).resolves.toBeUndefined();
    await expect(
      new M({ ...base, unit_price: 1, total_price: 1 }).validate(),
    ).rejects.toThrow();
  });
  it('route rejects missing identity', async () => {
    const f = fixture();
    const c = new PurchasesController(f.service);
    await expect(
      c.useProgressionItem({ headers: {} }, input),
    ).rejects.toThrow();
  });
});

describe('Canonical inventory catalog', () => {
  it('limits the query to known catalog codes and protects the route', async () => {
    const query = {
      select: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn(async () => [{ code: 'berry' }]),
    };
    const items = {
      find: jest.fn((_filter: { code: { $in: string[] } }) => query),
    };
    const service = new InventoryService(
      ...([{}, items, {}] as unknown as ConstructorParameters<
        typeof InventoryService
      >),
    );
    const controller = new InventoryController(service);
    await expect(controller.getCatalog({ headers: {} })).rejects.toThrow();
    expect(items.find).not.toHaveBeenCalled();
    await expect(
      controller.getCatalog({ headers: {}, user: { sub: uid } }),
    ).resolves.toEqual({ items: [{ code: 'berry' }] });
    expect(items.find.mock.calls[0][0].code.$in).toHaveLength(101);
  });
});
