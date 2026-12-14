import type { EconomySnapshot, MerchantOfferPreview, PurchaseReceipt } from './backend-read.service';
import { receiptMatches, type EconomyIntent } from './economy-journal';
import { sameEconomy, type LocalEconomy } from './shop-cloud-reconciliation';

export type VillageTrade = 'guild' | 'farm' | 'forge' | 'forge/craft';
export type Material = { itemCode: string; quantity: number };
export function matchVillageOffer(intent: EconomyIntent, offer: MerchantOfferPreview | undefined, price: number, recipe: readonly Material[]): boolean {
  if (!offer || intent.quantity !== 1 || offer.itemCode !== intent.itemCode || offer.merchant !== (intent.operation === 'forge/craft' ? 'forge' : intent.operation) || offer.currency !== 'credits' || offer.price !== price || !Number.isSafeInteger(price) || price < 1) return false;
  if (intent.operation !== 'forge/craft') return recipe.length === 0;
  const remote = offer.recipe;
  return !!remote?.length && remote.length === recipe.length && new Set(recipe.map(m=>m.itemCode)).size === recipe.length && recipe.every(m=>Number.isSafeInteger(m.quantity) && m.quantity>0 && m.itemCode!==intent.itemCode && remote.some(r=>r.itemCode===m.itemCode && r.quantity===m.quantity));
}
export function checkedVillageReceipt(intent: EconomyIntent, raw: unknown, price: number): PurchaseReceipt {
  const r = raw as PurchaseReceipt | null;
  const charge = intent.operation === 'forge/craft' ? 0 : price;
  if (!r || !receiptMatches(intent,raw) || r.currency !== 'credits' || !Number.isSafeInteger(price) || price < 1 || r.unit_price !== charge || r.total_price !== charge * intent.quantity || typeof r.item_id !== 'string' || !/^[a-fA-F0-9]{24}$/.test(r.item_id) || typeof r.purchased_at !== 'string' || !Number.isFinite(Date.parse(r.purchased_at))) throw new Error('Comprovante inválido. Operação preservada.');
  return r;
}
export function reconcileVillageTrade(after: EconomySnapshot, local: LocalEconomy, intent: EconomyIntent, receipt: PurchaseReceipt, recipe: readonly Material[]): 'apply'|'already-applied'|'conflict' {
  if (after.accountId !== intent.accountId.slice(6) || (intent.operation === 'forge/craft') !== (recipe.length > 0)) return 'conflict';
  const quantities = new Map(after.inventory.map(row=>[row.itemCode,row.quantity]));
  const owned = quantities.get(intent.itemCode) ?? 0;
  if (owned < intent.quantity) return 'conflict';
  if (sameEconomy(after,local)) return 'already-applied';
  quantities.set(intent.itemCode,owned-intent.quantity);
  for (const m of recipe) quantities.set(m.itemCode,(quantities.get(m.itemCode)??0)+m.quantity);
  const before: EconomySnapshot = {...after,wallet:{...after.wallet,credits:after.wallet.credits+receipt.total_price},inventory:[...quantities].filter(([,quantity])=>quantity>0).map(([itemCode,quantity])=>({itemCode,quantity}))};
  return sameEconomy(before,local)?'apply':'conflict';
}
