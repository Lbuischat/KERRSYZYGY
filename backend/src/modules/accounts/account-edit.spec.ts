import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { parseChangePassword, parseChangeUsername } from '../auth/auth-input.dto';

const owner = '000000000000000000000001';
const other = '000000000000000000000002';
const oldPassword = 'test-current-123';
const newPassword = 'test-next-456';

function fixture() {
  const user = { _id: owner, username: 'Original', email: 'unit@example.test', role: 'user', password: '', googleId: undefined as string | undefined };
  const model = {
    findById: jest.fn((id: string) => ({ select: async () => id === owner ? { ...user } : null })),
    findOneAndUpdate: jest.fn(async (filter, update) => {
      if (filter._id !== owner) return null;
      user.username = update.$set.username;
      return { ...user };
    }),
    updateOne: jest.fn(async (filter, update) => {
      if (filter._id !== owner || filter.password !== user.password) return { modifiedCount: 0 };
      user.password = update.$set.password;
      return { modifiedCount: 1 };
    }),
  };
  const service = new UsersService(...([model, {}, {}, { get: () => undefined }] as unknown as ConstructorParameters<typeof UsersService>));
  const controller = new UsersController(...([service, {}, {}] as unknown as ConstructorParameters<typeof UsersController>));
  return { user, model, service, controller };
}

describe('Authenticated account editing', () => {
  it('accepts only a bounded account name', () => {
    expect(parseChangeUsername({ username: ' New name ' })).toEqual({ username: 'New name' });
    for (const body of [{ username: ' ' }, { username: 'x'.repeat(101) }, { username: 'a\u0000b' }, { username: 'ok', userId: other }, { username: { $ne: '' } }]) {
      expect(() => parseChangeUsername(body)).toThrow(BadRequestException);
    }
  });
  it('validates bcrypt byte limits, preserves spaces and rejects extra fields', () => {
    expect(parseChangePassword({ currentPassword: ' current ', newPassword })).toEqual({ currentPassword: ' current ', newPassword });
    for (const body of [{ currentPassword: oldPassword, newPassword: 'short' }, { currentPassword: oldPassword, newPassword: oldPassword }, { currentPassword: oldPassword, newPassword: 'é'.repeat(37) }, { currentPassword: oldPassword, newPassword, role: 'dev_primary' }, { currentPassword: { $ne: '' }, newPassword }]) {
      expect(() => parseChangePassword(body)).toThrow(BadRequestException);
    }
  });
  it('updates only the JWT owner and returns a public account', async () => {
    const { controller, model } = fixture();
    const result = await controller.changeUsername({ headers: {}, user: { sub: owner } }, { username: 'Renamed' });
    expect(result).toEqual({ _id: owner, username: 'Renamed', email: 'unit@example.test', role: 'user' });
    expect(model.findOneAndUpdate).toHaveBeenCalledWith({ _id: owner }, { $set: { username: 'Renamed' } }, { new: true, runValidators: true });
  });
  it('rejects unauthenticated controller calls', () => {
    const { controller } = fixture();
    expect(() => controller.changeUsername({ headers: {} }, { username: 'Renamed' })).toThrow(UnauthorizedException);
    expect(() => controller.changePassword({ headers: {} }, { currentPassword: oldPassword, newPassword })).toThrow(UnauthorizedException);
  });
  it('stores a bcrypt hash and rejects the old password after the change', async () => {
    const { service, user, model } = fixture();
    user.password = await bcrypt.hash(oldPassword, 4);
    const oldHash = user.password;
    expect(await service.changePassword(owner, oldPassword, newPassword)).toEqual({ changed: true });
    expect(user.password).not.toBe(newPassword);
    expect(await bcrypt.compare(newPassword, user.password)).toBe(true);
    expect(await bcrypt.compare(oldPassword, user.password)).toBe(false);
    expect(model.updateOne).toHaveBeenCalledWith({ _id: owner, password: oldHash }, { $set: { password: user.password } }, { runValidators: true });
  });
  it('does not write when current password is incorrect', async () => {
    const { service, user, model } = fixture();
    user.password = await bcrypt.hash(oldPassword, 4);
    await expect(service.changePassword(owner, 'incorrect', newPassword)).rejects.toThrow(BadRequestException);
    expect(model.updateOne).not.toHaveBeenCalled();
  });
  it('rejects Google-managed passwords and missing accounts', async () => {
    const { service, user, model } = fixture();
    user.googleId = 'google-unit';
    await expect(service.changePassword(owner, oldPassword, newPassword)).rejects.toThrow(ForbiddenException);
    await expect(service.changePassword(other, oldPassword, newPassword)).rejects.toThrow(UnauthorizedException);
    expect(model.updateOne).not.toHaveBeenCalled();
  });
  it('detects concurrent password changes', async () => {
    const { service, user, model } = fixture();
    user.password = await bcrypt.hash(oldPassword, 4);
    model.updateOne.mockResolvedValueOnce({ modifiedCount: 0 });
    await expect(service.changePassword(owner, oldPassword, newPassword)).rejects.toThrow(ConflictException);
  });
});
