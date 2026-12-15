import { BadRequestException, ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { MAX_PROGRESS, progressFromItem } from '../purchases/progression';
import type { Save } from '../accounts/save.schema';

// Same ten templates and reward amounts as task-panel.ts; self-reported tasks.
export const DAILY_TEMPLATES = [
  [1,'Drink Water','Take a short break and drink some water.','easy'],
  [2,'Read for 10 Minutes','Read something useful for ten minutes.','easy'],
  [3,'Clean Your Space','Organize your desk or study area.','easy'],
  [4,'Study Session','Complete one focused study session.','medium'],
  [5,'Write Your Notes','Review and write down what you learned.','medium'],
  [6,'Complete One Goal','Finish one important objective today.','medium'],
  [7,'Take a Break','Move around and clear your mind.','easy'],
  [8,'Finish a Difficult Task','Complete something you have been postponing.','hard'],
  [9,'Deep Study','Complete a challenging learning objective.','hard'],
  [10,'Final Daily Mission','Complete your final mission of the day.','hard'],
] as const;
export const DAILY_REWARDS={easy:{xp:10,credits:20,shopXp:5},medium:{xp:20,credits:40,shopXp:10},hard:{xp:40,credits:80,shopXp:20}} as const;
export interface DailyState {date:string;order:number[];completed:number;changes:number;revision:number}
export function dailyDate(now=new Date()) {return now.toISOString().slice(0,10);}
function rank(seed:string,id:number){return createHash('sha256').update(`${seed}:${id}`).digest('hex');}
export function dailyState(raw:DailyState|undefined, owner:string, date:string):DailyState {
  if(raw?.date!==date){return {date,order:DAILY_TEMPLATES.map(t=>t[0]).sort((a,b)=>rank(`${owner}:${date}`,a).localeCompare(rank(`${owner}:${date}`,b))),completed:0,changes:0,revision:0};}
  if(!Array.isArray(raw.order)||raw.order.length!==10||new Set(raw.order).size!==10||raw.order.some(id=>!Number.isInteger(id)||id<1||id>10)||
    !Number.isInteger(raw.completed)||raw.completed<0||raw.completed>10||!Number.isInteger(raw.changes)||raw.changes<0||raw.changes>3||raw.revision!==raw.completed+raw.changes)throw new ConflictException('Invalid daily state.');
  return {date,order:[...raw.order],completed:raw.completed,changes:raw.changes,revision:raw.revision};
}
export function parseDailyCommand(raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Invalid daily command.');
  const d=raw as Record<string,unknown>;
  if(Object.keys(d).length!==4||typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||
     typeof d.revision!=='number'||!Number.isInteger(d.revision)||d.revision<0||d.revision>13||
     typeof d.templateId!=='number'||!Number.isInteger(d.templateId)||d.templateId<1||d.templateId>10||
     (d.action!=='complete'&&d.action!=='swap'))throw new BadRequestException('Invalid daily command.');
  return {date:d.date,revision:d.revision,templateId:d.templateId,action:d.action};
}
function increase(value:number,amount:number){if(!Number.isSafeInteger(value)||value<0||value>MAX_PROGRESS-amount)throw new ConflictException('Reward balance limit.');return value+amount;}
export function advanceDaily(state:DailyState,command:ReturnType<typeof parseDailyCommand>,save:Pick<Save,'current_levels'|'xp'|'shop_xp'|'credits'|'permanent_upgrades'>){
  if(state.date!==command.date||state.revision!==command.revision||state.completed>=10||state.order[state.completed]!==command.templateId)throw new ConflictException('Daily mission changed. Reload before retrying.');
  const next={...state,order:[...state.order],revision:state.revision+1};
  if(command.action==='swap'){
    if(state.changes>=3||state.completed>=9)throw new ConflictException('Daily swap limit.');
    const i=state.completed;
    const j=i+1+parseInt(rank(`${state.date}:${state.revision}`,command.templateId).slice(0,8),16)%(9-i);
    [next.order[i],next.order[j]]=[next.order[j],next.order[i]];
    next.changes++;
    return {next,changes:{}};
  }
  const template=DAILY_TEMPLATES.find(t=>t[0]===command.templateId)!;
  const reward=DAILY_REWARDS[template[3]];
  next.completed++;
  return {next,changes:{...progressFromItem(save,{usable:true,effect:{type:'xp',value:reward.xp}}),credits:increase(save.credits,reward.credits),shop_xp:increase(save.shop_xp,reward.shopXp)}};
}
