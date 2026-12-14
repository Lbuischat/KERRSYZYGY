import { checkedShopReceipt, reconcileShopPurchase, sameEconomy } from './shop-cloud-reconciliation';
import type { EconomySnapshot, PurchaseReceipt } from './backend-read.service';
import { EconomyJournal, type EconomyIntent } from './economy-journal';
const intent:EconomyIntent={accountId:'mongo-000000000000000000000001',operation:'shop',itemCode:'copper-filament',quantity:1,requestId:'test-request-12345678'};
const receipt:PurchaseReceipt={_id:'000000000000000000000003',item_id:'000000000000000000000004',merchant:'shop',request_id:intent.requestId,quantity:1,currency:'credits',unit_price:90,total_price:90,purchased_at:'2026-12-10T00:00:00.000Z'};
const snapshot:EconomySnapshot={accountId:intent.accountId.slice(6),saveId:'000000000000000000000002',wallet:{credits:410,shopXp:0},inventory:[{itemCode:'berry',quantity:1},{itemCode:'copper-filament',quantity:1}],hotbar:[null,null,null],equipment:{melee:null,ranged:null,armor:null,accessory:null}};
const before={credits:500,shopXp:0,inventory:[{id:'berry',quantity:1}]};
const after={credits:410,shopXp:0,inventory:[{id:'copper-filament',quantity:1},{id:'berry',quantity:1}]};
describe('Cloud Shop reconciliation',()=>{
  it('accepts a matching receipt',()=>expect(checkedShopReceipt(intent,receipt,90,'credits')).toEqual(receipt));
  it('rejects a changed price or merchant',()=>{
    expect(()=>checkedShopReceipt(intent,{...receipt,total_price:1},90,'credits')).toThrow();
    expect(()=>checkedShopReceipt(intent,{...receipt,merchant:'guild'},90,'credits')).toThrow();
  });
  it('applies only the server-confirmed difference',()=>expect(reconcileShopPurchase(snapshot,before,intent,receipt)).toBe('apply'));
  it('does not apply the same purchase twice',()=>expect(reconcileShopPurchase(snapshot,after,intent,receipt)).toBe('already-applied'));
  it('refuses to replace divergent local progress',()=>{
    expect(reconcileShopPurchase(snapshot,{...before,credits:501},intent,receipt)).toBe('conflict');
    expect(reconcileShopPurchase(snapshot,{...before,inventory:[{id:'berry',quantity:2}]},intent,receipt)).toBe('conflict');
  });
  it('refuses another account snapshot',()=>expect(reconcileShopPurchase({...snapshot,accountId:'000000000000000000000005'},before,intent,receipt)).toBe('conflict'));
  it('does not accept duplicated local stacks',()=>expect(sameEconomy(snapshot,{...after,inventory:[{id:'berry',quantity:1},{id:'berry',quantity:1}]})).toBe(false));
  it('supports Shop XP receipts',()=>{
    const other={...snapshot,wallet:{credits:500,shopXp:10}};
    expect(reconcileShopPurchase(other,{...before,shopXp:100},intent,{...receipt,currency:'xp'})).toBe('apply');
  });
  it('releases only the explicitly rejected first attempt',()=>{
    const rows=new Map<string,string>();
    const journal=new EconomyJournal({getItem:k=>rows.get(k)??null,setItem:(k,v)=>{rows.set(k,v);},removeItem:k=>{rows.delete(k);}});
    journal.reserve(intent);
    expect(()=>journal.releaseRejectedFirstAttempt({...intent,requestId:'different-request-1234'})).toThrow();
    expect(journal.read(intent.accountId)).toEqual(intent);
    journal.releaseRejectedFirstAttempt(intent);
    expect(journal.read(intent.accountId)).toBeNull();
  });
});
