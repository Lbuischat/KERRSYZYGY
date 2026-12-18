import type { PersonalQuestDraft } from './game-persistence.service';
// Explicit, minimal copy only. Never upload private journal entries, arbitrary rewards, or extras.
export function personalQuestDraft(quest:{id:number;name:string;details:string;mode:'normal'|'focus';difficulty:'easy'|'medium'|'hard';durationSeconds?:number;privateQuest?:boolean;noReward?:boolean}):PersonalQuestDraft {
 if(quest.privateQuest||quest.noReward!==true||!Number.isSafeInteger(quest.id)||quest.id<1||!quest.name.trim()||quest.name.length>120||quest.details.length>1000||!['normal','focus'].includes(quest.mode)||!['easy','medium','hard'].includes(quest.difficulty))throw new Error('Only non-private, non-rewarding quests can be copied.');
 const durationSeconds=quest.mode==='normal'?0:quest.durationSeconds??0;
 if(!Number.isSafeInteger(durationSeconds)||quest.mode==='focus'&&(durationSeconds<60||durationSeconds>86400))throw new Error('Invalid quest duration.');
 return {clientId:`local-quest-${quest.id}`,title:quest.name.trim(),details:quest.details,mode:quest.mode,difficulty:quest.difficulty,durationSeconds,syncConsent:true};
}
export function checkedPersonalQuest(raw:unknown,draft:PersonalQuestDraft){const r=raw as {_id:string;client_id:string;title:string;details:string;mode:string;difficulty:string;duration_seconds:number;status:string;revision:number}|null;if(!r||typeof r._id!=='string'||!/^[a-f0-9]{24}$/i.test(r._id)||r.client_id!==draft.clientId||r.title!==draft.title||r.details!==draft.details||r.mode!==draft.mode||r.difficulty!==draft.difficulty||r.duration_seconds!==draft.durationSeconds||!['pending','active','completed','archived'].includes(r.status)||!Number.isSafeInteger(r.revision)||r.revision<0)throw new Error('Quest copy not confirmed.');return r;}
