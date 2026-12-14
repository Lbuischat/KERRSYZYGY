import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { Types } from 'mongoose';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';

const userId = '000000000000000000000001';
const saveId = new Types.ObjectId('000000000000000000000002');

function fixture() {
  const rows = [{ _id: 'receipt', quantity: 1 }];
  const saveQuery = {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn(async (): Promise<unknown> => ({ _id: saveId })),
  };
  const historyQuery = {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn(async () => rows),
  };
  const saves = { findOne: jest.fn(() => saveQuery) };
  const purchases = { find: jest.fn(() => historyQuery) };
  const service = new PurchasesService(
    ...([{}, saves, {}, {}, purchases] as unknown as ConstructorParameters<
      typeof PurchasesService
    >),
  );
  return { service, saves, saveQuery, purchases, historyQuery, rows };
}

describe('Authenticated purchase history', () => {
  it('only queries the authenticated main save and limits sorted results', async () => {
    const f = fixture();
    await expect(f.service.getHistory(userId)).resolves.toEqual(f.rows);
    expect(f.saves.findOne).toHaveBeenCalledWith({
      user_id: new Types.ObjectId(userId),
      slot: 'main',
    });
    expect(f.purchases.find).toHaveBeenCalledWith({ save_id: saveId });
    expect(f.historyQuery.limit).toHaveBeenCalledWith(100);
    expect(f.historyQuery.sort).toHaveBeenCalledWith({
      purchased_at: -1,
      _id: -1,
    });
  });
  it('rejects invalid identity and missing saves without querying history', async () => {
    const f = fixture();
    await expect(f.service.getHistory('bad')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    f.saveQuery.exec.mockResolvedValueOnce(null);
    await expect(f.service.getHistory(userId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(f.purchases.find).not.toHaveBeenCalled();
  });
  it('exposes a GET route and uses only the JWT identity', async () => {
    const f = fixture();
    const controller = new PurchasesController(f.service);
    expect(Reflect.getMetadata(PATH_METADATA, controller.getHistory)).toBe(
      'me',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, controller.getHistory)).toBe(
      RequestMethod.GET,
    );
    await expect(controller.getHistory({ headers: {} })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      controller.getHistory({ headers: {}, user: { sub: userId } }),
    ).resolves.toEqual({ purchases: f.rows });
  });
});
