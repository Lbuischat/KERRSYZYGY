export type DailyCommand={date:string;revision:number;templateId:number;action:'complete'|'swap'};
export type DailyBalance={credits:number;shopXp:number;xp:number;level:number};
export interface DailySnapshot {state:{date:string;order:number[];completed:number;changes:number;revision:number};wallet:{credits:number;shopXp:number};progression:{xp:number;level:number;xpGain:number}}
const valid=(n:unknown,max=2147483647):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
export function checkedDaily(raw:unknown):DailySnapshot {
 const d=raw as DailySnapshot;
 if(!d?.state||!d.wallet||!d.progression||!/^\d{4}-\d{2}-\d{2}$/.test(d.state.date)||!Array.isArray(d.state.order)||d.state.order.length!==10||new Set(d.state.order).size!==10||!d.state.order.every(i=>valid(i,10)&&i>0)||!valid(d.state.completed,10)||!valid(d.state.changes,3)||d.state.revision!==d.state.completed+d.state.changes||![d.wallet.credits,d.wallet.shopXp,d.progression.xp,d.progression.level].every(n=>valid(n))||d.progression.xp>=50+d.progression.level*5||typeof d.progression.xpGain!=='number'||!Number.isFinite(d.progression.xpGain)||d.progression.xpGain<0||d.progression.xpGain>.5)throw new Error('Invalid daily snapshot.');
 return {state:{...d.state,order:[...d.state.order]},wallet:{...d.wallet},progression:{...d.progression}};
}
export function dailyBalance(d:DailySnapshot):DailyBalance{return {credits:d.wallet.credits,shopXp:d.wallet.shopXp,xp:d.progression.xp,level:d.progression.level};}
export function sameDailyBalance(a:DailyBalance,b:DailyBalance){return a.credits===b.credits&&a.shopXp===b.shopXp&&a.xp===b.xp&&a.level===b.level;}
export function predictedDaily(before:DailySnapshot):DailyBalance {
 const id=before.state.order[before.state.completed];
 if(!id)throw new Error('Daily missions finished.');
 const base=[1,2,3,7].includes(id)?10:[4,5,6].includes(id)?20:40;
 const next=dailyBalance(before); next.credits+=base*2;next.shopXp+=base/2;next.xp+=Math.ceil(base*(1+before.progression.xpGain));
 while(next.xp>=50+next.level*5){next.xp-=50+next.level*5;next.level++;}
 if(!Object.values(next).every(n=>valid(n)))throw new Error('Daily balance limit.');
 return next;
}
export function dailyRecovery(before:DailySnapshot,remote:DailySnapshot,local:DailyBalance):'unchanged'|'apply'|'already-applied'|'conflict' {
 if(before.state.date!==remote.state.date)return 'conflict';
 const old=dailyBalance(before), actual=dailyBalance(remote), expected=predictedDaily(before);
 if(before.state.revision===remote.state.revision&&sameDailyBalance(old,actual)&&sameDailyBalance(old,local)&&JSON.stringify(before.state.order)===JSON.stringify(remote.state.order))return 'unchanged';
 if(remote.state.revision!==before.state.revision+1||remote.state.completed!==before.state.completed+1||remote.state.changes!==before.state.changes||JSON.stringify(remote.state.order)!==JSON.stringify(before.state.order)||!sameDailyBalance(expected,actual))return 'conflict';
 return sameDailyBalance(expected,local)?'already-applied':sameDailyBalance(old,local)?'apply':'conflict';
}

// Reuse the original revision and template after an uncertain response. A fresh
// GET alone cannot prove the first write will not commit later.
export async function retryPendingDaily(before:DailySnapshot,remote:DailySnapshot,local:DailyBalance,send:(command:DailyCommand)=>Promise<unknown>,read:()=>Promise<unknown>,current:()=>void):Promise<DailySnapshot>{
 if(dailyRecovery(before,remote,local)!=='unchanged')return remote;
 const templateId=before.state.order[before.state.completed];
 if(!templateId)throw new Error('Invalid pending daily reward.');
 let next:unknown;
 try{next=await send({date:before.state.date,revision:before.state.revision,templateId,action:'complete'});}
 catch{current();next=await read();}
 current();return checkedDaily(next);
}
