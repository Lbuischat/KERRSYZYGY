import { QuestExtras, PersonalQuestRecord, questExtras, questOrder, materializeQuestRepeats, questReady } from '../task-panel/task.model';
import { LanguageService } from '../../../services/language/language.service';
import { GameplayTextPipe, gameplayText } from '../../../services/language/gameplay-text';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';

import { GamePersistenceService } from '../../../services/backend/game-persistence.service';
import { checkedPersonalQuest, personalQuestDraft } from '../../../services/backend/personal-quest-cloud';
import { AccountSessionService } from '../../../services/backend/account-session.service';

type QuestMode = 'normal' | 'focus';
type QuestDifficulty = 'easy' | 'medium' | 'hard';
type DateMode = 'today' | 'specific' | 'none';
type JournalType = 'active' | 'fulfilled' | 'wrapped';

interface QuestReward {
  xp: number;
  credits: number;
  shopXp: number;
}

interface QuestFormModel extends QuestExtras {
  name: string;
  details: string;
  mode: QuestMode;
  difficulty: QuestDifficulty;
  focusMinutes: number;
  dateMode: DateMode;
  dueDate: string;
}

export type PlayerQuest = PersonalQuestRecord;

interface WeeklySummary {
  completed: number;
  xp: number;
  credits: number;
  shopXp: number;
}

// =========================================
// REWARD RULES
// =========================================

const QUEST_REWARDS: Record<QuestDifficulty, QuestReward> = {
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
};

@Component({
  selector: 'app-new-quest',
  standalone: true,
  imports: [GameplayTextPipe, CommonModule, FormsModule],
  templateUrl: './new-quest.html',
  styleUrl: './new-quest.css'
})
export class NewQuest implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly language = inject(LanguageService);
  private translate(text:string):string { return gameplayText(text,this.language.language()); }
  private readonly platformId = inject(PLATFORM_ID);
  private readonly accountSession = inject(AccountSessionService);
  private readonly cloud=inject(GamePersistenceService);
  private destroyed=false;
  cloudQuestBusy=false;
  cloudQuestMessage='';
  canCopyQuest(quest:PlayerQuest):boolean{return !!this.accountSession.getAccessToken()&&!quest.privateQuest&&quest.noReward===true;}
  async copyQuestToCloud(quest:PlayerQuest):Promise<void>{
    if(this.cloudQuestBusy||!this.canCopyQuest(quest)||this.destroyed)return;
    const owner=this.accountSession.accountId(),token=this.accountSession.getAccessToken();if(!owner||!token)return;
    if(!window.confirm(this.translate('Copy title, description, difficulty and timer duration to your cloud account? No rewards or private notes are uploaded.')))return;
    const current=()=>!this.destroyed&&this.accountSession.accountId()===owner&&this.accountSession.getAccessToken()===token;
    this.cloudQuestBusy=true;
    try{const draft=personalQuestDraft(quest);let row=checkedPersonalQuest(await this.cloud.createPersonalQuest(owner,draft),draft);if(!current())return;
      if(quest.mode==='normal'&&quest.completed&&row.status==='pending'){row=checkedPersonalQuest(await this.cloud.changePersonalQuest(owner,row._id,row.revision,'complete'),draft);if(!current())return;}
      this.cloudQuestMessage=quest.mode==='focus'?'Cloud copy saved as a separate task; local timer history is not imported.':'Cloud copy saved. No rewards granted.';
    }catch{if(current())this.cloudQuestMessage='Cloud copy not confirmed. Retry the same task; edited copies may conflict.';}
    finally{this.cloudQuestBusy=false;if(!this.destroyed)this.cdr.markForCheck();}
  }


  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private get storageKey(): string {
    return this.accountSession.storageKey('playerQuests');
  }

  // =========================================
  // FORM
  // =========================================

  model: QuestFormModel = {
    ...questExtras({}),
    name: '',
    details: '',
    mode: 'normal',
    difficulty: 'easy',
    focusMinutes: 5,
    dateMode: 'today',
    dueDate: this.todayKey()
  };

  readonly focusOptions = [2, 5, 10, 15, 20, 30];

  editingId: number | null = null;

  successMessage = '';

  // =========================================
  // REACTIVE DIFFICULTY
  // =========================================

  readonly selectedDifficulty = signal<QuestDifficulty>('easy');

  readonly rewardState = computed<QuestReward>(() => {
    return QUEST_REWARDS[this.selectedDifficulty()];
  });

  get rewardPreview(): QuestReward {
    return (this.model.noReward || this.model.repeatParent !== undefined) ? {xp:0,credits:0,shopXp:0} : this.rewardState();
  }

  selectDifficulty(difficulty: QuestDifficulty): void {
    // Atualiza o Signal que controla a recompensa.
    this.selectedDifficulty.set(difficulty);

    // Atualiza o modelo usado pelo HTML.
    this.model = {
      ...this.model,
      difficulty
    };
  }

  // =========================================
  // JOURNAL STATE
  // =========================================

  selectedJournal: JournalType = 'active';

  expandedQuestId: number | null = null;

  showAll = false;

  private quests: PlayerQuest[] = [];

  private successTimer?: ReturnType<typeof setTimeout>;
  private trackingTimer?: ReturnType<typeof setInterval>;
  clock = Date.now();
  templates: {name:string; model: QuestFormModel}[] = [];
  templateName = '';
  dailyLimit = 0;

  // =========================================
  // LIFECYCLE
  // =========================================

  ngOnInit(): void {
    if (!this.isBrowser) return;

    this.loadQuests();
    this.restoreDraft();
    this.restorePreferences();
    this.loadTemplates();
    this.trackingTimer=setInterval(()=>{this.clock=Date.now();this.cdr.markForCheck();},1000);
  }

  ngOnDestroy(): void {
    this.destroyed=true;
    this.saveDraft();
    if(this.trackingTimer)clearInterval(this.trackingTimer);
    if (this.successTimer) {
      clearTimeout(this.successTimer);
    }
  }

  // =========================================
  // DATES
  // =========================================

  get minDate(): string {
    return this.todayKey();
  }

  private todayKey(): string {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // =========================================
  // CREATE / UPDATE QUEST
  // =========================================

  saveQuest(form: NgForm): void {
    if (!this.isBrowser) return;

    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    const name = this.model.name.trim();

    if (!name) return;

    // Recompensa calculada pela dificuldade
    // selecionada de verdade, não por valor fixo.
    const difficulty = this.selectedDifficulty();

    const rewards = this.rewardPreview;

    const dueDate =
      this.model.dateMode === 'today'
        ? this.todayKey()
        : this.model.dateMode === 'none' ? undefined : this.model.dueDate;

    if (this.model.dateMode === 'specific' && !dueDate) { this.showSuccess('Choose a date.'); return; }
    if (this.model.mode === 'focus' && (!Number.isInteger(this.model.focusMinutes) || this.model.focusMinutes < 1 || this.model.focusMinutes > 240)) return;
    const extras = questExtras(this.model);
    if (extras.repeatParent !== undefined) extras.noReward = true;
    if (extras.repeat === 'custom' && !extras.repeatDays?.length) { this.showSuccess('Choose at least one repeat day.'); return; }
    if (extras.dependsOn && !this.validDependency(extras.dependsOn)) { this.showSuccess('Invalid mission dependency.'); return; }
    const durationSeconds =
      this.model.mode === 'focus'
        ? this.model.focusMinutes * 60
        : undefined;

    // =====================================
    // UPDATE EXISTING QUEST
    // =====================================

    if (this.editingId !== null) {
      this.quests = this.quests.map(quest => {
        if (quest.id !== this.editingId) {
          return quest;
        }

        return {
          ...quest,
          ...extras,
          name,
          details: this.model.details.trim(),
          mode: this.model.mode,
          difficulty,
          reward: rewards.xp,
          credits: rewards.credits,
          shopXp: rewards.shopXp,
          dueDate,
          durationSeconds,
          icon: this.model.mode === 'focus' ? '◎' : '✦'
        };
      });

      this.showSuccess('QUEST UPDATED');
    }

    // =====================================
    // CREATE NEW QUEST
    // =====================================

    else {
      const newQuest: PlayerQuest = {
        ...extras,
        id: Math.max(Date.now(), ...this.quests.map(q=>q.id+1)),
        icon: this.model.mode === 'focus' ? '◎' : '✦',
        name,
        details: this.model.details.trim(),
        mode: this.model.mode,
        difficulty,
        reward: rewards.xp,
        credits: rewards.credits,
        shopXp: rewards.shopXp,
        completed: false,
        archived: false,
        createdAt: Date.now(),
        dueDate,
        durationSeconds
      };

      this.quests = [
        ...this.quests,
        newQuest
      ];

      this.showSuccess('QUEST CREATED');
    }

    this.saveQuests();

    this.resetForm();
    form.resetForm(this.model);
    this.saveDraft();
  }

  // =========================================
  // EDIT QUEST
  // =========================================

  editQuest(quest: PlayerQuest): void {
    if (quest.completed) return;

    this.editingId = quest.id;

    this.model = {
      ...questExtras(quest),
      name: quest.name,
      details: quest.details,
      mode: quest.mode,
      difficulty: quest.difficulty,

      focusMinutes: quest.durationSeconds
        ? Math.round(quest.durationSeconds / 60)
        : 5,

      dateMode:
        !quest.dueDate ? 'none' : quest.dueDate !== this.todayKey() ? 'specific' : 'today',

      dueDate: quest.dueDate ?? this.todayKey()
    };

    // Sincroniza a dificuldade ao editar.
    this.selectedDifficulty.set(quest.difficulty);

    if (this.isBrowser) {
      this.scrollForm();
    }
  }

  cancelEdit(): void {
    this.resetForm();
    this.saveDraft();
  }

  // =========================================
  // RESET FORM
  // =========================================

  private resetForm(): void {
    this.editingId = null;

    this.model = {
      ...questExtras({}),
      name: '',
      details: '',
      mode: 'normal',
      difficulty: 'easy',
      focusMinutes: 5,
      dateMode: 'today',
      dueDate: this.todayKey()
    };

    this.selectedDifficulty.set('easy');
  }

  // =========================================
  // JOURNAL FILTERS
  // =========================================

  get activeQuests(): PlayerQuest[] {
    return this.quests
      .filter(quest => !quest.completed && !quest.archived)
      .sort(questOrder);
  }

  get fulfilledQuests(): PlayerQuest[] {
    return this.quests
      .filter(quest => quest.completed && !quest.archived)
      .sort(
        (a, b) =>
          (b.completedAt ?? 0) - (a.completedAt ?? 0)
      );
  }

  get wrappedQuests(): PlayerQuest[] {
    return this.quests
      .filter(quest => quest.archived)
      .sort(
        (a, b) =>
          (b.completedAt ?? 0) - (a.completedAt ?? 0)
      );
  }

  selectJournal(tab: JournalType): void {
    this.selectedJournal = tab;
    this.savePreferences();
    this.expandedQuestId = null;
    this.showAll = false;
  }

  get journalQuests(): PlayerQuest[] {
    let quests: PlayerQuest[];

    switch (this.selectedJournal) {
      case 'fulfilled':
        quests = this.fulfilledQuests;
        break;

      case 'wrapped':
        quests = this.wrappedQuests;
        break;

      default:
        quests = this.activeQuests;
    }

    quests = this.filterQuests(quests);
    return this.showAll || this.view !== 'list'
      ? quests
      : quests.slice(0, 5);
  }

  get currentJournalTotal(): number {
    switch (this.selectedJournal) {
      case 'fulfilled':
        return this.fulfilledQuests.length;

      case 'wrapped':
        return this.wrappedQuests.length;

      default:
        return this.activeQuests.length;
    }
  }

  toggleShowAll(): void {
    this.showAll = !this.showAll;
  }

  toggleQuestDetails(questId: number): void {
    this.expandedQuestId =
      this.expandedQuestId === questId
        ? null
        : questId;
  }

  // =========================================
  // DELETE ACTIVE QUEST
  // =========================================

  deleteQuest(questId: number): void {
    if (!this.confirmDelete()) return;
    if (this.quests.some(q=>q.dependsOn===questId)) { this.showSuccess('Other missions depend on this mission.'); return; }
    this.quests = this.quests.filter(
      quest => quest.id !== questId
    ).map(q=>q.dependsOn===questId?{...q,dependsOn:undefined}:q);

    this.saveQuests();

    this.expandedQuestId = null;

    this.showSuccess('QUEST REMOVED');
  }

  // =========================================
  // ARCHIVE QUEST
  // =========================================

  archiveQuest(questId: number): void {
    this.quests = this.quests.map(quest =>
      quest.id === questId
        ? {
            ...quest,
            archived: true
          }
        : quest
    );

    this.saveQuests();

    this.selectedJournal = 'wrapped';
    this.expandedQuestId = null;
  }

  // =========================================
  // RESTORE ARCHIVED QUEST
  // =========================================

  restoreQuest(questId: number): void {
    this.quests = this.quests.map(quest =>
      quest.id === questId
        ? {
            ...quest,
            archived: false
          }
        : quest
    );

    this.saveQuests();

    this.selectedJournal = 'fulfilled';
    this.expandedQuestId = null;
  }

  // =========================================
  // DELETE HISTORY
  // =========================================

  deleteHistoryQuest(questId: number): void {
    if (!this.confirmDelete()) return;
    if (this.quests.some(q=>q.dependsOn===questId)) { this.showSuccess('Other missions depend on this mission.'); return; }
    this.quests = this.quests.filter(
      quest => quest.id !== questId
    );

    this.saveQuests();

    this.expandedQuestId = null;
  }

  // =========================================
  // WEEKLY SUMMARY
  // =========================================

  get weeklySummary(): WeeklySummary {
    const weekStart =
      Date.now() - 7 * 24 * 60 * 60 * 1000;

    const completedQuests = this.quests.filter(
      quest =>
        quest.completed &&
        (quest.completedAt ?? 0) >= weekStart
    );

    return completedQuests.reduce<WeeklySummary>(
      (total, quest) => ({
        completed: total.completed + 1,
        xp: total.xp + quest.reward,
        credits: total.credits + quest.credits,
        shopXp: total.shopXp + quest.shopXp
      }),
      {
        completed: 0,
        xp: 0,
        credits: 0,
        shopXp: 0
      }
    );
  }

  // =========================================
  // LOCAL STORAGE
  // =========================================

  private loadQuests(): void {
    if (!this.isBrowser) return;

    const raw = localStorage.getItem(this.storageKey);

    if (!raw) {
      this.quests = [];
      return;
    }

    try {
      const saved: unknown = JSON.parse(raw);

      this.quests = Array.isArray(saved)
        ? saved.map(quest => this.normalizeQuest(quest))
        : [];
      if (materializeQuestRepeats(this.quests)) this.saveQuests();
    } catch {
      console.warn('Erro ao carregar missões.');
      this.quests = [];
    }
  }

  private normalizeQuest(raw: any): PlayerQuest {
    const difficulty: QuestDifficulty =
      raw?.difficulty === 'medium' ||
      raw?.difficulty === 'hard'
        ? raw.difficulty
        : 'easy';

    const rewards = QUEST_REWARDS[difficulty];

    const completed = Boolean(raw?.completed);

    // Missões ativas recebem os valores corretos
    // conforme a dificuldade.
    //
    // Missões já concluídas preservam seus valores
    // históricos para não alterar o relatório passado.
    const historicalValue = (
      value: unknown,
      fallback: number
    ): number => {
      if (value === undefined || value === null) {
        return fallback;
      }

      const parsed = Number(value);

      return Number.isFinite(parsed)
        ? Math.max(0, parsed)
        : fallback;
    };

    return {
      ...questExtras(raw ?? {}),
      id: Number(raw?.id) || Date.now(),
      icon: raw?.icon ?? '✦',
      name: raw?.name ?? raw?.title ?? 'Unnamed Quest',
      details: raw?.details ?? '',
      mode: raw?.mode === 'focus' ? 'focus' : 'normal',
      difficulty,

      reward: completed
        ? historicalValue(raw?.reward, rewards.xp)
        : (raw?.noReward || raw?.repeatParent != null) ? 0 : rewards.xp,

      credits: completed
        ? historicalValue(raw?.credits, rewards.credits)
        : (raw?.noReward || raw?.repeatParent != null) ? 0 : rewards.credits,

      shopXp: completed
        ? historicalValue(raw?.shopXp, rewards.shopXp)
        : (raw?.noReward || raw?.repeatParent != null) ? 0 : rewards.shopXp,

      completed,
      archived: Boolean(raw?.archived),
      createdAt: Number(raw?.createdAt) || Date.now(),

      completedAt: raw?.completedAt
        ? Number(raw.completedAt)
        : undefined,

      dueDate: raw?.dueDate,

      durationSeconds: raw?.durationSeconds
        ? Number(raw.durationSeconds)
        : undefined
    };
  }

  private saveQuests(): void {
    if (!this.isBrowser) return;

    localStorage.setItem(
      this.storageKey,
      JSON.stringify(this.quests)
    );
  }

  // =========================================
  // SUCCESS FEEDBACK
  // =========================================

  private showSuccess(message: string): void {
    this.successMessage = message;

    if (this.successTimer) {
      clearTimeout(this.successTimer);
    }

    this.successTimer = setTimeout(() => {
      this.successMessage = '';
    }, 2400);
  }

  // =========================================
  // NAVIGATION
  // =========================================

  search = '';
  categoryFilter = '';
  difficultyFilter = '';
  modeFilter = '';
  periodFilter = '';
  view: 'list'|'board'|'calendar' = 'list';
  hidePrivate = false;
  stepText = '';
  calendarDate = this.todayKey();
  readonly repeatDayOptions = [{day:0,label:'Sunday'},{day:1,label:'Monday'},{day:2,label:'Tuesday'},{day:3,label:'Wednesday'},{day:4,label:'Thursday'},{day:5,label:'Friday'},{day:6,label:'Saturday'}];
  readonly categories = [{value:'Study',label:'Study'},{value:'Work',label:'Work'},{value:'Health',label:'Health'},{value:'Personal',label:'Personal'},{value:'Creativity',label:'Creativity'},{value:'Other',label:'Other'}];
  readonly priorities = [{value:'low',label:'Low'},{value:'normal',label:'Normal'},{value:'high',label:'High'},{value:'urgent',label:'Urgent'}];
  get dependencyOptions(): PlayerQuest[] { return this.quests.filter(q=>q.id!==this.editingId&&!q.archived&&!q.privateQuest); }
  get filteredAll(): PlayerQuest[] {return this.filterQuests(this.quests.filter(q=>!q.archived));}
  get boardColumns() {return [{label:'Pending',items:this.filteredAll.filter(q=>!q.completed&&!q.started)},{label:'In progress',items:this.filteredAll.filter(q=>!q.completed&&q.started)},{label:'Completed',items:this.filteredAll.filter(q=>q.completed)}];}
  get calendarQuests() {return this.filteredAll.filter(q=>q.dueDate===this.calendarDate).sort(questOrder);}
  get todayPlannedCount() {return this.activeQuests.filter(q=>!q.paused&&(!q.dueDate||q.dueDate<=this.todayKey())).length;}
  get plannedMinutes() {return this.activeQuests.filter(q=>!q.paused&&(!q.dueDate||q.dueDate<=this.todayKey())).reduce((n,q)=>n+(q.estimatedMinutes||Math.ceil((q.durationSeconds||0)/60)),0);}
  get dueReminders() {return this.activeQuests.filter(q=>q.remind&&!q.paused&&q.dueDate&&q.dueDate<=this.todayKey()).length;}
  filterQuests(quests: PlayerQuest[]):PlayerQuest[] {
    const term=this.search.trim().toLocaleLowerCase();
    return quests.filter(q=>(!this.hidePrivate||!q.privateQuest)&&(!term||`${q.name} ${q.details} ${q.campaign??''}`.toLocaleLowerCase().includes(term))&&
      (!this.categoryFilter||q.category===this.categoryFilter)&&(!this.difficultyFilter||q.difficulty===this.difficultyFilter)&&
      (!this.modeFilter||q.mode===this.modeFilter)&&(!this.periodFilter||q.period===this.periodFilter));
  }
  dateStatus(q:PlayerQuest):string {return q.completed?'Completed':q.paused?'Paused':!q.dueDate?'No deadline':q.dueDate<this.todayKey()?'Overdue':q.dueDate===this.todayKey()?'Today':'Upcoming';}
  isReady(q:PlayerQuest):boolean {return questReady(q,this.quests);}
  validDependency(id:number):boolean {
    const visited=new Set<number>(this.editingId===null?[]:[this.editingId]);
    let next:number|undefined=id;
    while(next!==undefined){if(visited.has(next))return false;visited.add(next);const q=this.quests.find(x=>x.id===next);if(!q)return false;next=q.dependsOn;}
    return true;
  }
  toggleRepeatDay(day:number):void {const days=this.model.repeatDays??[];this.model.repeatDays=days.includes(day)?days.filter(d=>d!==day):[...days,day];this.saveDraft();}
  addStep():void {const text=this.stepText.trim().slice(0,120);if(!text||(this.model.steps?.length??0)>=30)return;this.model.steps=[...(this.model.steps??[]),{text,done:false}];this.stepText='';this.saveDraft();}
  removeStep(i:number):void {this.model.steps=(this.model.steps??[]).filter((_,j)=>j!==i);this.saveDraft();}
  toggleStep(q:PlayerQuest,i:number):void {if(q.completed||q.paused||!q.steps?.[i])return;q.steps[i].done=!q.steps[i].done;this.saveQuests();}
  changeProgress(q:PlayerQuest,delta:number):void {if(q.completed||q.paused)return;q.progress=Math.max(0,Math.min(q.target??0,(q.progress??0)+delta));this.saveQuests();}
  togglePin(q:PlayerQuest):void {q.pinned=!q.pinned;this.saveQuests();}
  togglePause(q:PlayerQuest):void {if(q.completed)return;if(!q.paused&&q.trackingSince)this.stopTracking(q);q.paused=!q.paused;this.saveQuests();}
  toggleStarted(q:PlayerQuest):void {if(q.completed||q.paused)return;q.started=!q.started;this.saveQuests();}
  rateQuest(q:PlayerQuest,rating:number):void {if(!q.completed)return;q.rating=rating;this.saveQuests();}
  duplicateQuest(q:PlayerQuest):void {
    const extras=questExtras(q);
    this.editingId=null;this.model={...extras,name:q.name,details:q.details,mode:q.mode,difficulty:q.difficulty,focusMinutes:Math.round((q.durationSeconds??300)/60),dateMode:'today',dueDate:this.todayKey(),
      noReward:true,repeat:'none',repeatGenerated:false,repeatParent:undefined,dependsOn:undefined,paused:false,started:false,rating:undefined,progress:0,trackedSeconds:0,trackingSince:undefined,alternativeGroup:'',steps:(extras.steps??[]).map(s=>({...s,done:false}))};
    this.selectedDifficulty.set(q.difficulty);this.saveDraft();this.scrollForm();
  }
  quickQuest():void {this.resetForm();this.model.noReward=true;this.model.dateMode='none';this.saveDraft();this.scrollForm();}
  private scrollForm():void {if(this.isBrowser)document.querySelector('.creator-card')?.scrollIntoView({behavior:'smooth'});}
  private confirmDelete():boolean {return this.isBrowser&&window.confirm(this.translate('Delete this quest permanently?'));}
  saveDraft():void {if(!this.isBrowser)return;try {const key=this.accountSession.storageKey('quest-draft-v1');if(!this.model.name&&!this.model.details&&this.editingId===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify({model:this.model,editingId:this.editingId}));}catch{/* storage unavailable */}}
  private restoreDraft():void {try {const raw=JSON.parse(localStorage.getItem(this.accountSession.storageKey('quest-draft-v1'))||'null');if(!raw?.model||typeof raw.model.name!=='string')return; if(raw.editingId!=null&&!this.quests.some(q=>q.id===raw.editingId&&!q.completed))return;this.model={...this.model,...raw.model,...questExtras(raw.model)};this.editingId=raw.editingId??null;this.selectedDifficulty.set(this.model.difficulty);}catch{/* invalid draft */}}
  savePreferences():void {if(!this.isBrowser)return;localStorage.setItem(this.accountSession.storageKey('quest-journal-preferences-v1'),JSON.stringify({search:this.search,categoryFilter:this.categoryFilter,difficultyFilter:this.difficultyFilter,modeFilter:this.modeFilter,periodFilter:this.periodFilter,view:this.view,selectedJournal:this.selectedJournal,hidePrivate:this.hidePrivate,dailyLimit:this.dailyLimit}));}
  private restorePreferences():void {try{const p=JSON.parse(localStorage.getItem(this.accountSession.storageKey('quest-journal-preferences-v1'))||'null');if(!p)return;for(const key of ['search','categoryFilter','difficultyFilter','modeFilter','periodFilter'] as const)if(typeof p[key]==='string')this[key]=p[key];if(['list','board','calendar'].includes(p.view))this.view=p.view;if(['active','fulfilled','wrapped'].includes(p.selectedJournal))this.selectedJournal=p.selectedJournal;this.hidePrivate=!!p.hidePrivate;this.dailyLimit=Math.max(0,Math.min(100,Number(p.dailyLimit)||0));}catch{/* invalid preferences */}}
  private loadTemplates():void {try{const raw=JSON.parse(localStorage.getItem(this.accountSession.storageKey('quest-templates-v1'))||'[]');if(Array.isArray(raw))this.templates=raw.filter(t=>t&&typeof t.name==='string'&&typeof t.model?.name==='string').slice(0,30);}catch{/* invalid data */}}
  private persistTemplates():void {if(this.isBrowser)localStorage.setItem(this.accountSession.storageKey('quest-templates-v1'),JSON.stringify(this.templates));}
  saveTemplate():void {const name=this.templateName.trim();if(!name||!this.model.name.trim()||this.templates.length>=30)return;this.templates=[...this.templates,{name,model:{...this.model,...questExtras(this.model),privateQuest:this.model.privateQuest,trackingSince:undefined,trackedSeconds:0,progress:0,steps:(this.model.steps??[]).map(s=>({...s,done:false}))}}];this.templateName='';this.persistTemplates();}
  useTemplate(index:number):void {const t=this.templates[index];if(!t)return;this.resetForm();this.model={...this.model,...t.model,...questExtras(t.model),dateMode:'today',dueDate:this.todayKey(),noReward:true,repeatGenerated:false,repeatParent:undefined,dependsOn:undefined,alternativeGroup:'',trackingSince:undefined,trackedSeconds:0,paused:false,started:false,progress:0,rating:undefined,steps:(t.model.steps??[]).map(s=>({...s,done:false}))};this.selectedDifficulty.set(this.model.difficulty);this.saveDraft();this.scrollForm();}
  deleteTemplate(index:number):void {if(!this.confirmDelete())return;this.templates=this.templates.filter((_,i)=>i!==index);this.persistTemplates();}
  trackedTime(q:PlayerQuest):number {return Math.floor((q.trackedSeconds??0)+(q.trackingSince?Math.max(0,this.clock-q.trackingSince)/1000:0));}
  stopTracking(q:PlayerQuest):void {if(!q.trackingSince)return;q.trackedSeconds=Math.floor((q.trackedSeconds??0)+Math.max(0,Date.now()-q.trackingSince)/1000);q.trackingSince=undefined;this.saveQuests();}
  toggleTracking(q:PlayerQuest):void {if(q.completed||q.paused)return;if(q.trackingSince){this.stopTracking(q);return;}for(const other of this.quests)if(other.trackingSince)this.stopTracking(other);q.trackingSince=Date.now();q.started=true;this.clock=Date.now();this.saveQuests();}
  exportHistory():void {if(!this.isBrowser)return;const data=this.quests.filter(q=>!q.privateQuest);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='quest-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

  backToGame(): void {
    this.saveDraft();
    void this.router.navigate(['/game']);
  }
}
