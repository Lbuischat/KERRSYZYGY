import type { EconomySnapshot, PurchaseReceipt } from './backend-read.service';
import { receiptMatches, type EconomyIntent } from './economy-journal';

export interface LocalEconomy {
  credits: number;
  shopXp: number;
  inventory: readonly { id: string; quantity: number }[];
}

// The local game still has offline rewards. Never merge or overwrite divergent saves.
export function sameEconomy(snapshot: EconomySnapshot, local: LocalEconomy): boolean {
  if (local.credits !== snapshot.wallet.credits || local.shopXp !== snapshot.wallet.shopXp ||
      local.inventory.length !== snapshot.inventory.length) return false;
  const quantities = new Map(local.inventory.map(row => [row.id, row.quantity]));
  return quantities.size === local.inventory.length && snapshot.inventory.every(row => quantities.get(row.itemCode) === row.quantity);
}

export function checkedShopReceipt(intent: EconomyIntent, raw: unknown, price: number, currency: 'credits' | 'xp'): PurchaseReceipt {
  const receipt = raw as PurchaseReceipt | null;
  if (intent.operation !== 'shop' || !receiptMatches(intent, raw) || !receipt ||
      receipt.currency !== currency || receipt.unit_price !== price ||
      !Number.isSafeInteger(price) || price < 1 || receipt.total_price !== price * intent.quantity ||
      !Number.isSafeInteger(receipt.total_price) || typeof receipt.item_id !== 'string' ||
      !/^[a-fA-F0-9]{24}$/.test(receipt.item_id) || typeof receipt.purchased_at !== 'string' ||
      !Number.isFinite(Date.parse(receipt.purchased_at))) throw new Error('Invalid purchase receipt.');
  return receipt;
}

// Compare both sides of an already committed operation. If the browser was
// closed after applying it, no second delivery or debit is necessary.
export function reconcileShopPurchase(snapshot: EconomySnapshot, local: LocalEconomy, intent: EconomyIntent, receipt: PurchaseReceipt): 'already-applied' | 'apply' | 'conflict' {
  if (snapshot.accountId !== intent.accountId.slice(6)) return 'conflict';
  const purchased = snapshot.inventory.find(row => row.itemCode === intent.itemCode);
  if (!purchased || purchased.quantity < intent.quantity) return 'conflict';
  if (sameEconomy(snapshot, local)) return 'already-applied';
  const before: EconomySnapshot = {
    ...snapshot,
    wallet: {credits: snapshot.wallet.credits + (receipt.currency === 'credits' ? receipt.total_price : 0),
      shopXp: snapshot.wallet.shopXp + (receipt.currency === 'xp' ? receipt.total_price : 0)},
    inventory: snapshot.inventory.map(row => row.itemCode === intent.itemCode ? {...row, quantity:row.quantity-intent.quantity} : row).filter(row => row.quantity > 0),
  };
  return sameEconomy(before, local) ? 'apply' : 'conflict';
}
