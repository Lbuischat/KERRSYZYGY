import { PurchasesService } from './purchases.service';

// Transaction double: verifies orchestration, not actual replica-set isolation.
function fixture() {
  const users=['000000000000000000000001','000000000000000000000002'];
  const saves=['000000000000000000000011','000000000000000000000012'];
  const itemId='000000000000000000000003';
  type Receipt = {save_id:string;request_id:string;merchant:string;purchased_at:Date;[key:string]:unknown};
  let state={wallet:{[saves[0]]:1500,[saves[1]]:0},receipts:[] as Receipt[],inventory:{} as Record<string,number>};
  let fail=false, missingItem=false;
  const session={withTransaction:async (fn:()=>Promise<unknown>)=>{const prior=structuredClone(state);try{return await fn();}catch(error){state=prior;throw error;}},endSession:async()=>{}};
  const read=(value:unknown)=>({session:(s:unknown)=>{expect(s).toBe(session);return {exec:async()=>value};},lean:()=>({exec:async()=>value}),exec:async()=>value});
  const saveModel={findOne:(filter:{user_id:unknown;start_completed:boolean})=>{expect(filter.start_completed).toBe(true);const id=saves[users.indexOf(String(filter.user_id))];return read(id?{_id:id,shop_xp:state.wallet[id]}:null);},updateOne:(filter:{_id:string},update:{$inc:{shop_xp:number}},options:{session:unknown})=>{expect(options.session).toBe(session);state.wallet[filter._id]+=update.$inc.shop_xp;return read({matchedCount:1});}};
  const itemModel={findOne:(filter:{code:string})=>read(missingItem?null:{_id:itemId,code:filter.code})};
  const inventoryModel={findOne:(filter:{save_id:string})=>read({quantity:state.inventory[filter.save_id]??0}),updateOne:(filter:{save_id:string},update:{$inc:{quantity:number}},options:{session:unknown})=>{expect(options.session).toBe(session);state.inventory[filter.save_id]=(state.inventory[filter.save_id]??0)+update.$inc.quantity;return read({matchedCount:1});}};
  const purchaseModel={findOne:(filter:{save_id:string;request_id:string})=>{const row=state.receipts.find(r=>r.save_id===filter.save_id&&r.request_id===filter.request_id);return read(row?{...row,toObject:()=>row}:null);},countDocuments:(filter:{save_id:string;merchant:string;purchased_at:{$gte:Date;$lt:Date}})=>read(state.receipts.filter(r=>r.save_id===filter.save_id&&r.merchant===filter.merchant&&r.purchased_at>=filter.purchased_at.$gte&&r.purchased_at<filter.purchased_at.$lt).length),create:async(rows:Receipt[],options:{session:unknown})=>{expect(options.session).toBe(session);if(fail)throw new Error('receipt failed');const row={...rows[0],_id:'000000000000000000000004'};state.receipts.push(row);return [{toObject:()=>row}];}};
  const service=new PurchasesService({startSession:async()=>session} as never,saveModel as never,itemModel as never,inventoryModel as never,purchaseModel as never);
  jest.spyOn(service,'ensureReady').mockResolvedValue(undefined);
  return {service,users,saves,state:()=>state,failReceipt:()=>{fail=true;},missingItem:()=>{missingItem=true;}};
}

describe('Fountain transaction orchestration',()=>{
  it('charges once, enforces four offers per UTC day, and isolates owners',async()=>{
    const f=fixture(), [user,other]=f.users, [save,otherSave]=f.saves;
    const requestId='test-fountain-0001';
    await expect(f.service.offerAtFountain(other,{requestId})).rejects.toThrow();
    const receipt=await f.service.offerAtFountain(user,{requestId});
    expect(await f.service.offerAtFountain(user,{requestId})).toEqual(receipt);
    expect(f.state().wallet[save]).toBe(1250);
    expect(f.state().inventory[save]).toBe(1);
    for(let i=2;i<=4;i++)await f.service.offerAtFountain(user,{requestId:'test-fountain-000'+i});
    await expect(f.service.offerAtFountain(user,{requestId:'test-fountain-0005'})).rejects.toThrow();
    expect(f.state().wallet[save]).toBe(500);
    expect(f.state().wallet[otherSave]).toBe(0);
    expect(f.state().inventory[save]).toBe(4);
    expect(f.state().receipts).toHaveLength(4);
    expect((await f.service.getFountainStatus(user)).remaining).toBe(0);
    expect((await f.service.getFountainStatus(other)).remaining).toBe(4);
    expect(await f.service.offerAtFountain(user,{requestId})).toEqual(receipt);
  });
  it('does not debit if the catalog is missing or the receipt write fails',async()=>{
    for(const mode of ['catalog','receipt']){
      const f=fixture();if(mode==='catalog')f.missingItem();else f.failReceipt();
      await expect(f.service.offerAtFountain(f.users[0],{requestId:'test-fountain-0001'})).rejects.toThrow();
      expect(f.state().wallet[f.saves[0]]).toBe(1500);
      expect(f.state().inventory[f.saves[0]]).toBeUndefined();
      expect(f.state().receipts).toHaveLength(0);
    }
  });
});
