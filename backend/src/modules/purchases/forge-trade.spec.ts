import {
  ForbiddenException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types, model } from 'mongoose';
import { parseForgeOperation, PurchasesService } from './purchases.service';
import { PurchasesController } from './purchases.controller';
import { Purchase, PurchaseSchema } from './purchase.schema';

const uid = '000000000000000000000001';
const sid = new Types.ObjectId('000000000000000000000002');
const codes = [
  'forge-first-light',
  'forge-iron',
  'forge-crystal',
  'forge-sword',
];
const catalog = codes.map((code, i) => ({
  code,
  _id: new Types.ObjectId((i + 10).toString(16).padStart(24, '0')),
  type: i === 0 || i === 3 ? 'equipment' : 'material',
  gear: i === 0 || i === 3 ? { slot: 'accessory' } : undefined,
}));
const input = {
  itemCode: codes[0],
  quantity: 1,
  requestId: 'forge-request-0001',
};

// Transaction double: restores all state on error. Actual replica-set races still need integration tests.
function fixture() {
  let state = { credits: 500, owned: [0, 2, 1, 0], receipts: [] as any[] };
  let unlocked = true;
  let level = 2;
  let failReceipt = false;
  const session = {
    withTransaction: async (fn: () => Promise<unknown>) => {
      const prev = structuredClone(state);
      try {
        return await fn();
      } catch (e) {
        state = prev;
        throw e;
      }
    },
    endSession: jest.fn(async () => undefined),
  };
  const read = (value: unknown) => ({
    session: (s: unknown) => {
      expect(s).toBe(session);
      return { exec: async () => value };
    },
  });
  const saves = {
    findOne: jest.fn((f) =>
      read(
        String(f.user_id) === uid && f.slot === 'main'
          ? {
              _id: sid,
              credits: state.credits,
              current_levels: level,
              forge_trade_unlocked: unlocked,
            }
          : null,
      ),
    ),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(o.session).toBe(session);
        expect(f._id).toEqual(sid);
        if (state.credits < f.credits.$gte) return { matchedCount: 0 };
        state.credits += u.$inc.credits;
        return { matchedCount: 1 };
      },
    })),
  };
  const items = {
    findOne: jest.fn((f) => read(catalog.find((i) => i.code === f.code))),
  };
  const index = (f: any) => {
    expect(f.save_id).toEqual(sid);
    return catalog.findIndex((i) => String(i._id) === String(f.item_id));
  };
  const inventory = {
    findOne: jest.fn((f) => read({ quantity: state.owned[index(f)] })),
    updateOne: jest.fn((f, u, o) => ({
      exec: async () => {
        expect(o.session).toBe(session);
        const i = index(f);
        if (f.quantity && state.owned[i] < f.quantity.$gte)
          return { matchedCount: 0 };
        state.owned[i] += u.$inc.quantity;
        return { matchedCount: 1 };
      },
    })),
  };
  const purchases = {
    findOne: jest.fn((f) => {
      expect(f.save_id).toEqual(sid);
      const receipt = state.receipts.find((r) => r.request_id === f.request_id);
      return read(receipt ? { ...receipt, toObject: () => receipt } : null);
    }),
    create: jest.fn(async (rows, o) => {
      expect(o.session).toBe(session);
      if (failReceipt) throw new Error('receipt failure');
      const receipt = { ...rows[0], item_id: String(rows[0].item_id) };
      state.receipts.push(receipt);
      return [{ toObject: () => receipt }];
    }),
  };
  const service = new PurchasesService(
    ...([
      { startSession: async () => session },
      saves,
      items,
      inventory,
      purchases,
    ] as unknown as ConstructorParameters<typeof PurchasesService>),
  );
  return {
    service,
    state: () => state,
    lock: () => {
      unlocked = false;
    },
    lowLevel: () => {
      level = 1;
    },
    noCrystal: () => {
      state.owned[2] = 0;
    },
    failReceipt: () => {
      failReceipt = true;
    },
    saves,
    session,
  };
}

describe('Brann forge server trades', () => {
  it('only accepts one item, known recipes and no client unlock or price', () => {
    expect(parseForgeOperation(input, 'craft')).toEqual(input);
    for (const body of [
      { ...input, quantity: 2 },
      { ...input, price: 1 },
      { ...input, forge_trade_unlocked: true },
      { ...input, itemCode: 'forge-sword' },
      { ...input, itemCode: 'farm-egg' },
    ])
      expect(() => parseForgeOperation(body, 'craft')).toThrow();
  });
  it('blocks locked forge purchases and crafts', async () => {
    const f = fixture();
    f.lock();
    await expect(
      f.service.buyFromMerchant(uid, 'forge', input),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(f.service.craftAtForge(uid, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(f.state().credits).toBe(500);
    expect(f.state().owned).toEqual([0, 2, 1, 0]);
  });
  it('uses the zero-based game level, not the Mongo level', async () => {
    const f = fixture();
    f.lowLevel();
    await expect(f.service.craftAtForge(uid, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
  it('charges original forge purchase price and no materials', async () => {
    const f = fixture();
    await expect(
      f.service.buyFromMerchant(uid, 'forge', input),
    ).resolves.toMatchObject({
      merchant: 'forge',
      action: 'buy',
      total_price: 180,
    });
    expect(f.state().credits).toBe(320);
    expect(f.state().owned).toEqual([1, 2, 1, 0]);
  });
  it('crafts using only the original materials and records a zero-credit receipt', async () => {
    const f = fixture();
    await expect(f.service.craftAtForge(uid, input)).resolves.toMatchObject({
      merchant: 'forge',
      action: 'craft',
      total_price: 0,
      unit_price: 0,
    });
    expect(f.state().credits).toBe(500);
    expect(f.state().owned).toEqual([1, 1, 0, 0]);
    expect(f.saves.updateOne).not.toHaveBeenCalled();
  });
  it('retries the same request without consuming more resources and rejects action reuse', async () => {
    const f = fixture();
    await f.service.craftAtForge(uid, input);
    await f.service.craftAtForge(uid, input);
    expect(f.state().owned).toEqual([1, 1, 0, 0]);
    expect(f.state().receipts).toHaveLength(1);
    await expect(
      f.service.buyFromMerchant(uid, 'forge', input),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('prevents unique equipment duplication across purchase and crafting', async () => {
    const f = fixture();
    await f.service.buyFromMerchant(uid, 'forge', input);
    const retry = { ...input, requestId: 'forge-request-0002' };
    await expect(f.service.craftAtForge(uid, retry)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(
      f.service.buyFromMerchant(uid, 'forge', retry),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.state().credits).toBe(320);
    expect(f.state().owned).toEqual([1, 2, 1, 0]);
  });
  it('rolls back earlier material deductions if a later ingredient is missing', async () => {
    const f = fixture();
    f.noCrystal();
    await expect(f.service.craftAtForge(uid, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(f.state().owned).toEqual([0, 2, 0, 0]);
    expect(f.state().receipts).toHaveLength(0);
  });
  it('rolls back all changes on receipt failure', async () => {
    const f = fixture();
    f.failReceipt();
    await expect(f.service.craftAtForge(uid, input)).rejects.toThrow(
      'receipt failure',
    );
    expect(f.state().owned).toEqual([0, 2, 1, 0]);
    expect(f.state().credits).toBe(500);
    expect(f.session.endSession).toHaveBeenCalledTimes(1);
  });
  it('rejects access using a different identity', async () => {
    const f = fixture();
    await expect(
      f.service.craftAtForge('000000000000000000000099', input),
    ).rejects.toThrow('Save not found');
    expect(f.state().owned).toEqual([0, 2, 1, 0]);
  });
  it('uses a validated receipt schema for purchases and crafts', async () => {
    const Receipt = model<Purchase>('ForgeTradeTestReceipt', PurchaseSchema);
    const common = {
      save_id: sid,
      item_id: catalog[0]._id,
      quantity: 1,
      merchant: 'forge',
      request_id: input.requestId,
      currency: 'credits',
      purchased_at: new Date(),
    };
    await new Receipt({
      ...common,
      action: 'craft',
      unit_price: 0,
      total_price: 0,
    }).validate();
    await new Receipt({
      ...common,
      action: 'buy',
      unit_price: 180,
      total_price: 180,
    }).validate();
    await expect(
      new Receipt({
        ...common,
        action: 'buy',
        unit_price: 0,
        total_price: 0,
      }).validate(),
    ).rejects.toThrow();
    await expect(
      new Receipt({
        ...common,
        merchant: 'shop',
        action: 'craft',
        unit_price: 0,
        total_price: 0,
      }).validate(),
    ).rejects.toThrow();
  });
  it('routes use JWT identity and wait for indexes', async () => {
    const service = {
      ensureReady: jest.fn(async () => undefined),
      buyFromMerchant: jest.fn(async () => ({})),
      craftAtForge: jest.fn(async () => ({})),
    };
    const controller = new PurchasesController(
      service as unknown as PurchasesService,
    );
    await expect(
      controller.craftAtForge({ headers: {} }, input),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    const req = { headers: {}, user: { sub: uid } };
    await controller.craftAtForge(req, input);
    await controller.purchaseFromForge(req, input);
    expect(service.ensureReady).toHaveBeenCalledTimes(2);
    expect(service.craftAtForge).toHaveBeenCalledWith(uid, input);
    expect(service.buyFromMerchant).toHaveBeenCalledWith(uid, 'forge', input);
  });
});
