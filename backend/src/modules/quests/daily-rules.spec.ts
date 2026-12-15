import { dailyState, advanceDaily, parseDailyCommand, DAILY_TEMPLATES } from './daily-rules';
import { DailyService } from './daily.service';
import { Types } from 'mongoose';
const date='2026-12-11';
const save={current_levels:1,xp:0,credits:0,shop_xp:0};
describe('Server daily missions',()=>{
 it('always produces the same complete daily permutation',()=>{
  const a=dailyState(undefined,'test-save',date);expect(a).toEqual(dailyState(undefined,'test-save',date));expect([...a.order].sort((x,y)=>x-y)).toEqual(DAILY_TEMPLATES.map(t=>t[0]));
 });
 it('awards the original totals once per daily template',()=>{
  let state=dailyState(undefined,'test-save',date), wallet={...save};
  for(let i=0;i<10;i++){
   const cmd=parseDailyCommand({date,revision:state.revision,templateId:state.order[state.completed],action:'complete'}), result=advanceDaily(state,cmd,wallet);
   state=result.next; wallet={...wallet,...result.changes};
   expect(()=>advanceDaily(state,cmd,wallet)).toThrow();
  }
  expect(state.completed).toBe(10);expect(wallet.credits).toBe(440);expect(wallet.shop_xp).toBe(110);expect(wallet.current_levels).toBe(4);expect(wallet.xp).toBe(55);
 });
 it('allows only three swaps and never changes completed slots or pays for swaps',()=>{
  let state=dailyState(undefined,'test-save',date);
  state=advanceDaily(state,{date,revision:0,templateId:state.order[0],action:'complete'},save).next;
  const completed=state.order[0];
  for(let i=0;i<3;i++) {const r=advanceDaily(state,{date,revision:state.revision,templateId:state.order[1],action:'swap'},save);expect(r.changes).toEqual({});state=r.next;expect(state.order[0]).toBe(completed);}
  expect(()=>advanceDaily(state,{date,revision:state.revision,templateId:state.order[1],action:'swap'},save)).toThrow();
 });
 it('rejects arbitrary rewards and stale days',()=>{
  expect(()=>parseDailyCommand({date,revision:0,templateId:1,action:'complete',credits:10000})).toThrow();
  const state=dailyState(undefined,'a',date);expect(()=>advanceDaily(state,{date:'2026-12-10',revision:0,templateId:state.order[0],action:'complete'},save)).toThrow();
 });
 it('atomically refuses a stale state write and scopes by save owner',async()=>{
  const id=new Types.ObjectId(),owner=new Types.ObjectId();
  const row={...save,_id:id,user_id:owner,start_completed:true,updated_at:new Date()};
  const model={findOne:jest.fn(()=>({exec:async()=>row})),findOneAndUpdate:jest.fn((..._args:unknown[])=>({exec:async()=>null}))};
  const svc=new DailyService(model as any,{} as any), before=await svc.get(String(owner));
  await expect(svc.command(String(owner),{date:before.state.date,revision:0,templateId:before.state.order[0],action:'complete'})).rejects.toThrow('Save changed');
  expect(model.findOneAndUpdate.mock.calls[0]).toEqual([expect.objectContaining({_id:id,user_id:owner,slot:'main',daily_progress:{$exists:false},credits:0}),expect.objectContaining({$set:expect.objectContaining({credits:expect.any(Number),daily_progress:expect.objectContaining({completed:1})})}),expect.any(Object)]);
 });
});
