import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import {
  RequestMethod,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';

const userId = '000000000000000000000001';
const input = {
  itemCode: 'character-exp',
  quantity: 1,
  requestId: 'test-request-00001',
};

describe('Shop HTTP activation', () => {
  const purchase = { total_price: 500 };
  const service = {
    ensureReady: jest.fn(async () => undefined),
    buyFromShop: jest.fn(async () => purchase),
  };
  const controller = new PurchasesController(
    service as unknown as PurchasesService,
  );
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registers the authenticated POST route', () => {
    expect(Reflect.getMetadata(PATH_METADATA, PurchasesController)).toBe(
      'purchases',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, PurchasesController)).toContain(
      JwtAuthGuard,
    );
    expect(
      Reflect.getMetadata(PATH_METADATA, controller.purchaseFromShop),
    ).toBe('shop');
    expect(
      Reflect.getMetadata(METHOD_METADATA, controller.purchaseFromShop),
    ).toBe(RequestMethod.POST);
  });
  it('rejects unauthenticated calls and client-controlled prices', async () => {
    await expect(
      controller.purchaseFromShop({ headers: {} }, input),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      controller.purchaseFromShop(
        { headers: {}, user: { sub: userId } },
        { ...input, price: 1 },
      ),
    ).rejects.toThrow();
    expect(service.ensureReady).not.toHaveBeenCalled();
    expect(service.buyFromShop).not.toHaveBeenCalled();
  });
  it('uses the authenticated identity and returns the receipt', async () => {
    await expect(
      controller.purchaseFromShop(
        { headers: {}, user: { sub: userId } },
        input,
      ),
    ).resolves.toEqual({ purchase });
    expect(service.buyFromShop).toHaveBeenCalledWith(userId, input);
  });
  it('does not execute the transaction when indexes are not ready', async () => {
    service.ensureReady.mockRejectedValueOnce(
      new ServiceUnavailableException(),
    );
    await expect(
      controller.purchaseFromShop(
        { headers: {}, user: { sub: userId } },
        input,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(service.buyFromShop).not.toHaveBeenCalled();
  });
});

describe('Required unique indexes', () => {
  function fixture() {
    const model = (index: Record<string, unknown>) => ({
      init: jest.fn(async () => undefined),
      listIndexes: jest.fn(async () => [index]),
    });
    const saves = model({
      key: { user_id: 1, slot: 1 },
      unique: true,
      partialFilterExpression: { slot: 'main' },
    });
    const items = model({
      key: { code: 1 },
      unique: true,
      partialFilterExpression: { code: { $type: 'string' } },
    });
    const inventory = model({ key: { save_id: 1, item_id: 1 }, unique: true });
    const purchases = model({
      key: { save_id: 1, request_id: 1 },
      unique: true,
      partialFilterExpression: { request_id: { $type: 'string' } },
    });
    const service = new PurchasesService(
      ...([
        {},
        saves,
        items,
        inventory,
        purchases,
      ] as unknown as ConstructorParameters<typeof PurchasesService>),
    );
    return { service, saves, items, inventory, purchases };
  }
  it('shares verification across calls', async () => {
    const f = fixture();
    await Promise.all([f.service.ensureReady(), f.service.ensureReady()]);
    await f.service.ensureReady();
    expect(f.purchases.listIndexes).toHaveBeenCalledTimes(1);
  });
  it('rejects nonunique or incorrectly filtered indexes and permits retry', async () => {
    const f = fixture();
    f.inventory.listIndexes.mockResolvedValueOnce([
      { key: { save_id: 1, item_id: 1 }, unique: false },
    ]);
    await expect(f.service.ensureReady()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    f.purchases.listIndexes.mockResolvedValueOnce([
      {
        key: { save_id: 1, request_id: 1 },
        unique: true,
        partialFilterExpression: { merchant: 'shop' },
      },
    ]);
    await expect(f.service.ensureReady()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(f.service.ensureReady()).resolves.toBeUndefined();
  });
});

describe('Village merchant HTTP activation', () => {
  const purchase = { total_price: 25 };
  const service = {
    ensureReady: jest.fn(async () => undefined),
    buyFromMerchant: jest.fn(async () => purchase),
  };
  const controller = new PurchasesController(
    service as unknown as PurchasesService,
  );
  const req = { headers: {}, user: { sub: userId } };
  const farm = { ...input, itemCode: 'farm-egg' };
  const guild = { ...input, itemCode: 'guild-astral-cake' };
  beforeEach(() => jest.clearAllMocks());
  it('maps the two explicit POST routes', () => {
    for (const [handler, path] of [
      [controller.purchaseFromGuild, 'guild'],
      [controller.purchaseFromFarm, 'farm'],
    ] as const) {
      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(path);
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
        RequestMethod.POST,
      );
    }
  });
  it('uses authenticated identity and merchant from the route', async () => {
    await expect(controller.purchaseFromFarm(req, farm)).resolves.toEqual({
      purchase,
    });
    expect(service.buyFromMerchant).toHaveBeenCalledWith(userId, 'farm', farm);
    await expect(controller.purchaseFromGuild(req, guild)).resolves.toEqual({
      purchase,
    });
    expect(service.buyFromMerchant).toHaveBeenCalledWith(
      userId,
      'guild',
      guild,
    );
  });
  it('rejects missing identity and wrong merchant products', async () => {
    await expect(
      controller.purchaseFromFarm({ headers: {} }, farm),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(controller.purchaseFromFarm(req, guild)).rejects.toThrow();
    expect(service.buyFromMerchant).not.toHaveBeenCalled();
  });
});
