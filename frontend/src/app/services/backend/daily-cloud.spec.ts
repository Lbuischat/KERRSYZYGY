import { checkedDaily,dailyBalance,dailyRecovery,predictedDaily,retryPendingDaily,type DailySnapshot } from './daily-cloud';
const original:DailySnapshot={state:{date:'2026-12-11',order:[1,2,3,4,5,6,7,8,9,10],completed:0,changes:0,revision:0},wallet:{credits:0,shopXp:0},progression:{xp:45,level:0,xpGain:0}};
function after():DailySnapshot{return {...original,state:{...original.state,completed:1,revision:1},wallet:{credits:20,shopXp:5},progression:{xp:5,level:1,xpGain:0}};}
describe('Daily cloud reconciliation',()=>{
 it('rejects malformed state and invented balances',()=>{expect(()=>checkedDaily({...original,state:{...original.state,order:[1,1]}})).toThrow();expect(()=>checkedDaily({...original,wallet:{credits:-1,shopXp:0}})).toThrow();});
 it('computes level overflow and original rewards',()=>{expect(predictedDaily(original)).toEqual({credits:20,shopXp:5,xp:5,level:1});});
 it('recovers exactly one confirmed reward without duplication',()=>{expect(dailyRecovery(original,after(),dailyBalance(original))).toBe('apply');expect(dailyRecovery(original,after(),dailyBalance(after()))).toBe('already-applied');expect(dailyRecovery(original,original,dailyBalance(original))).toBe('unchanged');});
 it('refuses a conflicting wallet, state or day',()=>{expect(dailyRecovery(original,{...after(),wallet:{credits:999,shopXp:5}},dailyBalance(original))).toBe('conflict');expect(dailyRecovery(original,{...after(),state:{...after().state,date:'2026-12-12'}},dailyBalance(original))).toBe('conflict');expect(dailyRecovery(original,after(),{...dailyBalance(original),credits:7})).toBe('conflict');});
 it('retries the original command after an uncertain write, and reads after a lost reply',async()=>{
  let sends=0,reads=0;
  const recovered=await retryPendingDaily(original,original,dailyBalance(original),async cmd=>{sends++;expect(cmd).toEqual({date:original.state.date,revision:0,templateId:1,action:'complete'});throw new Error('lost response');},async()=>{reads++;return after();},()=>{});
  expect(sends).toBe(1);expect(reads).toBe(1);expect(dailyRecovery(original,recovered,dailyBalance(original))).toBe('apply');
 });
 it('does not send another reward after a confirmed transition',async()=>{
  let sends=0;const result=await retryPendingDaily(original,after(),dailyBalance(original),async()=>{sends++;return after();},async()=>after(),()=>{});
  expect(sends).toBe(0);expect(result).toEqual(after());
 });
});
