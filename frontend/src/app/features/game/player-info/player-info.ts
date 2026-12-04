import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { isPlatformBrowser } from '@angular/common';
import { InventoryService } from '../../../services/Inventory/inventory.service';
import { UpgradeService } from '../../../services/Inventory/upgrade.service';
import { AccountSessionService } from '../../../services/account-session.service';
import { GEAR_SLOTS, GEAR_LABELS } from '../hud/inventory/inventory-item.model';
import {
  Component,
  OnDestroy,
  computed,
  inject,
  PLATFORM_ID,
  signal
} from '@angular/core';

import { RouterLink } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';

import { PlayerService } from '../../../services/player.service';
import { LanguageService } from '../../../services/language/language.service';
import { TaskService } from '../../../services/tasks/task.service';
import { Task, PersonalQuestRecord, questStats } from '../../tasks/task-panel/task.model';

import { CHARACTERS, resolveCharacter, characterPassiveDescription } from './character-catalog';

import { ProfileFlowControls } from './profile-flow-controls';

import {
  CharacterPortrait,
  Personagem
} from './character-portrait';

@Component({
  selector: 'app-player-info',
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

  tasks: Task[] = [];
  readonly languageService = inject(LanguageService);

  private readonly inventory = inject(InventoryService);
  private readonly upgrades = inject(UpgradeService);
  private readonly account = inject(AccountSessionService);
  private readonly platform = inject(PLATFORM_ID);

  readonly passiveDescription = characterPassiveDescription;

  get savedCharacter(): Personagem { return resolveCharacter(this.playerService.p().characterName); }
  get savedIndex(): number { return this.personagens.findIndex(c => c.id === this.savedCharacter.id) + 1; }
  get equipment() {
    this.inventory.revision();
    const symbols = {melee:'⚔',ranged:'✧',armor:'⛨',accessory:'◇'};
    return GEAR_SLOTS.map(slot => ({slot,label:GEAR_LABELS[slot],symbol:symbols[slot],item:this.inventory.equipment(slot),bonus:this.inventory.equipmentBonus(slot)}));
  }
  get attributes() {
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
  }
  private readSaved(key:string): unknown {
    if (!isPlatformBrowser(this.platform)) return null;
    try { return JSON.parse(localStorage.getItem(this.account.storageKey(key)) || 'null'); }
    catch { return null; }
  }
  get personalQuests(): PersonalQuestRecord[] {const data=this.readSaved('playerQuests');return Array.isArray(data)?data.filter(q=>q && typeof q.id==='number'):[];}
  get productivity() {return questStats(this.personalQuests,new Date(),this.restDays);}
  get campaigns() {const groups=new Map<string,PersonalQuestRecord[]>();for(const q of this.personalQuests){if(!q.campaign||q.privateQuest)continue;groups.set(q.campaign,[...(groups.get(q.campaign)??[]),q]);}return [...groups].map(([name,quests])=>({name,total:quests.length,completed:quests.filter(q=>q.completed).length}));}
  get milestones() {const p=this.productivity;return [{label:'Apprentice adventurer',value:p.completed,target:10},{label:'Focus keeper',value:p.focus,target:300},{label:'Steady traveler',value:p.streak,target:7},{label:'Legendary adventurer',value:p.completed,target:100}];}
  readonly restDayOptions=[{day:0,label:'Sunday'},{day:1,label:'Monday'},{day:2,label:'Tuesday'},{day:3,label:'Wednesday'},{day:4,label:'Thursday'},{day:5,label:'Friday'},{day:6,label:'Saturday'}];
  get restDays():number[]{const days=this.readSaved('quest-rest-days-v1');return Array.isArray(days)?days.filter(d=>Number.isInteger(d)&&d>=0&&d<=6):[];}
  toggleRestDay(day:number):void {if(!isPlatformBrowser(this.platform))return;const days=this.restDays;const next=days.includes(day)?days.filter(d=>d!==day):[...days,day];if(next.length<7)localStorage.setItem(this.account.storageKey('quest-rest-days-v1'),JSON.stringify(next));}
  get weeklyGoal():number {const n=Number(this.readSaved('quest-weekly-goal-v1'));return n>0?Math.min(1000,n):5;}
  set weeklyGoal(n:number){if(isPlatformBrowser(this.platform)&&Number.isFinite(n)&&n>=1&&n<=1000)localStorage.setItem(this.account.storageKey('quest-weekly-goal-v1'),JSON.stringify(Math.floor(n)));}
  get weeklyFocusGoal():number {const n=Number(this.readSaved('quest-weekly-focus-v1'));return n>0?Math.min(10080,n):60;}
  set weeklyFocusGoal(n:number){if(isPlatformBrowser(this.platform)&&Number.isFinite(n)&&n>=1&&n<=10080)localStorage.setItem(this.account.storageKey('quest-weekly-focus-v1'),JSON.stringify(Math.floor(n)));}
  get dayRating():number {const x=this.readSaved('quest-day-rating-v1') as {date:string;rating:number}|null;return x?.date===new Date().toDateString()?x.rating:0;}
  setDayRating(n:number):void {if(isPlatformBrowser(this.platform))localStorage.setItem(this.account.storageKey('quest-day-rating-v1'),JSON.stringify({date:new Date().toDateString(),rating:n}));}
  get history() {
    const saved = this.readSaved('playerQuests');
    const completed = Array.isArray(saved) ? saved.filter(q=>q && q.completed === true) : [];
    const focus = completed.filter(q=>q.mode==='focus').reduce((sum,q)=>sum+(Number.isFinite(Number(q.durationSeconds)) ? Math.max(0,Number(q.durationSeconds)) : 0),0);
    const regions = this.readSaved('aster-discovered-regions-v1');
    const discovered = Array.isArray(regions) ? new Set(regions.filter(id=>id==='village'||id==='farm')).size : 0;
    return [
      {label:'Missões pessoais concluídas',value:String(completed.length)},
      {label:'Regiões registradas (vila e fazenda)',value:String(discovered)+' / 2'},
      {label:'Foco concluído · duração prevista',value:`${Math.floor(focus/3600)}h ${Math.floor(focus%3600/60)}min`},
      {label:'Inimigos derrotados',value:'Ainda não registrado'}
    ];
  }

  // =========================================
  // CHARACTER SELECTION
  // =========================================

  private readonly selectedIndex = signal(0);

  readonly selectedCharacter = computed(() =>
    this.personagens[this.selectedIndex()] ??
    this.personagens[0]
  );

  get personagemSelecionado(): number {
    return this.selectedIndex();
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
    public playerService: PlayerService,
    private taskService: TaskService
  ) {

    this.tasks = this.taskService.getRandomTasks(3);

    // Restore previously selected character.
    const savedName =
      this.playerService.profile.characterName;

    const savedIndex = this.personagens.findIndex(
      personagem => personagem.id === resolveCharacter(savedName).id
    );

    if (savedIndex >= 0) {
      this.selectedIndex.set(savedIndex);
    }

  }

  // =========================================
  // TASK PROGRESS
  // =========================================

  get completedTasks(): number {
    return this.tasks.filter(task => task.completed).length;
  }

  get taskProgress(): number {
    return this.tasks.length
      ? (this.completedTasks / this.tasks.length) * 100
      : 0;
  }

  completeTask(task: Task): void {

    if (task.completed) {
      return;
    }

    task.completed = true;

    this.playerService.addXp(task.reward);

  }

  // =========================================
  // CHARACTER CAROUSEL
  // =========================================

  proximoPersonagem(): void {

    this.selecionarPersonagem(
      (this.personagemSelecionado + 1) %
      this.personagens.length
    );

  }

  personagemAnterior(): void {

    this.selecionarPersonagem(
      (
        this.personagemSelecionado -
        1 +
        this.personagens.length
      ) % this.personagens.length
    );

  }

  selecionarPersonagem(index: number): void {

    if (
      index < 0 ||
      index >= this.personagens.length
    ) {
      return;
    }

    this.selectedIndex.set(index);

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

    // Save selected character.
    this.playerService.profile.characterName =
      this.personagemAtual.nome;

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

    }, 3000);

  }

  // =========================================
  // CLEANUP
  // =========================================

  ngOnDestroy(): void {

    if (this.successTimer) {
      clearTimeout(this.successTimer);
      this.successTimer = undefined;
    }

  }

}