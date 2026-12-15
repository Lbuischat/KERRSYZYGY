import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { Component, inject, OnDestroy } from '@angular/core';
import { AccountSessionService } from '../../../services/backend/account-session.service';
import { GamePersistenceService } from '../../../services/backend/game-persistence.service';
import { BackendReadService, compareEconomySnapshot } from '../../../services/backend/backend-read.service';
import { InventoryService } from '../../../services/inventory/inventory.service';
import { QuickbarService } from '../../../services/inventory/quickbar.service';
import { PlayerService } from '../../../services/game-state/player.service';
import { sameEconomy } from '../../../services/backend/shop-cloud-reconciliation';
import { withProgress } from '../../../services/backend/cloud-progression';
import { buildCloudRestore, writeCloudRestore } from '../../../services/backend/cloud-restore';
import { UpgradeService } from '../../../services/inventory/upgrade.service';
import { Router } from '@angular/router';

import { GameSettingsService } from './settings.service';

type SettingsSection = 'gameplay' | 'sound' | 'accessibility' | 'graphics';

@Component({
  imports: [GameplayTextPipe, ],
  selector: 'app-settings',
  styleUrl: './settings.css',
  templateUrl: './settings.html',
})
export class Settings implements OnDestroy {
  private readonly account = inject(AccountSessionService);
  private readonly cloud = inject(GamePersistenceService);
  private readonly backend = inject(BackendReadService);
  private readonly inventory = inject(InventoryService);
  private readonly quickbar = inject(QuickbarService);
  private readonly player = inject(PlayerService);
  private readonly upgrades = inject(UpgradeService);
  private destroyed = false;
  loadoutBusy = false;
  loadoutMessage = '';
  async syncLoadout(direction: 'upload'|'download'): Promise<void> {
    if (this.loadoutBusy || this.destroyed) return;
    const account = this.account.accountId(), token = this.account.getAccessToken();
    if (!account || !token) { this.loadoutMessage = 'Sign in to synchronize equipment.'; return; }
    const current = () => !this.destroyed && this.account.accountId() === account && this.account.getAccessToken() === token;
    const local = () => ({credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()});
    const loadout = () => ({slots:[...this.quickbar.slots()],equipment:this.inventory.snapshotEquipment()});
    const before = loadout();
    this.loadoutBusy = true;
    try {
      const remote = await this.backend.getEconomySnapshot();
      if (!current()) return;
      if (!sameEconomy(remote,local()) || JSON.stringify(before)!==JSON.stringify(loadout())) throw new Error('Local economy or equipment differs. No loadout replaced.');
      if (direction === 'upload') {
        const result = await this.cloud.saveCloudLoadout(account,before.slots,before.equipment);
        if (!current()) return;
        if (!result || typeof result !== 'object' || !('slots' in result) || !('equipment' in result) || JSON.stringify(result.slots)!==JSON.stringify(before.slots) || JSON.stringify(result.equipment)!==JSON.stringify(before.equipment)) throw new Error('Cloud equipment not confirmed.');
      } else {
        // The snapshot was validated and both local and remote inventories agree.
        if (!remote.hotbar.every(slot => slot === null || /^[a-z0-9][a-z0-9-]{0,79}$/.test(slot))) throw new Error('Invalid cloud hotbar.');
        if (!this.inventory.restoreCloudEquipment(account,remote.equipment) || !this.quickbar.restoreCloudSlots(account,remote.hotbar)) throw new Error('Invalid cloud loadout.');
      }
      if (direction === 'download') {
        const equipment = JSON.parse(localStorage.getItem(this.account.storageKey('equipment-slots-v1')) ?? 'null');
        const slots = JSON.parse(localStorage.getItem(this.account.storageKey('quickbar-slots-v1')) ?? 'null');
        if (!equipment || !Array.isArray(slots) || JSON.stringify(slots)!==JSON.stringify(remote.hotbar) ||
            Object.entries(remote.equipment).some(([slot,code]) => (equipment[slot]??null)!==code)) throw new Error('Local loadout storage not confirmed.');
      }
      this.loadoutMessage = direction === 'upload'  ? 'Equipment and hotbar saved.' : 'Equipment and hotbar restored.';
    } catch (error) { if (current()) this.loadoutMessage = error instanceof Error ? error.message : 'Loadout sync unavailable.'; }
    finally { this.loadoutBusy = false; }
  }
  checkpointBusy=false;
  checkpointMessage='';
  async syncCheckpoint(direction:'upload'|'download'):Promise<void> {
    if(this.checkpointBusy||this.destroyed)return;
    const owner=this.account.accountId(), token=this.account.getAccessToken();
    if(!owner||!token){this.checkpointMessage='Sign in to synchronize the checkpoint.';return;}
    const current=()=>!this.destroyed&&this.account.accountId()===owner&&this.account.getAccessToken()===token;
    const local=this.settings.readCheckpoint();
    this.checkpointBusy=true;
    try {
      const raw=await this.cloud.getCloudCheckpoint();
      if(!current())return;
      const remote=checkedCheckpoint(raw);
      if(JSON.stringify(local)!==JSON.stringify(this.settings.readCheckpoint()))throw new Error('Local checkpoint changed. Try again.');
      if(direction==='upload'){
        if(!local)throw new Error('No local checkpoint saved yet.');
        const confirmed=checkedCheckpoint(await this.cloud.saveCloudCheckpoint(owner,remote.revision,local));
        if(!current())return;
        if(confirmed.revision!==remote.revision+1||JSON.stringify(confirmed.position)!==JSON.stringify(local))throw new Error('Cloud checkpoint not confirmed.');
        this.checkpointMessage='Checkpoint saved to cloud.';
      }else{
        if(!remote.position)throw new Error('No cloud checkpoint saved yet.');
        if(!this.settings.restoreCloudCheckpoint(owner,remote.position))throw new Error('Could not restore checkpoint.');
        this.checkpointMessage='Checkpoint restored. Return to the game; position will be checked for collisions.';
      }
    }catch(error){if(current())this.checkpointMessage=error instanceof Error?error.message:'Checkpoint sync unavailable.';}
    finally{this.checkpointBusy=false;}
  }
  cloudBusy = false;
  cloudMessage = '';
  ngOnDestroy(): void { this.destroyed = true; }

  get progressionRecoveryBusy():boolean {return this.inventory.cloudUseBusy();}
  get progressionRecoveryMessage():string {return this.inventory.cloudUseMessage();}
  async recoverProgression():Promise<void> {await this.inventory.recoverCloudProgress();}
  economyCheckBusy = false;
  economyCheckMessage = '';
  async compareCloudEconomy(): Promise<void> {
    if (this.economyCheckBusy || this.destroyed) return;
    const account = this.account.accountId(), token = this.account.getAccessToken();
    if (!account || !token) { this.economyCheckMessage = 'Sign in to compare progress.'; return; }
    const current = () => !this.destroyed && this.account.accountId() === account && this.account.getAccessToken() === token;
    this.economyCheckBusy = true;
    try {
      const remote = await this.backend.getEconomySnapshot();
      if (!current()) return;
      const local = {credits:this.player.credits(),shopXp:this.player.shopXp(),inventory:this.inventory.getItems()};
      const d = compareEconomySnapshot(remote,local);
      const progress=withProgress(remote).progression;
      const upgrades=this.upgrades.bonuses();
      const differentUpgrades=Object.keys(upgrades).filter(k=>upgrades[k as keyof typeof upgrades]!==progress.upgrades[k as keyof typeof upgrades]).length;
      this.economyCheckMessage = `Credits (local / Atlas): ${d.wallet.credits.local} / ${d.wallet.credits.server}. Shop XP: ${d.wallet.shopXp.local} / ${d.wallet.shopXp.server}. Level: ${this.player.level()} / ${progress.level}. XP: ${this.player.xp()} / ${progress.xp}. Different upgrades: ${differentUpgrades}. Different item stacks: ${d.items.length}. No data changed.`;
    } catch { if (current()) this.economyCheckMessage = 'Could not compare progress. No data changed.'; }
    finally { this.economyCheckBusy = false; }
  }

  async restoreCloudEconomy(): Promise<void> {
    if (this.economyCheckBusy || this.destroyed) return;
    const owner=this.account.accountId(),token=this.account.getAccessToken();
    if(!owner||!token||!navigator.locks){this.economyCheckMessage='Sign in to restore cloud progress.';return;}
    if(!window.confirm('Restore the wallet, XP, upgrades, inventory and loadout from the server? Local progress will be backed up first. Local rewards not saved to the server will not be uploaded.'))return;
    const current=()=>!this.destroyed&&this.account.accountId()===owner&&this.account.getAccessToken()===token;
    this.economyCheckBusy=true;
    try {
      await navigator.locks.request(`kerr-economy:${owner}`,{ifAvailable:true},async lock=>{
        if(!lock||!current())throw new Error('Another operation is in progress.');
        if(this.cloud.getPendingEconomy()||['kerr-observatory-pending-v1','kerr-daily-pending-v1'].some(key=>localStorage.getItem(this.account.storageKey(key))!==null))throw new Error('Recover pending operations before restoring.');
        const catalogue=await this.backend.getInventoryCatalog();
        const snapshot=await this.backend.getEconomySnapshot();
        if(!current())throw new Error('Session changed.');
        const restored=buildCloudRestore(snapshot,catalogue,this.player.profile);
        writeCloudRestore(localStorage,owner,crypto.randomUUID(),restored);
        this.economyCheckMessage='Cloud progress restored. Local backup retained.';
        // Reload the original screen so all account-scoped services read the same data.
        window.location.reload();
      });
    }catch(error){if(current())this.economyCheckMessage=error instanceof Error?error.message:'Cloud restore unavailable.';}
    finally{this.economyCheckBusy=false;}
  }

  async syncPreferences(direction: 'upload' | 'download'): Promise<void> {
    if (this.cloudBusy || this.settings.cloudAutoBusy() || this.destroyed) return;
    this.settings.disableCloudAutoSave();
    const account = this.account.accountId(), token = this.account.getAccessToken();
    if (!account || !token) { this.cloudMessage = 'Sign in to synchronize settings.'; return; }
    const current = () => !this.destroyed && this.account.accountId() === account && this.account.getAccessToken() === token;
    const local = this.settings.snapshotPreferences();
    const unchanged = () => JSON.stringify(local) === JSON.stringify(this.settings.snapshotPreferences());
    this.cloudBusy = true;
    try {
      const response = await this.cloud.getCloudPreferences();
      if (!current()) return;
      const remote = this.settings.parseCloudPreferences(response);
      if (!unchanged()) throw new Error('Settings changed during synchronization. Try again.');
      if (direction === 'download') {
        this.cloudMessage = this.settings.applyCloudPreferences(response) ? 'Cloud settings restored.' : 'No cloud settings saved yet.';
      } else {
        const result = await this.cloud.saveCloudPreferences(account,remote.revision,local,true);
        if (!current()) return;
        const saved = this.settings.parseCloudPreferences(result);
        if (saved.revision !== remote.revision + 1 || JSON.stringify(saved.preferences) !== JSON.stringify(local)) throw new Error('Cloud settings not confirmed.');
        this.cloudMessage = 'Settings saved to your account.';
      }
    } catch {
      if (current()) this.cloudMessage = 'Cloud sync not confirmed. No economy data changed.';
    } finally { this.cloudBusy = false; }
  }

  activeSection: SettingsSection = 'gameplay';

  constructor(
    public settings: GameSettingsService,
    private router: Router,
  ) { }

  selectSection(section: SettingsSection): void {
    this.activeSection = section;
    if (typeof document !== 'undefined') document.querySelector('.settings-content')?.scrollTo(0, 0);
  }

  saveMessage = '';

  saveNow(): void { this.saveMessage = this.settings.saveCheckpoint() ? 'Position saved.' : 'No world position available yet.'; }

  goBack(): void {
    this.router.navigate(['/game']);
  }

  getDifficultyStarClass(index: number): string {
    const litCount = Math.ceil(
      this.settings.difficulty / 2
    );

    return index < litCount ? 'lit' : '';
  }
}
export function checkedCheckpoint(raw:unknown):{revision:number;position:{x:number;y:number}|null} {
  if(!raw||typeof raw!=='object')throw new Error('Invalid checkpoint response.');
  const r=raw as {revision:number;position:{x:number;y:number}|null};
  if(!Number.isSafeInteger(r.revision)||r.revision<0||r.revision>2147483647||
    (r.position!==null&&(!r.position||!Number.isFinite(r.position.x)||!Number.isFinite(r.position.y)||r.position.x<0||r.position.y<0||r.position.x>2500||r.position.y>2500)))throw new Error('Invalid checkpoint response.');
  return {revision:r.revision,position:r.position===null?null:{x:r.position.x,y:r.position.y}};
}
