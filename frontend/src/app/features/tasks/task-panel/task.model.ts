export interface Task {
  id: number;
  icon: string;
  name: string;
  reward: number;
  completed: boolean;
}


export type QuestSource =
  | 'daily'
  | 'player';


export type QuestMode =
  | 'normal'
  | 'focus';


export type QuestDifficulty =
  | 'easy'
  | 'medium'
  | 'hard';


export type QuestProgressType =
  | 'manual'
  | 'counter'
  | 'xp'
  | 'timer';


export type QuestStatus =
  | 'on-the-way'
  | 'fulfilled'
  | 'wrapped-up';


export interface QuestReward {
  xp: number;
  credits: number;
  shopXp: number;
}


export interface Quest {

  id: string;

  templateId?: string;

  icon: string;

  title: string;

  details: string;

  source:
    QuestSource;

  mode:
    QuestMode;

  difficulty:
    QuestDifficulty;

  progressType:
    QuestProgressType;

  progress:
    number;

  target:
    number;

  requiredDifficulty?:
    QuestDifficulty;


  rewardXp:
    number;

  rewardCredits:
    number;

  rewardShopXp:
    number;


  durationSeconds?:
    number;

  completed:
    boolean;

  rewardClaimed:
    boolean;

  status:
    QuestStatus;

  createdAt:
    number;

  dueDate?:
    string;

  startedAt?:
    number;

  completedAt?:
    number;

}


export interface ActiveTimedQuest {

  questId:
    string;

  startedAt:
    number;

  endsAt:
    number;

}


export interface CreatePlayerQuestInput {

  title:
    string;

  details:
    string;

  mode:
    QuestMode;

  difficulty:
    QuestDifficulty;

  dueDate:
    string;

  durationSeconds?:
    number;

}


export interface RewardFeedback {

  nonce:
    number;

  questId:
    string;

  title:
    string;

  rewardXp:
    number;

  rewardCredits:
    number;

  rewardShopXp:
    number;

}


export interface WeeklyQuestSummary {

  completed:
    number;

  xp:
    number;

  credits:
    number;

  shopXp:
    number;

}


/*
 * =========================================================
 * RECOMPENSAS
 * =========================================================
 *
 * PLAYER:
 *
 * EASY
 * 15 XP
 * 30 Credits
 * 10 Shop XP
 *
 * MEDIUM
 * 30 XP
 * 60 Credits
 * 20 Shop XP
 *
 * HARD
 * 60 XP
 * 120 Credits
 * 40 Shop XP
 *
 *
 * DAILY recebe um pouco menos.
 */

export const QUEST_REWARDS:
  Record<
    QuestSource,
    Record<
      QuestDifficulty,
      QuestReward
    >
  > = {

    player: {

      easy: {
        xp: 15,
        credits: 30,
        shopXp: 10
      },

      medium: {
        xp: 30,
        credits: 60,
        shopXp: 20
      },

      hard: {
        xp: 60,
        credits: 120,
        shopXp: 40
      }

    },


    daily: {

      easy: {
        xp: 10,
        credits: 20,
        shopXp: 5
      },

      medium: {
        xp: 20,
        credits: 40,
        shopXp: 10
      },

      hard: {
        xp: 40,
        credits: 80,
        shopXp: 20
      }

    }

  };

// Metadados compartilhados pelo diário e pelo painel do jogo.
export interface QuestExtras {
  category?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  pinned?: boolean;
  paused?: boolean;
  privateQuest?: boolean;
  noReward?: boolean;
  repeat?: 'none' | 'daily' | 'weekly' | 'custom';
  repeatDays?: number[];
  repeatParent?: number;
  repeatGenerated?: boolean;
  steps?: { text: string; done: boolean }[];
  target?: number;
  progress?: number;
  unit?: string;
  notes?: string;
  campaign?: string;
  dependsOn?: number;
  estimatedMinutes?: number;
  period?: 'any' | 'morning' | 'afternoon' | 'evening';
  rating?: number;
  remind?: boolean;
  started?: boolean;
  alternativeGroup?: string;
  trackedSeconds?: number;
  trackingSince?: number;
}
export interface PersonalQuestRecord extends QuestExtras {
  id: number; name: string; details: string; icon: string;
  mode: QuestMode; difficulty: QuestDifficulty;
  reward: number; credits: number; shopXp: number;
  completed: boolean; archived: boolean; createdAt: number;
  completedAt?: number; dueDate?: string; durationSeconds?: number;
}
export function localQuestDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
// Preserva dados antigos e limita valores de entrada. Não altera recompensas históricas.
export function questExtras(raw: QuestExtras): QuestExtras {
  const target = Math.min(100000, Math.max(0, Math.floor(Number(raw.target) || 0)));
  return {
    category: typeof raw.category === 'string' ? raw.category.slice(0,60) : '',
    priority: ['low','normal','high','urgent'].includes(raw.priority ?? '') ? raw.priority : 'normal',
    pinned: !!raw.pinned, paused: !!raw.paused, privateQuest: !!raw.privateQuest, noReward: !!raw.noReward || Number.isSafeInteger(raw.repeatParent),
    repeat: ['daily','weekly','custom'].includes(raw.repeat ?? '') ? raw.repeat : 'none',
    repeatDays: Array.isArray(raw.repeatDays) ? [...new Set(raw.repeatDays.filter(d=>Number.isInteger(d)&&d>=0&&d<=6))] : [],
    repeatParent: Number.isSafeInteger(raw.repeatParent) ? raw.repeatParent : undefined,
    repeatGenerated: !!raw.repeatGenerated,
    steps: Array.isArray(raw.steps) ? raw.steps.filter(x=>x && typeof x.text==='string').slice(0,30).map(x=>({text:x.text.slice(0,120),done:!!x.done})) : [],
    target, progress: Math.min(target,Math.max(0,Math.floor(Number(raw.progress)||0))),
    unit: typeof raw.unit==='string' ? raw.unit.slice(0,30) : '',
    notes: typeof raw.notes==='string' ? raw.notes.slice(0,1000) : '',
    campaign: typeof raw.campaign==='string' ? raw.campaign.slice(0,60) : '',
    dependsOn: Number.isSafeInteger(raw.dependsOn) ? raw.dependsOn : undefined,
    estimatedMinutes: Math.min(1440,Math.max(0,Math.floor(Number(raw.estimatedMinutes)||0))),
    period: ['morning','afternoon','evening'].includes(raw.period ?? '') ? raw.period : 'any',
    rating: Number.isInteger(raw.rating)&&Number(raw.rating)>=1&&Number(raw.rating)<=5 ? raw.rating : undefined,
    remind: !!raw.remind, started: !!raw.started,
    alternativeGroup: typeof raw.alternativeGroup === 'string' ? raw.alternativeGroup.slice(0,60) : '',
    trackedSeconds: Math.max(0,Math.min(31536000,Math.floor(Number(raw.trackedSeconds)||0))),
    trackingSince: Number.isSafeInteger(raw.trackingSince) && Number(raw.trackingSince)>0 && Number(raw.trackingSince)<=Date.now() ? raw.trackingSince : undefined
  };
}
export function canWorkOnQuest(q: PersonalQuestRecord, all: PersonalQuestRecord[]): boolean {
  return !q.completed && !q.archived && !q.paused &&
    (!q.dueDate || q.dueDate <= localQuestDate()) &&
    (!q.dependsOn || all.some(other=>other.id===q.dependsOn && other.completed)) &&
    (!q.alternativeGroup || !all.some(other=>other.id!==q.id && other.alternativeGroup===q.alternativeGroup && other.completed));
}
export function questReady(q: PersonalQuestRecord, all: PersonalQuestRecord[]): boolean {
  return canWorkOnQuest(q, all) && !(q.steps ?? []).some(s=>!s.done) &&
    (q.progress ?? 0) >= (q.target ?? 0);
}
export function questOrder(a: PersonalQuestRecord,b: PersonalQuestRecord): number {
  const rank = {urgent:3,high:2,normal:1,low:0};
  return Number(!!b.pinned)-Number(!!a.pinned) ||
    Number(!!a.paused)-Number(!!b.paused) ||
    (a.dueDate||'9999').localeCompare(b.dueDate||'9999') ||
    rank[b.priority??'normal']-rank[a.priority??'normal'] || a.createdAt-b.createdAt;
}
// Uma próxima ocorrência por conclusão, sem retroagir nem gerar recompensas extras.
export function materializeQuestRepeats(quests: PersonalQuestRecord[], now = new Date()): boolean {
  let changed=false;
  const today=localQuestDate(now);
  for (const q of [...quests]) {
    if (!q.completed || !q.completedAt || q.repeatGenerated || !q.repeat || q.repeat==='none') continue;
    const parent=q.repeatParent??q.id;
    if (quests.some(other=>other.id!==q.id && other.repeatParent===parent && !other.completed)) continue;
    const next=new Date(q.completedAt);
    next.setDate(next.getDate()+(q.repeat==='weekly'?7:1));
    if(q.repeat==='custom') {
      if(!q.repeatDays?.length) continue;
      for(let i=0;i<7&&!q.repeatDays.includes(next.getDay());i++) next.setDate(next.getDate()+1);
    }
    const due=localQuestDate(next);
    if(due>today) continue;
    const id=Math.max(Date.now(),...quests.map(x=>x.id+1));
    q.repeatGenerated=true;
    quests.push({...q,id,repeatParent:parent,repeatGenerated:false,completed:false,archived:false,completedAt:undefined,
      createdAt:now.getTime(),dueDate:today,progress:0,steps:(q.steps??[]).map(s=>({...s,done:false})),
      started:false,trackingSince:undefined,trackedSeconds:0,alternativeGroup:'',rating:undefined,noReward:true,reward:0,credits:0,shopXp:0});
    changed=true;
  }
  return changed;
}
export function questStats(quests: PersonalQuestRecord[], now=new Date(), restDays: number[] = []) {
  const completed=quests.filter(q=>q.completed);
  const day=localQuestDate(now);
  const since=new Date(now); since.setDate(since.getDate()-6); const week=localQuestDate(since);
  const today=completed.filter(q=>q.completedAt && localQuestDate(new Date(q.completedAt))===day);
  const weekly=completed.filter(q=>q.completedAt && localQuestDate(new Date(q.completedAt))>=week);
  const focus=(list: PersonalQuestRecord[])=>Math.floor(list.filter(q=>q.mode==='focus').reduce((n,q)=>n+Math.max(0,Number(q.durationSeconds)||0),0)/60);
  const days=new Set(completed.filter(q=>q.completedAt).map(q=>localQuestDate(new Date(q.completedAt!))));
  const cursor=new Date(now); if(!days.has(day)) cursor.setDate(cursor.getDate()-1);
  let streak=0;
  // Descanso planejado não cria dias artificiais de atividade nem encerra a sequência.
  const rest=new Set(restDays.filter(d=>Number.isInteger(d)&&d>=0&&d<=6));
  if(rest.size===7) rest.clear();
  const oldest=completed.reduce((min,q)=>Math.min(min,q.completedAt??min),now.getTime());
  while(cursor.getTime()>=oldest-86400000) {
    if(days.has(localQuestDate(cursor))) streak++;
    else if(!rest.has(cursor.getDay())) break;
    cursor.setDate(cursor.getDate()-1);
  }
  return {completed:completed.length, today:today.length, weekly:weekly.length, focus:focus(completed),todayFocus:focus(today),weeklyFocus:focus(weekly),streak,
    trackedMinutes:Math.floor(quests.reduce((n,q)=>n+(Number(q.trackedSeconds)||0),0)/60),
    todayXp:today.reduce((n,q)=>n+(Number(q.reward)||0),0),todayCredits:today.reduce((n,q)=>n+(Number(q.credits)||0),0),
    rate:quests.length?Math.round(completed.length/quests.length*100):0,
    categories:[...new Set(completed.map(q=>q.category).filter(Boolean))].map(category=>({category,count:completed.filter(q=>q.category===category).length})),
    activity:Array.from({length:7},(_,i)=>{const d=new Date(since);d.setDate(d.getDate()+i);const date=localQuestDate(d);return {date,count:completed.filter(q=>q.completedAt&&localQuestDate(new Date(q.completedAt))===date).length};})};
}
