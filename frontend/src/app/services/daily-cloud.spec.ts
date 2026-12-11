import { checkedDaily,dailyBalance,dailyRecovery,predictedDaily,type DailySnapshot } from './daily-cloud';
const original:DailySnapshot={state:{date:'2026-12-11',order:[1,2,3,4,5,6,7,8,9,10],completed:0,changes:0,revision:0},wallet:{credits:0,shopXp:0},progression:{xp:45,level:0,xpGain:0}};
function after():DailySnapshot{return {...original,state:{...original.state,completed:1,revision:1},wallet:{credits:20,shopXp:5},progression:{xp:5,level:1,xpGain:0}};}
describe('Daily cloud reconciliation',()=>{
 it('rejects malformed state and invented balances',()=>{expect(()=>checkedDaily({...original,state:{...original.state,order:[1,1]}})).toThrow();expect(()=>checkedDaily({...original,wallet:{credits:-1,shopXp:0}})).toThrow();});
 it('computes level overflow and original rewards',()=>{expect(predictedDaily(original)).toEqual({credits:20,shopXp:5,xp:5,level:1});});
 it('recovers exactly one confirmed reward without duplication',()=>{expect(dailyRecovery(original,after(),dailyBalance(original))).toBe('apply');expect(dailyRecovery(original,after(),dailyBalance(after()))).toBe('already-applied');expect(dailyRecovery(original,original,dailyBalance(original))).toBe('unchanged');});
 it('refuses a conflicting wallet, state or day',()=>{expect(dailyRecovery(original,{...after(),wallet:{credits:999,shopXp:5}},dailyBalance(original))).toBe('conflict');expect(dailyRecovery(original,{...after(),state:{...after().state,date:'2026-12-12'}},dailyBalance(original))).toBe('conflict');expect(dailyRecovery(original,after(),{...dailyBalance(original),credits:7})).toBe('conflict');});
});
