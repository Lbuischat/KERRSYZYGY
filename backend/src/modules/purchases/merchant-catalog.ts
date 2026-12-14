import { ITEM_CATALOG } from '../inventory/item-catalog';

// Game-only economy. No real money, premium currency purchases or payments.
// Preserve the existing merchants' prices, level gates and recipes during migration.
export type Merchant = 'shop' | 'forge' | 'guild' | 'farm';
export type GameCurrency = 'credits' | 'xp';
export interface MerchantOffer {
  merchant: Merchant;
  itemCode: string;
  price: number;
  currency: GameCurrency;
  // Same zero-based level shown by PlayerService in Angular (Mongo level - 1).
  minLevel: number;
  unique: boolean;
  requiresForgeUnlock: boolean;
  recipe?: readonly { itemCode: string; quantity: number }[];
}

interface VillageOffer {
  itemCode: string;
  price: number;
  minLevel?: number;
  unique?: boolean;
  recipe?: MerchantOffer['recipe'];
}

// These merchant definitions are configuration, not permission to grant items.
// Forge crafting consumes materials only, as in ForgeRuntime.tradeAction.
const FORGE: readonly VillageOffer[] = [
  {
    itemCode: 'forge-sword',
    price: 120,
    minLevel: 1,
    unique: true,
  },
  {
    itemCode: 'forge-catalyst',
    price: 120,
    minLevel: 1,
    unique: true,
  },
  {
    itemCode: 'forge-apprentice-armor',
    price: 150,
    minLevel: 1,
    unique: true,
  },
  {
    itemCode: 'forge-first-light',
    price: 180,
    minLevel: 1,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-iron',
        quantity: 1,
      },
      {
        itemCode: 'forge-crystal',
        quantity: 1,
      },
    ],
  },
  {
    itemCode: 'forge-comet-blade',
    price: 260,
    minLevel: 3,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-iron',
        quantity: 2,
      },
      {
        itemCode: 'forge-wood',
        quantity: 1,
      },
      {
        itemCode: 'forge-astral-steel',
        quantity: 1,
      },
    ],
  },
  {
    itemCode: 'forge-astral-bow',
    price: 280,
    minLevel: 3,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-wood',
        quantity: 2,
      },
      {
        itemCode: 'forge-astral-steel',
        quantity: 1,
      },
    ],
  },
  {
    itemCode: 'forge-orion-blade',
    price: 460,
    minLevel: 5,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-astral-steel',
        quantity: 1,
      },
      {
        itemCode: 'forge-ancient-crystal',
        quantity: 1,
      },
      {
        itemCode: 'forge-iron',
        quantity: 2,
      },
    ],
  },
  {
    itemCode: 'forge-quasar-staff',
    price: 500,
    minLevel: 5,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-ancient-crystal',
        quantity: 1,
      },
      {
        itemCode: 'forge-wood',
        quantity: 1,
      },
      {
        itemCode: 'forge-crystal',
        quantity: 1,
      },
    ],
  },
  {
    itemCode: 'forge-astral-armor',
    price: 420,
    minLevel: 5,
    unique: true,
    recipe: [
      {
        itemCode: 'forge-astral-steel',
        quantity: 1,
      },
      {
        itemCode: 'forge-ancient-crystal',
        quantity: 1,
      },
    ],
  },
  {
    itemCode: 'forge-iron',
    price: 30,
    minLevel: 1,
    unique: false,
  },
  {
    itemCode: 'forge-wood',
    price: 20,
    minLevel: 1,
    unique: false,
  },
  {
    itemCode: 'forge-crystal',
    price: 60,
    minLevel: 1,
    unique: false,
  },
  {
    itemCode: 'forge-astral-steel',
    price: 100,
    minLevel: 3,
    unique: false,
  },
  {
    itemCode: 'forge-ancient-crystal',
    price: 150,
    minLevel: 5,
    unique: false,
  },
];

const GUILD: readonly VillageOffer[] = [
  {
    itemCode: 'guild-astral-cake',
    price: 120,
  },
  {
    itemCode: 'guild-berry-tart',
    price: 135,
  },
  {
    itemCode: 'guild-adventurer-omelette',
    price: 85,
  },
  {
    itemCode: 'guild-rustic-toast',
    price: 80,
  },
  {
    itemCode: 'guild-slime-soup',
    price: 140,
  },
  {
    itemCode: 'guild-orion-stew',
    price: 180,
  },
  {
    itemCode: 'guild-crimson-nectar',
    price: 95,
  },
  {
    itemCode: 'guild-nebula-coffee',
    price: 110,
  },
  {
    itemCode: 'guild-comet-chocolate',
    price: 150,
  },
  {
    itemCode: 'guild-quasar-cookie',
    price: 135,
  },
];

const FARM: readonly VillageOffer[] = [
  {
    itemCode: 'farm-egg',
    price: 25,
  },
  {
    itemCode: 'farm-milk',
    price: 40,
  },
  {
    itemCode: 'farm-apple',
    price: 35,
  },
  {
    itemCode: 'farm-carrot',
    price: 20,
  },
  {
    itemCode: 'farm-bread',
    price: 60,
  },
  {
    itemCode: 'farm-cheese',
    price: 80,
  },
  {
    itemCode: 'farm-honey',
    price: 100,
  },
  {
    itemCode: 'farm-pie',
    price: 180,
  },
];

const village = (
  merchant: Exclude<Merchant, 'shop'>,
  rows: readonly VillageOffer[],
): MerchantOffer[] =>
  rows.map((row) => ({
    ...row,
    merchant,
    currency: 'credits',
    minLevel: row.minLevel ?? 0,
    unique: row.unique ?? false,
    requiresForgeUnlock: merchant === 'forge',
  }));

const shop: MerchantOffer[] = ITEM_CATALOG.flatMap((item) =>
  'price' in item &&
  typeof item.price === 'number' &&
  'currency' in item &&
  (item.currency === 'credits' || item.currency === 'xp')
    ? [
        {
          merchant: 'shop' as const,
          itemCode: item.code,
          price: item.price,
          currency: item.currency,
          minLevel: 0,
          unique: false,
          requiresForgeUnlock: false,
        },
      ]
    : [],
);

const offers = [
  ...shop,
  ...village('forge', FORGE),
  ...village('guild', GUILD),
  ...village('farm', FARM),
];
const byKey = new Map(
  offers.map((offer) => [`${offer.merchant}:${offer.itemCode}`, offer]),
);
if (byKey.size !== offers.length) throw new Error('Duplicate merchant offer');

// Return copies: callers must not be able to mutate server configuration.
function copy(offer: MerchantOffer): MerchantOffer {
  return {
    ...offer,
    ...(offer.recipe
      ? { recipe: offer.recipe.map((row) => ({ ...row })) }
      : {}),
  };
}
export function merchantOffers(): MerchantOffer[] {
  return offers.map(copy);
}
export function merchantOffer(
  merchant: Merchant,
  code: string,
): MerchantOffer | undefined {
  const offer = byKey.get(`${merchant}:${code}`);
  return offer ? copy(offer) : undefined;
}
