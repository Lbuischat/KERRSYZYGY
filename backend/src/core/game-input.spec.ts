import { parseProfile, parseCharacter } from '../modules/accounts/save-input.dto';
import { parseHotbar, parseEquipment } from '../modules/inventory/inventory-input.dto';
import { parseShopPurchase } from '../modules/purchases/purchases.service';

const profile = {
  username: 'Example',
  gender: '',
  pronouns: '',
  birthday: '',
  language: 'pt',
  characterName: 'Aether',
  bio: '',
  receiveBirthdayEmails: false,
  characterCreated: true,
};
const equipment = { melee: null, ranged: null, armor: null, accessory: null };
const purchase = {
  itemCode: 'character-exp',
  quantity: 1,
  requestId: 'test-request-00001',
};

describe('Gameplay request DTOs', () => {
  it('preserves valid profile normalization', () => {
    expect(parseProfile(profile)).toEqual({
      ...profile,
      characterName: 'aether',
    });
  });
  it('rejects progress injection and invalid dates in profiles', () => {
    expect(() => parseProfile({ ...profile, credits: 999 })).toThrow();
    expect(() =>
      parseProfile({ ...profile, birthday: '2024-02-31' }),
    ).toThrow();
    expect(() =>
      parseProfile({ ...profile, characterCreated: 'true' }),
    ).toThrow();
  });
  it('accepts only the character ID in selection', () => {
    expect(parseCharacter({ characterId: 'aether' })).toEqual({
      characterId: 'aether',
    });
    expect(() =>
      parseCharacter({ characterId: 'aether', saveId: 'other' }),
    ).toThrow();
    expect(() => parseCharacter({ characterId: 'unknown' })).toThrow();
  });
  it('validates three hotbar slots and rejects duplicate codes', () => {
    expect(parseHotbar({ slots: ['berry', null, null] })).toEqual({
      slots: ['berry', null, null],
    });
    expect(() => parseHotbar({ slots: ['berry', 'berry', null] })).toThrow();
    expect(() => parseHotbar({ slots: [null] })).toThrow();
  });
  it('validates all four equipment slots', () => {
    expect(parseEquipment({ equipment })).toEqual({ equipment });
    expect(() =>
      parseEquipment({
        equipment: {
          ...equipment,
          melee: 'forge-sword',
          ranged: 'forge-sword',
        },
      }),
    ).toThrow();
    expect(() =>
      parseEquipment({ equipment: { ...equipment, extra: null } }),
    ).toThrow();
  });
  it('rejects price overrides, invalid quantities and foreign saves', () => {
    expect(parseShopPurchase(purchase)).toEqual(purchase);
    for (const body of [
      { ...purchase, price: 1 },
      { ...purchase, quantity: -1 },
      { ...purchase, saveId: 'other' },
    ]) {
      expect(() => parseShopPurchase(body)).toThrow();
    }
  });
});
