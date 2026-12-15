import { Types } from 'mongoose';
import {
  getPurchaseCost,
  parseShopPurchase,
  parseMerchantPurchase,
  PurchasesService,
} from './purchases.service';

const userId = '000000000000000000000001';
const saveId = new Types.ObjectId('000000000000000000000002');
const itemId = new Types.ObjectId('000000000000000000000003');
const input = {
  itemCode: 'character-exp',
  quantity: 2,
  requestId: 'test-request-00001',
};

describe('Purchase validation', () => {
  it('accepts only product code, quantity and request ID', () => {
    expect(parseShopPurchase(input)).toEqual(input);
    for (const invalid of [
      null,
      [],
      { ...input, price: 1 },
      { ...input, saveId: 'x' },
      { ...input, quantity: 0 },
      { ...input, quantity: -1 },
      { ...input, quantity: 1.5 },
      { ...input, quantity: '2' },
      { ...input, quantity: Infinity },
      { ...input, itemCode: 'forge-sword' },
      { ...input, itemCode: 'berry' },
      { ...input, requestId: 'short' },
    ]) {
      expect(() => parseShopPurchase(invalid)).toThrow();
    }
  });
  it('uses the correct wallet and prevents overflow', () => {
    expect(getPurchaseCost(500, 'credits', 2)).toMatchObject({
      total: 1000,
      balanceField: 'credits',
    });
    expect(getPurchaseCost(500, 'xp', 2)).toMatchObject({
      total: 1000,
      balanceField: 'shop_xp',
    });
    for (const [price, currency, quantity] of [
      [0, 'credits', 2],
      [-1, 'credits', 2],
      [0.5, 'credits', 2],
      [Infinity, 'credits', 2],
      [1, 'sol', 2],
      [2147483647, 'credits', 2],
    ] as const) {
      expect(() => getPurchaseCost(price, currency, quantity)).toThrow();
    }
  });
});

// In-memory transaction double. Tests orchestration and rollback intent;
// it does not replace a real replica-set transaction/concurrency test.
function fixture() {
  let state = {
    credits: 2000,
    shop_xp: 2000,
    quantity: 0,
    receipt: null as Record<string, unknown> | null,
  };
  let currency = 'credits';
  let price = 500;
  let category = 'shop';
  let failReceipt = false;
  const session = {
    withTransaction: async (work: () => Promise<unknown>) => {
      const before = { ...state };
      try {
        return await work();
      } catch (error) {
        state = before;
        throw error;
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
    findOne: jest.fn((filter: { user_id: Types.ObjectId; slot: string }) =>
      read(
        String(filter.user_id) === userId && filter.slot === 'main'
          ? { _id: saveId, credits: state.credits, shop_xp: state.shop_xp }
          : null,
      ),
    ),
    updateOne: jest.fn(
      (
        _filter,
        update: { $inc: Partial<Record<'credits' | 'shop_xp', number>> },
        options,
      ) => {
        expect(options.session).toBe(session);
        return {
          exec: async () => {
            state.credits += update.$inc.credits ?? 0;
            state.shop_xp += update.$inc.shop_xp ?? 0;
            return { matchedCount: 1 };
          },
        };
      },
    ),
  };
  const items = {
    findOne: jest.fn(() => read({ _id: itemId, price, currency, category })),
  };
  const inventory = {
    findOne: jest.fn(() => read({ quantity: state.quantity })),
    updateOne: jest.fn(
      (_filter, update: { $inc: { quantity: number } }, options) => {
        expect(options.session).toBe(session);
        return {
          exec: async () => {
            state.quantity += update.$inc.quantity;
            return { matchedCount: 1 };
          },
        };
      },
    ),
  };
  const purchases = {
    findOne: jest.fn((filter: { request_id: string }) =>
      read(
        state.receipt?.request_id === filter.request_id
          ? { ...state.receipt, toObject: () => state.receipt }
          : null,
      ),
    ),
    create: jest.fn(async (docs: Record<string, unknown>[], options) => {
      expect(options.session).toBe(session);
      if (failReceipt) throw new Error('simulated receipt failure');
      state.receipt = docs[0];
      return [{ toObject: () => state.receipt }];
    }),
  };
  const args = [
    { startSession: async () => session },
    saves,
    items,
    inventory,
    purchases,
  ] as unknown as ConstructorParameters<typeof PurchasesService>;
  return {
    service: new PurchasesService(...args),
    state: () => state,
    setCurrency: (v: string) => {
      currency = v;
    },
    setProduct: (nextPrice: number, nextCategory: string) => {
      price = nextPrice;
      category = nextCategory;
    },
    failReceipt: () => {
      failReceipt = true;
    },
    saves,
    inventory,
    purchases,
    session,
  };
}

describe('Purchase transaction orchestration', () => {
  it('debits the real catalog price, grants items and records receipt in one session', async () => {
    const f = fixture();
    const receipt = await f.service.buyFromShop(userId, input);
    expect(receipt).toMatchObject({
      save_id: saveId,
      item_id: itemId,
      quantity: 2,
      unit_price: 500,
      total_price: 1000,
      currency: 'credits',
      merchant: 'shop',
    });
    expect(f.state()).toMatchObject({
      credits: 1000,
      shop_xp: 2000,
      quantity: 2,
    });
    expect(f.session.endSession).toHaveBeenCalledTimes(1);
  });
  it('uses Shop XP instead of character XP', async () => {
    const f = fixture();
    f.setCurrency('xp');
    await f.service.buyFromShop(userId, input);
    expect(f.state()).toMatchObject({
      credits: 2000,
      shop_xp: 1000,
      quantity: 2,
    });
  });
  it('replays the same request without debiting twice and rejects changed quantity', async () => {
    const f = fixture();
    const first = await f.service.buyFromShop(userId, input);
    expect(await f.service.buyFromShop(userId, input)).toEqual(first);
    await expect(
      f.service.buyFromShop(userId, { ...input, quantity: 1 }),
    ).rejects.toThrow('Request ID already used');
    expect(f.saves.updateOne).toHaveBeenCalledTimes(1);
    expect(f.inventory.updateOne).toHaveBeenCalledTimes(1);
    expect(f.purchases.create).toHaveBeenCalledTimes(1);
  });
  it('rejects insufficient funds without writes', async () => {
    const f = fixture();
    await expect(
      f.service.buyFromShop(userId, { ...input, quantity: 5 }),
    ).rejects.toThrow('Insufficient');
    expect(f.state()).toMatchObject({
      credits: 2000,
      quantity: 0,
      receipt: null,
    });
    expect(f.saves.updateOne).not.toHaveBeenCalled();
  });
  it('rolls back balance and inventory in the transaction double when receipt creation fails', async () => {
    const f = fixture();
    f.failReceipt();
    await expect(f.service.buyFromShop(userId, input)).rejects.toThrow(
      'simulated receipt failure',
    );
    expect(f.state()).toMatchObject({
      credits: 2000,
      quantity: 0,
      receipt: null,
    });
    expect(f.session.endSession).toHaveBeenCalledTimes(1);
  });
  it('rejects another account without a matching save', async () => {
    const f = fixture();
    await expect(
      f.service.buyFromShop('000000000000000000000004', input),
    ).rejects.toThrow('Save not found');
    expect(f.saves.updateOne).not.toHaveBeenCalled();
  });
});

describe('Village merchant transactions', () => {
  const guild = { ...input, itemCode: 'guild-astral-cake', quantity: 1 };
  const farm = { ...input, itemCode: 'farm-egg', quantity: 2 };
  it('accepts only products assigned to the requested merchant', () => {
    expect(parseMerchantPurchase('guild', guild)).toEqual(guild);
    expect(parseMerchantPurchase('farm', farm)).toEqual(farm);
    for (const invalid of [
      () => parseMerchantPurchase('farm', guild),
      () => parseMerchantPurchase('guild', farm),
      () => parseShopPurchase(guild),
      () => parseMerchantPurchase('farm', { ...farm, price: 1 }),
      () => parseMerchantPurchase('farm', { ...farm, itemCode: 'forge-iron' }),
      () => parseMerchantPurchase('farm', { ...farm, quantity: -1 }),
    ])
      expect(invalid).toThrow();
  });
  it('charges the guild price and records the merchant', async () => {
    const f = fixture();
    f.setProduct(120, 'guild');
    const receipt = await f.service.buyFromMerchant(userId, 'guild', guild);
    expect(receipt).toMatchObject({
      merchant: 'guild',
      total_price: 120,
      quantity: 1,
    });
    expect(f.state()).toMatchObject({ credits: 1880, quantity: 1 });
    expect(await f.service.buyFromMerchant(userId, 'guild', guild)).toEqual(
      receipt,
    );
    expect(f.saves.updateOne).toHaveBeenCalledTimes(1);
  });
  it('charges the farm price for the requested quantity', async () => {
    const f = fixture();
    f.setProduct(25, 'farm');
    expect(await f.service.buyFromMerchant(userId, 'farm', farm)).toMatchObject(
      { merchant: 'farm', total_price: 50, quantity: 2 },
    );
    expect(f.state()).toMatchObject({
      credits: 1950,
      quantity: 2,
      shop_xp: 2000,
    });
  });
  it('fails closed when a merchant item is misconfigured', async () => {
    for (const [price, category] of [
      [1, 'farm'],
      [25, 'guild'],
    ] as const) {
      const f = fixture();
      f.setProduct(price, category);
      await expect(
        f.service.buyFromMerchant(userId, 'farm', farm),
      ).rejects.toThrow('not synchronized');
      expect(f.saves.updateOne).not.toHaveBeenCalled();
    }
    const f = fixture();
    f.setProduct(25, 'farm');
    f.setCurrency('xp');
    await expect(
      f.service.buyFromMerchant(userId, 'farm', farm),
    ).rejects.toThrow('not synchronized');
    expect(f.saves.updateOne).not.toHaveBeenCalled();
  });
  it('rejects the reuse of a request ID at another merchant', async () => {
    const f = fixture();
    f.setProduct(120, 'guild');
    await f.service.buyFromMerchant(userId, 'guild', guild);
    f.setProduct(25, 'farm');
    await expect(
      f.service.buyFromMerchant(userId, 'farm', { ...farm, quantity: 1 }),
    ).rejects.toThrow('Request ID already used');
    expect(f.saves.updateOne).toHaveBeenCalledTimes(1);
  });
  it('rolls back village purchases on receipt failure', async () => {
    const f = fixture();
    f.setProduct(25, 'farm');
    f.failReceipt();
    await expect(
      f.service.buyFromMerchant(userId, 'farm', farm),
    ).rejects.toThrow('simulated receipt failure');
    expect(f.state()).toMatchObject({
      credits: 2000,
      quantity: 0,
      receipt: null,
    });
  });
});
