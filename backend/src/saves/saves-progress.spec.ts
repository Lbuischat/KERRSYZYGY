import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Model } from 'mongoose';
import { SavesController } from './saves.controller';
import { SavesService } from './saves.service';
import type { SaveDocument } from './save.schema';
import { UsersService } from '../users/users.service';

// No MongoDB connection or data mutation is required for these tests.
describe('Server-managed progression', () => {
  const userId = '670000000000000000000001';
  const saved = { credits: 300, xp: 12, current_levels: 2, shop_xp: 40 };
  const model = {
    findOne: jest
      .fn()
      .mockReturnValue({ exec: jest.fn().mockResolvedValue(saved) }),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    create: jest.fn(),
  };
  const users = { findUserById: jest.fn().mockResolvedValue({ _id: userId }) };
  const service = new SavesService(
    model as unknown as Model<SaveDocument>,
    users as unknown as UsersService,
  );
  const controller = new SavesController(service);
  const authenticated = { headers: {}, user: { sub: userId } };

  beforeEach(() => jest.clearAllMocks());

  it('blocks direct progress writes at the service boundary', () => {
    expect(() => service.updateProgress()).toThrow(ForbiddenException);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    expect(model.updateOne).not.toHaveBeenCalled();
    expect(model.create).not.toHaveBeenCalled();
    expect(users.findUserById).not.toHaveBeenCalled();
  });

  it('blocks authenticated requests to the legacy PATCH handler', () => {
    expect(() => controller.updateSave(authenticated)).toThrow(
      ForbiddenException,
    );
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    expect(model.updateOne).not.toHaveBeenCalled();
  });

  it('rejects requests without an authenticated user', () => {
    expect(() => controller.updateSave({ headers: {} })).toThrow(
      UnauthorizedException,
    );
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('keeps authenticated save reads available', async () => {
    await expect(controller.getSave(authenticated)).resolves.toEqual({
      save: saved,
    });
    expect(users.findUserById).toHaveBeenCalledWith(userId);
    expect(model.findOne).toHaveBeenCalledTimes(1);
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
