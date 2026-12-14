import { ITEM_CATALOG } from '../inventory/item-catalog';
import { VILLAGE_ITEM_CATALOG } from '../inventory/village-item-catalog';
import { merchantOffer, merchantOffers } from './merchant-catalog';
import { parseShopPurchase } from './purchases.service';

describe('Game-only merchant catalog', () => {
  it('preserves all four merchant catalogs and excludes starter items', () => {
    const offers = merchantOffers();
    expect(offers.filter((o) => o.merchant === 'shop')).toHaveLength(60);
    expect(offers.filter((o) => o.merchant === 'forge')).toHaveLength(14);
    expect(offers.filter((o) => o.merchant === 'guild')).toHaveLength(10);
    expect(offers.filter((o) => o.merchant === 'farm')).toHaveLength(8);
    expect(merchantOffer('shop', 'berry')).toBeUndefined();
    expect(
      offers.every((o) => o.currency === 'credits' || o.currency === 'xp'),
    ).toBe(true);
  });
  it('preserves forge unlock, levels, equipment limits and material recipes', () => {
    expect(merchantOffer('forge', 'forge-comet-blade')).toMatchObject({
      price: 260,
      minLevel: 3,
      unique: true,
      requiresForgeUnlock: true,
      recipe: [
        { itemCode: 'forge-iron', quantity: 2 },
        { itemCode: 'forge-wood', quantity: 1 },
        { itemCode: 'forge-astral-steel', quantity: 1 },
      ],
    });
    expect(merchantOffer('forge', 'forge-iron')).toMatchObject({
      price: 30,
      unique: false,
    });
  });
  it('preserves merchant-specific prices without enabling unsupported purchase routes', () => {
    expect(merchantOffer('guild', 'guild-slime-soup')?.price).toBe(140);
    expect(merchantOffer('farm', 'farm-egg')?.price).toBe(25);
    for (const itemCode of ['forge-sword', 'guild-slime-soup', 'farm-egg']) {
      expect(() =>
        parseShopPurchase({
          itemCode,
          quantity: 1,
          requestId: 'test-request-00001',
        }),
      ).toThrow();
    }
  });
  it('does not let callers mutate the server configuration', () => {
    const copy = merchantOffer('forge', 'forge-comet-blade')!;
    copy.price = 1;
    copy.recipe![0].quantity = 999;
    expect(merchantOffer('forge', 'forge-comet-blade')?.price).toBe(260);
    expect(
      merchantOffer('forge', 'forge-comet-blade')?.recipe?.[0].quantity,
    ).toBe(2);
  });
});

describe('Village inventory catalog', () => {
  it('adds 22 distinct codes without changing the 79 original items', () => {
    expect(ITEM_CATALOG).toHaveLength(79);
    expect(VILLAGE_ITEM_CATALOG).toHaveLength(22);
    expect(
      new Set(
        [...ITEM_CATALOG, ...VILLAGE_ITEM_CATALOG].map((item) => item.code),
      ).size,
    ).toBe(101);
  });
  it('matches merchant prices while keeping village items out of the Shop', () => {
    for (const item of VILLAGE_ITEM_CATALOG) {
      expect(merchantOffer('shop', item.code)).toBeUndefined();
      const merchant = item.code.startsWith('guild-') ? 'guild' : 'farm';
      const offer = merchantOffer(merchant, item.code);
      if (item.price !== undefined) {
        expect(offer?.price).toBe(item.price);
        expect(offer?.currency).toBe(item.currency);
      } else {
        expect(offer).toBeUndefined();
        expect(item.usable).toBe(false);
      }
    }
  });
});
