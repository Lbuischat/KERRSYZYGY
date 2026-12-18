import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { isPlatformBrowser } from '@angular/common';
import { InventoryService } from '../../../services/inventory/inventory.service';
import { UpgradeService } from '../../../services/inventory/upgrade.service';
import { readGuestCharacter } from '../../../services/backend/guest-transfer';
import { AccountSessionService } from '../../../services/backend/account-session.service';
import { GEAR_SLOTS, GEAR_LABELS } from '../hud/inventory/inventory-item.model';
import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  OnDestroy,
  HostListener,
  computed,
  inject,
  PLATFORM_ID,
  signal
} from '@angular/core';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';

import { PlayerService } from '../../../services/game-state/player.service';
import { LanguageService } from '../../../services/language/language.service';
import { BackendReadService } from '../../../services/backend/backend-read.service';
import { PersonalQuestRecord, questStats, localQuestDate } from '../../tasks/task-panel/task.model';

import { CHARACTERS, resolveCharacter, characterPassiveDescription } from './character-catalog';

import { ProfileFlowControls } from './profile-flow-controls';

import {
  CharacterPortrait,
  Personagem
} from './character-portrait';

@Component({
  selector: 'app-player-info',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [GameplayTextPipe, 
    RouterLink,
    FormsModule,
    CharacterPortrait,
    ProfileFlowControls
  ],
  templateUrl: './player-info.html',
  styleUrl: './player-info.css'
})
export class PlayerInfo implements OnDestroy {

  // =========================================
  // TASKS
  // =========================================

  readonly languageService = inject(LanguageService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router);
  private readonly backend = inject(BackendReadService);
  readonly screen: 'character' | 'productivity' | 'personal' = this.route?.snapshot.data['screen'] ?? 'personal';
  get setup(): boolean { return this.account.journeyStage() !== 'game'; }
  private readonly refresh = signal(0);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly savingCharacter = signal(false);
  readonly characterError = signal(false);
  readonly hoverIndex = signal<number | null>(null);
  readonly pickedIndex = signal<number | null>(null);
  guestCharacterIndex:number|null=null;
  chooseGuestCharacter():void {if(this.guestCharacterIndex!==null)this.selecionarPersonagem(this.guestCharacterIndex);}

  private destroyed = false;
  readonly spriteX = computed(() => `${this.personagens.indexOf(this.personagemAtual) * 100 / (this.personagens.length - 1)}%`);
  readonly upcoming = computed(() => this.personalQuests.filter(q => !q.completed && !q.archived && !q.privateQuest && !!q.dueDate && q.dueDate >= localQuestDate()).sort((a,b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')).slice(0,8));

  private readonly inventory = inject(InventoryService);
  private readonly upgrades = inject(UpgradeService);
  private readonly account = inject(AccountSessionService);
  private readonly platform = inject(PLATFORM_ID);

  readonly passiveDescription = characterPassiveDescription;

  get savedCharacter(): Personagem { return resolveCharacter(this.playerService.p().characterName); }
  get savedIndex(): number { return this.personagens.findIndex(c => c.id === this.savedCharacter.id) + 1; }
  private readonly equipmentSnapshot = computed(() => {
    this.inventory.revision();
    const symbols = {melee:'⚔',ranged:'✧',armor:'⛨',accessory:'◇'};
    return GEAR_SLOTS.map(slot => ({slot,label:GEAR_LABELS[slot],symbol:symbols[slot],item:this.inventory.equipment(slot),bonus:this.inventory.equipmentBonus(slot)}));
  });
  get equipment() { return this.equipmentSnapshot(); }
  private readonly attributesSnapshot = computed(() => {
    this.inventory.revision();
    const tier = Math.floor(Math.max(0,this.playerService.level()) / 7);
    const permanent = this.upgrades.get('damage');
    const hit = (base:number) => Math.max(1,Math.round(base * (1+permanent)*100)/100);
    return [
      {label:'Vida máxima',symbol:'♥',value:100+tier*10+this.upgrades.get('maxHealth'),color:'#f296ab'},
      {label:'Stamina máxima',symbol:'ϟ',value:100+tier*5+this.upgrades.get('maxStamina'),color:'#8ddbeb'},
      {label:'Ataque',symbol:'⚔',value:hit(10+this.inventory.equipmentBonus('melee')),color:'#d5b5ff'},
      {label:'Disparo',symbol:'✧',value:hit(10+this.inventory.equipmentBonus('ranged')),color:'#c1d7ff'},
      {label:'Defesa',symbol:'⛨',value:this.inventory.equipmentBonus('armor')+this.inventory.equipmentBonus('accessory'),color:'#9cc5ee'}
    ];
  });
  get attributes() { return this.attributesSnapshot(); }
  private readSaved(key:string): unknown {
    this.refresh();
    if (!isPlatformBrowser(this.platform)) return null;
    try { return JSON.parse(localStorage.getItem(this.account.storageKey(key)) || 'null'); }
    catch { return null; }
  }
  private readonly questsSnapshot = computed<PersonalQuestRecord[]>(() => {this.refresh();const data=this.readSaved('playerQuests');return Array.isArray(data)?data.filter(q=>q && typeof q.id==='number'):[];});
  get personalQuests(): PersonalQuestRecord[] {return this.questsSnapshot();}
  private readonly productivitySnapshot = computed(() => questStats(this.personalQuests,new Date(),this.restDays));
  get productivity() {return this.productivitySnapshot();}
  private readonly campaignsSnapshot = computed(() => {const groups=new Map<string,PersonalQuestRecord[]>();for(const q of this.personalQuests){if(!q.campaign||q.privateQuest)continue;groups.set(q.campaign,[...(groups.get(q.campaign)??[]),q]);}return [...groups].map(([name,quests])=>({name,total:quests.length,completed:quests.filter(q=>q.completed).length}));});
  get campaigns() {return this.campaignsSnapshot();}
  get milestones() {const p=this.productivity;return [{label:'Apprentice adventurer',value:p.completed,target:10},{label:'Focus keeper',value:p.focus,target:300},{label:'Steady traveler',value:p.streak,target:7},{label:'Legendary adventurer',value:p.completed,target:100}];}
  readonly restDayOptions=[{day:0,label:'Sunday'},{day:1,label:'Monday'},{day:2,label:'Tuesday'},{day:3,label:'Wednesday'},{day:4,label:'Thursday'},{day:5,label:'Friday'},{day:6,label:'Saturday'}];
  private readonly restSnapshot = computed<number[]>(() => {this.refresh();const days=this.readSaved('quest-rest-days-v1');return Array.isArray(days)?days.filter(d=>Number.isInteger(d)&&d>=0&&d<=6):[];});
  get restDays():number[]{return this.restSnapshot();}
  toggleRestDay(day:number):void {if(!isPlatformBrowser(this.platform))return;const days=this.restDays;const next=days.includes(day)?days.filter(d=>d!==day):[...days,day];if(next.length<7){localStorage.setItem(this.account.storageKey('quest-rest-days-v1'),JSON.stringify(next));this.refresh.update(n=>n+1);}}
  private readonly weeklyGoalSnapshot = computed(() => {const n=Number(this.readSaved('quest-weekly-goal-v1'));return n>0?Math.min(1000,n):5;});
  get weeklyGoal():number {return this.weeklyGoalSnapshot();}
  set weeklyGoal(n:number){if(isPlatformBrowser(this.platform)&&Number.isFinite(n)&&n>=1&&n<=1000){localStorage.setItem(this.account.storageKey('quest-weekly-goal-v1'),JSON.stringify(Math.floor(n)));this.refresh.update(x=>x+1);}}
  private readonly weeklyFocusSnapshot = computed(() => {const n=Number(this.readSaved('quest-weekly-focus-v1'));return n>0?Math.min(10080,n):60;});
  get weeklyFocusGoal():number {return this.weeklyFocusSnapshot();}
  set weeklyFocusGoal(n:number){if(isPlatformBrowser(this.platform)&&Number.isFinite(n)&&n>=1&&n<=10080){localStorage.setItem(this.account.storageKey('quest-weekly-focus-v1'),JSON.stringify(Math.floor(n)));this.refresh.update(x=>x+1);}}
  private readonly ratingSnapshot = computed(() => {const x=this.readSaved('quest-day-rating-v1') as {date:string;rating:number}|null;return x?.date===new Date().toDateString()?x.rating:0;});
  get dayRating():number {return this.ratingSnapshot();}
  setDayRating(n:number):void {if(isPlatformBrowser(this.platform)){localStorage.setItem(this.account.storageKey('quest-day-rating-v1'),JSON.stringify({date:new Date().toDateString(),rating:n}));this.refresh.update(x=>x+1);}}
  @HostListener('window:focus')
  @HostListener('window:storage')
  refreshProfile():void { this.refresh.update(n=>n+1); }
  private readonly historySnapshot = computed(() => {
    const completed = this.personalQuests.filter(q=>q.completed === true);
    const focus = completed.filter(q=>q.mode==='focus').reduce((sum,q)=>sum+(Number.isFinite(Number(q.durationSeconds)) ? Math.max(0,Number(q.durationSeconds)) : 0),0);
    const regions = this.readSaved('aster-discovered-regions-v1');
    const discovered = Array.isArray(regions) ? new Set(regions.filter(id=>id==='village'||id==='farm')).size : 0;
    return [
      {label:'Missões pessoais concluídas',value:String(completed.length)},
      {label:'Regiões registradas (vila e fazenda)',value:String(discovered)+' / 2'},
      {label:'Foco concluído · duração prevista',value:`${Math.floor(focus/3600)}h ${Math.floor(focus%3600/60)}min`},
      {label:'Inimigos derrotados',value:'Ainda não registrado'}
    ];
  });
  get history() {return this.historySnapshot();}

  // =========================================
  // CHARACTER SELECTION
  // =========================================



  readonly selectedCharacter = computed(() =>
    this.personagens[this.hoverIndex() ?? this.pickedIndex() ?? 0] ??
    this.personagens[0]
  );

  get personagemSelecionado(): number {
    return this.pickedIndex() ?? -1;
  }

  get personagemAtual(): Personagem {
    return this.selectedCharacter();
  }

  // =========================================
  // PROFILE STATUS
  // =========================================

  formIncompleto = false;
  perfilCriado = false;
  mostrarSucesso = false;

  private successTimer?: ReturnType<typeof setTimeout>;

  // =========================================
  // 20 CHARACTERS
  // =========================================

  readonly personagens: Personagem[] = CHARACTERS;

  // =========================================
  // CONSTRUCTOR
  // =========================================

  constructor(
    public playerService: PlayerService
  ) {

    // Restore previously selected character.
    const savedName =
      this.playerService.profile.characterName;

    const savedIndex = this.personagens.findIndex(
      personagem => personagem.nome === savedName || personagem.id === savedName
    );

    if (savedName && savedIndex >= 0) {
      this.pickedIndex.set(savedIndex);
    } else if(this.screen==='character'&&this.setup&&isPlatformBrowser(this.platform)&&this.account.getAccessToken()) {
      try {const name=readGuestCharacter(localStorage);if(name){const index=this.personagens.findIndex(c=>c.nome===name||c.id===name);if(index>=0)this.guestCharacterIndex=index;}}catch{/* Guest profile remains untouched. */}
    }

  }

  // =========================================
  // CHARACTER CAROUSEL
  // =========================================

  proximoPersonagem(): void {

    this.selecionarPersonagem(
      ((this.hoverIndex() ?? this.pickedIndex() ?? -1) + 1) %
      this.personagens.length
    );

  }

  personagemAnterior(): void {

    this.selecionarPersonagem(
      (
        (this.hoverIndex() ?? this.pickedIndex() ?? 0) -
        1 +
        this.personagens.length
      ) % this.personagens.length
    );

  }

  selecionarPersonagem(index: number): void {

    if (
      this.savingCharacter() || index < 0 ||
      index >= this.personagens.length
    ) {
      return;
    }

    this.pickedIndex.set(index);
    this.hoverIndex.set(null);

  }

  // Hover/foco é só visualização; apenas a confirmação escreve no save.
  previewCharacter(index: number | null): void { this.hoverIndex.set(index); }

  async confirmSelection(): Promise<void> {
    const index = this.pickedIndex();
    if (index === null || this.savingCharacter()) return;
    const character = this.personagens[index];
    this.savingCharacter.set(true);
    this.characterError.set(false);
    try {
      await this.backend.selectCharacter(character.id);
      this.playerService.profile.characterName = character.nome;
      this.playerService.profile.characterCreated = true;
      this.playerService.saveProfile();
      this.account.markStartCompleted();
      if (this.destroyed) return;
      if (this.setup) {
        if (this.account.advanceJourney('character', 'productivity')) await this.router.navigateByUrl('/productivity');
      } else {
        await this.router.navigateByUrl('/playerinfo');
      }
    } catch { this.characterError.set(true); }
    finally { this.savingCharacter.set(false); }
  }

  continueToPersonal(): void {
    if (this.account.advanceJourney('productivity', 'playerinfo')) {
      void this.router.navigateByUrl('/playerinfo');
    }
  }

  enterGame(): void {
    if (!this.setup || this.screen !== 'personal') return;
    this.playerService.saveProfile();
    if (this.account.advanceJourney('playerinfo', 'game')) {
      void this.router.navigateByUrl('/game');
    }
  }

  // =========================================
  // SAVE PROFILE
  // =========================================

  criarPerfil(form: NgForm): void {

    if (form.invalid) {

      this.formIncompleto = true;
      this.mostrarSucesso = false;

      form.control.markAllAsTouched();

      return;
    }

    this.formIncompleto = false;

    // Save profile data.
    this.playerService.saveProfile();

    this.perfilCriado = true;
    this.mostrarSucesso = true;

    // Clear previous success timer.
    if (this.successTimer) {
      clearTimeout(this.successTimer);
    }

    // Hide success message after 3 seconds.
    this.successTimer = setTimeout(() => {

      this.mostrarSucesso = false;
      this.successTimer = undefined;
      this.changeDetector.markForCheck();

    }, 3000);

  }

  // =========================================
  // CLEANUP
  // =========================================

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.successTimer) {
      clearTimeout(this.successTimer);
      this.successTimer = undefined;
    }

  }

}