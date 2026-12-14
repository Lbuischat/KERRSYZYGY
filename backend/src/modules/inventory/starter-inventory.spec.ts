import { Types, type Connection } from 'mongoose';
import { ensureStarterInventory } from './starter-inventory';
import { STARTER_ITEMS } from './item-catalog';

describe('Starter inventory provisioning', () => {
  const saveId=new Types.ObjectId(), userId=new Types.ObjectId().toString();
  const fixture=(initial:Record<string,number>={},badIndex=false,missing?:string)=>{
    let state={initialized:false,stock:{...initial}};
    const read=(value:unknown)=>({session:()=>({exec:async()=>value})});
    const inventory={init:async()=>{},listIndexes:async()=>[{key:{save_id:1,item_id:1},unique:!badIndex}],
      updateOne:jest.fn((filter,update)=>({exec:async()=>{if(!Object.hasOwn(state.stock,filter.item_id))state.stock[filter.item_id]=update.$setOnInsert.quantity;}}))};
    const items={init:async()=>{},findOne:jest.fn(({code})=>read(code===missing?null:{_id:code}))};
    const saves={findOne:jest.fn(()=>read({starter_inventory_initialized:state.initialized})),updateOne:jest.fn(()=>({exec:async()=>{state.initialized=true;return {matchedCount:1};}}))};
    const db={model:(name:string)=>({Save:saves,Inventory:inventory,Item:items}[name]),transaction:async(fn:(session:unknown)=>Promise<void>)=>{
      const before={initialized:state.initialized,stock:{...state.stock}};
      try{await fn({});}catch(e){state=before;throw e;}
    }} as unknown as Connection;
    return {db,inventory,saves,state:()=>state};
  };
  it('creates exactly the original starter items on first login',async()=>{
    const f=fixture();await ensureStarterInventory(f.db,saveId,userId);
    expect(f.state().stock).toEqual(Object.fromEntries(STARTER_ITEMS.map(s=>[s.code,s.quantity])));
    expect(f.state().initialized).toBe(true);
    expect(f.saves.findOne).toHaveBeenCalledWith({_id:saveId,user_id:new Types.ObjectId(userId),slot:'main'});
  });
  it('preserves old quantities including zero and never repeats initialization',async()=>{
    const f=fixture({'berry':0,'star-fragment':12});await ensureStarterInventory(f.db,saveId,userId);
    expect(f.state().stock).toEqual({'berry':0,'star-fragment':12,'astral-potion':3});
    await ensureStarterInventory(f.db,saveId,userId);expect(f.inventory.updateOne).toHaveBeenCalledTimes(3);
  });
  it('rejects a missing unique index before any write',async()=>{
    const f=fixture({},true);await expect(ensureStarterInventory(f.db,saveId,userId)).rejects.toThrow('not ready');
    expect(f.inventory.updateOne).not.toHaveBeenCalled();expect(f.state().initialized).toBe(false);
  });
  it('rolls back partial starter provisioning when an item definition is missing',async()=>{
    const f=fixture({},false,'star-fragment');await expect(ensureStarterInventory(f.db,saveId,userId)).rejects.toThrow('not found');
    expect(f.state()).toEqual({initialized:false,stock:{}});
  });
});
