import { EconomyJournal, type EconomyIntent, receiptMatches, validateIntent } from './economy-journal';
import { reconcileShopPurchase } from './shop-cloud-reconciliation';
import type { EconomySnapshot, PurchaseReceipt } from './backend-read.service';

const intent:EconomyIntent={accountId:'mongo-000000000000000000000001',operation:'fountain',itemCode:'astral-fountain',quantity:1,requestId:'test-fountain-0001'};
const receipt:PurchaseReceipt={_id:'000000000000000000000003',item_id:'000000000000000000000004',merchant:'fountain',request_id:intent.requestId,quantity:1,currency:'xp',unit_price:250,total_price:250,purchased_at:'2026-12-15T00:00:00.000Z'};
const snapshot:EconomySnapshot={accountId:intent.accountId.slice(6),saveId:'000000000000000000000002',wallet:{credits:0,shopXp:50},inventory:[{itemCode:'crimson-salve',quantity:1}],hotbar:[null,null,null],equipment:{melee:null,ranged:null,armor:null,accessory:null}};
const resolved={...intent,itemCode:'crimson-salve'};
describe('Fountain journal and reconciliation',()=>{
  it('accepts only the fountain placeholder and one offering',()=>{
    expect(validateIntent(intent,intent.accountId)).toEqual(intent);
    expect(()=>validateIntent(resolved,intent.accountId)).toThrow();
    expect(()=>validateIntent({...intent,quantity:2},intent.accountId)).toThrow();
  });
  it('keeps the request until a matching receipt is confirmed',()=>{
    const rows=new Map<string,string>();
    const journal=new EconomyJournal({getItem:k=>rows.get(k)??null,setItem:(k,v)=>{rows.set(k,v);},removeItem:k=>{rows.delete(k);}});
    journal.reserve(intent);
    expect(receiptMatches(intent,receipt)).toBe(true);
    expect(()=>journal.acknowledge(intent,{...receipt,merchant:'shop'})).toThrow();
    expect(journal.read(intent.accountId)).toEqual(intent);
    journal.acknowledge(intent,receipt);
    expect(journal.read(intent.accountId)).toBeNull();
  });
  it('applies a confirmed offering once, preserves conflicting local data and rejects other accounts',()=>{
    expect(reconcileShopPurchase(snapshot,{credits:0,shopXp:300,inventory:[]},resolved,receipt)).toBe('apply');
    expect(reconcileShopPurchase(snapshot,{credits:0,shopXp:50,inventory:[{id:'crimson-salve',quantity:1}]},resolved,receipt)).toBe('already-applied');
    expect(reconcileShopPurchase(snapshot,{credits:10,shopXp:300,inventory:[]},resolved,receipt)).toBe('conflict');
    expect(reconcileShopPurchase({...snapshot,accountId:'another'},{credits:0,shopXp:300,inventory:[]},resolved,receipt)).toBe('conflict');
  });
});
