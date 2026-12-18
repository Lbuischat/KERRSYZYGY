import { GameplayTextPipe, gameplayText } from '../../../services/language/gameplay-text';
import { ACCOUNT_PROFILE_TEXT } from '../../../services/language/account-profile-text';
import { LanguageService } from '../../../services/language/language.service';
import type { Language } from '../../../services/language/language.types';
import { FocusSessionService } from '../../../services/tasks/focus-session';
import { Component, inject, OnDestroy, signal } from '@angular/core';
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

import { checkedCheckpoint } from './checkpoint-autosave';
import { GameSettingsService } from './settings.service';

type SettingsSection = 'gameplay' | 'sound' | 'accessibility' | 'graphics' | 'account';

// Local text for the new action; the generated language catalogue remains unchanged.
type LogoutText = { label: string; description: string; confirm: string; pending: string; guest: string; error: string };
const LOGOUT_TEXT: Record<Language, LogoutText> = {
  "en": { label: "Sign out", description: "Return to the login screen. Local saves are kept; cloud sync is not forced.", confirm: "Sign out now? Local saves are kept. Progress not yet synchronized may be unavailable on other devices.", pending: "There are pending operations. They will be kept for recovery when you sign in again.", guest: "Guest progress stays in this browser; choose guest again to resume. Clearing browser data removes the local save.", error: "Could not finish signing out. Try again." },
  "pt": { label: "Sair da conta", description: "Volte à tela de login. Os dados locais são mantidos; a sincronização com a nuvem não é forçada.", confirm: "Sair da conta agora? Os dados locais serão mantidos. O progresso ainda não sincronizado pode não estar disponível em outros dispositivos.", pending: "Há operações pendentes. Elas serão mantidas para recuperação no próximo login.", guest: "O progresso de visitante fica neste navegador. Entre como visitante novamente para continuar. Limpar os dados do navegador apaga o save local.", error: "Não foi possível concluir a saída. Tente novamente." },
  "es": { label: "Cerrar sesión", description: "Vuelve a la pantalla de inicio de sesión. Se conservan los datos locales; no se fuerza la sincronización.", confirm: "¿Cerrar sesión ahora? Se conservarán los datos locales. El progreso sin sincronizar podría no estar disponible en otros dispositivos.", pending: "Hay operaciones pendientes. Se conservarán para recuperarlas al iniciar sesión de nuevo.", guest: "El progreso de invitado queda en este navegador. Vuelve a entrar como invitado para continuar. Borrar los datos elimina la partida local.", error: "No se pudo cerrar la sesión. Inténtalo de nuevo." },
  "fr": { label: "Se déconnecter", description: "Retour à la connexion. Les sauvegardes locales sont conservées sans forcer la synchronisation.", confirm: "Se déconnecter maintenant ? Les données locales seront conservées. La progression non synchronisée peut être indisponible sur les autres appareils.", pending: "Des opérations sont en attente. Elles seront conservées pour la prochaine connexion.", guest: "La progression invité reste dans ce navigateur. Rejouez en invité pour continuer. Effacer les données supprime la sauvegarde locale.", error: "Impossible de terminer la déconnexion. Réessayez." },
  "de": { label: "Abmelden", description: "Zur Anmeldung zurückkehren. Lokale Spielstände bleiben erhalten; die Synchronisierung wird nicht erzwungen.", confirm: "Jetzt abmelden? Lokale Spielstände bleiben erhalten. Nicht synchronisierter Fortschritt ist auf anderen Geräten möglicherweise nicht verfügbar.", pending: "Es gibt ausstehende Vorgänge. Sie bleiben zur Wiederherstellung bei der nächsten Anmeldung erhalten.", guest: "Der Gastfortschritt bleibt in diesem Browser. Spiele erneut als Gast, um fortzufahren. Das Löschen der Browserdaten entfernt den Spielstand.", error: "Abmeldung fehlgeschlagen. Bitte erneut versuchen." },
  "ja": { label: "ログアウト", description: "ログイン画面に戻ります。ローカルのセーブは保持され、クラウド同期は強制されません。", confirm: "ログアウトしますか？ローカルのセーブは保持されます。未同期の進行状況は他の端末では利用できない場合があります。", pending: "保留中の操作があります。次回ログイン時に復元できるよう保持します。", guest: "ゲストの進行状況はこのブラウザに保存されます。再度ゲストで続けられます。ブラウザのデータを削除するとセーブも消えます。", error: "ログアウトを完了できませんでした。もう一度お試しください。" },
  "ko": { label: "로그아웃", description: "로그인 화면으로 돌아갑니다. 로컬 저장은 유지되며 클라우드 동기화는 강제하지 않습니다.", confirm: "로그아웃하시겠습니까? 로컬 저장은 유지됩니다. 동기화되지 않은 진행 상황은 다른 기기에서 이용하지 못할 수 있습니다.", pending: "대기 중인 작업이 있습니다. 다시 로그인할 때 복구할 수 있도록 유지합니다.", guest: "게스트 진행 상황은 이 브라우저에 남습니다. 다시 게스트로 접속하면 계속할 수 있습니다. 브라우저 데이터를 삭제하면 저장도 삭제됩니다.", error: "로그아웃을 완료하지 못했습니다. 다시 시도해 주세요." },
  "zh-Hans": { label: "退出登录", description: "返回登录页面。保留本地存档，不强制进行云同步。", confirm: "现在退出登录吗？本地存档将保留。未同步的进度可能无法在其他设备上使用。", pending: "存在待处理操作。它们将被保留，以便下次登录时恢复。", guest: "访客进度保存在此浏览器中。再次以访客身份进入即可继续。清除浏览器数据会删除本地存档。", error: "无法完成退出登录。请重试。" },
  "it": { label: "Esci dall’account", description: "Torna alla schermata di accesso. I salvataggi locali vengono conservati senza forzare la sincronizzazione.", confirm: "Uscire ora? I salvataggi locali verranno conservati. I progressi non sincronizzati potrebbero non essere disponibili su altri dispositivi.", pending: "Ci sono operazioni in sospeso. Verranno conservate per il recupero al prossimo accesso.", guest: "I progressi ospite restano in questo browser. Entra di nuovo come ospite per continuare. Eliminare i dati del browser cancella il salvataggio.", error: "Impossibile completare la disconnessione. Riprova." },
  "ru": { label: "Выйти из аккаунта", description: "Вернуться на экран входа. Локальные сохранения останутся; принудительной синхронизации не будет.", confirm: "Выйти сейчас? Локальные сохранения останутся. Несинхронизированный прогресс может быть недоступен на других устройствах.", pending: "Есть незавершённые операции. Они будут сохранены для восстановления при следующем входе.", guest: "Гостевой прогресс сохраняется в этом браузере. Войдите снова как гость, чтобы продолжить. Очистка данных браузера удалит сохранение.", error: "Не удалось завершить выход. Повторите попытку." },
};


type AccountText = { tab: string; identity: string; guest: string; registered: string; expired: string; unknown: string; cloud: string; check: string; unchecked: string; checking: string; available: string; unavailable: string; localOnly: string; lastCheck: string; busy: string };
const ACCOUNT_TEXT: Record<Language, AccountText> = {
  "en": {"tab": "Account", "identity": "Current account", "guest": "Guest", "registered": "Signed in", "expired": "Session expired or unavailable", "unknown": "No account", "cloud": "Cloud access", "check": "Check", "unchecked": "Not checked yet.", "checking": "Checking the server…", "available": "Cloud read confirmed. This does not confirm that all progress is synchronized.", "unavailable": "Cloud access could not be confirmed. No data changed.", "localOnly": "Local session — cloud controls unavailable.", "lastCheck": "Last check", "busy": "Finish the active operation before signing out."},
  "pt": {"tab": "Conta", "identity": "Conta atual", "guest": "Visitante", "registered": "Sessão autenticada", "expired": "Sessão expirada ou indisponível", "unknown": "Nenhuma conta", "cloud": "Acesso à nuvem", "check": "Verificar", "unchecked": "Ainda não verificado.", "checking": "Verificando o servidor…", "available": "Leitura da nuvem confirmada. Isso não garante que todo o progresso esteja sincronizado.", "unavailable": "Não foi possível confirmar o acesso à nuvem. Nenhum dado alterado.", "localOnly": "Sessão local — controles da nuvem indisponíveis.", "lastCheck": "Última verificação", "busy": "Finalize a operação em andamento antes de sair."},
  "es": {"tab": "Cuenta", "identity": "Cuenta actual", "guest": "Invitado", "registered": "Sesión iniciada", "expired": "Sesión caducada o no disponible", "unknown": "Sin cuenta", "cloud": "Acceso a la nube", "check": "Comprobar", "unchecked": "Aún no comprobado.", "checking": "Comprobando el servidor…", "available": "Lectura de la nube confirmada. No garantiza que todo el progreso esté sincronizado.", "unavailable": "No se pudo confirmar el acceso a la nube. No se modificaron datos.", "localOnly": "Sesión local: controles de la nube no disponibles.", "lastCheck": "Última comprobación", "busy": "Finaliza la operación en curso antes de salir."},
  "fr": {"tab": "Compte", "identity": "Compte actuel", "guest": "Invité", "registered": "Session ouverte", "expired": "Session expirée ou indisponible", "unknown": "Aucun compte", "cloud": "Accès au cloud", "check": "Vérifier", "unchecked": "Pas encore vérifié.", "checking": "Vérification du serveur…", "available": "Lecture du cloud confirmée. Cela ne garantit pas la synchronisation de toute la progression.", "unavailable": "Accès au cloud non confirmé. Aucune donnée modifiée.", "localOnly": "Session locale : contrôles du cloud indisponibles.", "lastCheck": "Dernière vérification", "busy": "Terminez l’opération en cours avant de vous déconnecter."},
  "de": {"tab": "Konto", "identity": "Aktuelles Konto", "guest": "Gast", "registered": "Angemeldet", "expired": "Sitzung abgelaufen oder nicht verfügbar", "unknown": "Kein Konto", "cloud": "Cloud-Zugriff", "check": "Prüfen", "unchecked": "Noch nicht geprüft.", "checking": "Server wird geprüft…", "available": "Cloud-Lesezugriff bestätigt. Dies garantiert keine vollständige Synchronisierung.", "unavailable": "Cloud-Zugriff nicht bestätigt. Keine Daten geändert.", "localOnly": "Lokale Sitzung – Cloud-Funktionen nicht verfügbar.", "lastCheck": "Letzte Prüfung", "busy": "Beende den laufenden Vorgang vor dem Abmelden."},
  "ja": {"tab": "アカウント", "identity": "現在のアカウント", "guest": "ゲスト", "registered": "ログイン済み", "expired": "セッションの期限切れ、または利用不可", "unknown": "アカウントなし", "cloud": "クラウドへのアクセス", "check": "確認", "unchecked": "未確認です。", "checking": "サーバーを確認中…", "available": "クラウドからの読み取りを確認しました。すべての進行状況の同期を保証するものではありません。", "unavailable": "クラウドへのアクセスを確認できませんでした。データは変更されていません。", "localOnly": "ローカルセッション — クラウド操作は利用できません。", "lastCheck": "最終確認", "busy": "ログアウトする前に進行中の操作を完了してください。"},
  "ko": {"tab": "계정", "identity": "현재 계정", "guest": "게스트", "registered": "로그인됨", "expired": "세션 만료 또는 사용 불가", "unknown": "계정 없음", "cloud": "클라우드 접근", "check": "확인", "unchecked": "아직 확인하지 않았습니다.", "checking": "서버 확인 중…", "available": "클라우드 읽기를 확인했습니다. 모든 진행 상황의 동기화를 보장하지는 않습니다.", "unavailable": "클라우드 접근을 확인하지 못했습니다. 변경된 데이터가 없습니다.", "localOnly": "로컬 세션 — 클라우드 기능을 사용할 수 없습니다.", "lastCheck": "마지막 확인", "busy": "로그아웃하기 전에 진행 중인 작업을 완료하세요."},
  "zh-Hans": {"tab": "账户", "identity": "当前账户", "guest": "访客", "registered": "已登录", "expired": "会话已过期或不可用", "unknown": "无账户", "cloud": "云端访问", "check": "检查", "unchecked": "尚未检查。", "checking": "正在检查服务器…", "available": "已确认可读取云端数据，但不代表所有进度均已同步。", "unavailable": "无法确认云端访问。未更改任何数据。", "localOnly": "本地会话 — 云端功能不可用。", "lastCheck": "上次检查", "busy": "退出登录前请完成正在进行的操作。"},
  "it": {"tab": "Account", "identity": "Account corrente", "guest": "Ospite", "registered": "Sessione attiva", "expired": "Sessione scaduta o non disponibile", "unknown": "Nessun account", "cloud": "Accesso al cloud", "check": "Verifica", "unchecked": "Non ancora verificato.", "checking": "Verifica del server…", "available": "Lettura dal cloud confermata. Non garantisce la sincronizzazione di tutti i progressi.", "unavailable": "Impossibile confermare l’accesso al cloud. Nessun dato modificato.", "localOnly": "Sessione locale: controlli cloud non disponibili.", "lastCheck": "Ultima verifica", "busy": "Completa l’operazione in corso prima di uscire."},
  "ru": {"tab": "Аккаунт", "identity": "Текущий аккаунт", "guest": "Гость", "registered": "Вход выполнен", "expired": "Сессия истекла или недоступна", "unknown": "Нет аккаунта", "cloud": "Доступ к облаку", "check": "Проверить", "unchecked": "Ещё не проверено.", "checking": "Проверка сервера…", "available": "Чтение из облака подтверждено. Это не гарантирует синхронизацию всего прогресса.", "unavailable": "Не удалось подтвердить доступ к облаку. Данные не изменены.", "localOnly": "Локальная сессия — облачные функции недоступны.", "lastCheck": "Последняя проверка", "busy": "Завершите текущую операцию перед выходом."},
};

@Component({
  imports: [GameplayTextPipe, ],
  selector: 'app-settings',
  styleUrl: './settings.css',
  templateUrl: './settings.html',
})
export class Settings implements OnDestroy {
  private readonly account = inject(AccountSessionService);
  private readonly language = inject(LanguageService);
  private readonly focus = inject(FocusSessionService);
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
    if(this.checkpointBusy||this.settings.checkpointAutoBusy()||this.destroyed)return;
    this.settings.disableCheckpointAutoSave();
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
  ngOnDestroy(): void { this.destroyed = true; this.accountCheckAbort?.abort(); this.profileAbort?.abort(); }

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
      this.economyCheckMessage = `Credits (local / Atlas): ${d.wallet.credits.local} / ${d.wallet.credits.server}. Shop XP: ${d.wallet.shopXp.local} / ${d.wallet.shopXp.server}. Level: ${this.player.level()} / ${progress.level}. XP: ${this.player.xp()} / ${progress.xp}. Different upgrades: ${differentUpgrades}. Different item stacks: ${d.items.length}.${d.items.length ? ' Items (local / Atlas): ' + d.items.map(item => `${item.itemCode}: ${item.local} / ${item.server}`).join('; ') + '.' : ''} No data changed.`;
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
        if(this.cloud.getPendingEconomy()||['kerr-observatory-pending-v1','kerr-daily-pending-v1','lyra-cloud-pending-v1','kerr-farm-pending-v1','kerr-forge-pending-v1'].some(key=>localStorage.getItem(this.account.storageKey(key))!==null))throw new Error('Recover pending operations before restoring.');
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

  get guestPreferencesAvailable():boolean{return !!this.settings.readGuestPreferences();}
  async importGuestPreferences():Promise<void>{
    if(this.cloudBusy||this.settings.cloudAutoBusy()||this.destroyed)return;
    const owner=this.account.accountId(),token=this.account.getAccessToken(),guest=this.settings.readGuestPreferences();
    if(!owner||!token||!guest)return;
    if(!window.confirm(gameplayText('Copy guest preferences to this account? This replaces account settings only. XP, credits, items and guest progress are not imported.',this.language.language())))return;
    this.settings.disableCloudAutoSave();this.cloudBusy=true;
    const current=()=>!this.destroyed&&this.account.accountId()===owner&&this.account.getAccessToken()===token;
    const before=this.settings.snapshotPreferences();
    try{const remote=this.settings.parseCloudPreferences(await this.cloud.getCloudPreferences());if(!current())return;
      if(JSON.stringify(before)!==JSON.stringify(this.settings.snapshotPreferences()))throw new Error('Settings changed.');
      // Preserve a local copy of the previous settings and confirmed cloud snapshot before the write.
      localStorage.setItem(this.account.storageKey(`guest-preferences-import-backup-${crypto.randomUUID()}`),JSON.stringify({local:before,cloud:remote}));
      const result=this.settings.parseCloudPreferences(await this.cloud.saveCloudPreferences(owner,remote.revision,guest,true));if(!current())return;
      if(result.revision!==remote.revision+1||JSON.stringify(result.preferences)!==JSON.stringify(guest))throw new Error('Import not confirmed.');
      if(JSON.stringify(before)!==JSON.stringify(this.settings.snapshotPreferences()))throw new Error('Cloud saved; local settings changed. Restore manually.');
      if(!this.settings.applyCloudPreferences(result))throw new Error('Local preferences not confirmed.');
      this.cloudMessage='Guest settings copied. Guest progress was preserved.';
    }catch{if(current())this.cloudMessage='Guest settings import not confirmed. Check the cloud before retrying.';}
    finally{this.cloudBusy=false;}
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

  // The session name is local; email and cloud status require a verified server response.
  private accountCheckAbort?: AbortController;
  private readonly accountCheck = signal<{
    owner: string; token: string; status: 'checking' | 'available' | 'unavailable';
    email?: string; checkedAt?: number;
  } | null>(null);

  get accountText(): AccountText { return ACCOUNT_TEXT[this.language.language()]; }
  get cloudControlsAvailable(): boolean { return !!this.account.getAccessToken(); }
  get currentAccountName(): string {
    if (this.account.isGuest()) return this.accountText.guest;
    return this.account.accountName() || this.accountText.unknown;
  }
  get accountSessionLabel(): string {
    if (this.account.isGuest()) return this.accountText.guest;
    if (!this.account.accountId()) return this.accountText.unknown;
    return this.cloudControlsAvailable ? this.accountText.registered : this.accountText.expired;
  }
  private get verifiedAccountCheck() {
    const check = this.accountCheck();
    return check && check.owner === this.account.accountId() && check.token === this.account.getAccessToken() ? check : null;
  }
  get accountEmail(): string { return this.verifiedAccountCheck?.email ?? ''; }
  get accountCheckBusy(): boolean { return this.verifiedAccountCheck?.status === 'checking'; }
  get accountCloudMessage(): string {
    if (!this.cloudControlsAvailable) return this.accountText.localOnly;
    return this.accountText[this.verifiedAccountCheck?.status ?? 'unchecked'];
  }
  get accountLastCheck(): string {
    const date = this.verifiedAccountCheck?.checkedAt;
    if (date === undefined) return '';
    return new Date(date).toLocaleString(this.language.language() === 'pt' ? 'pt-BR' : this.language.language());
  }

  async checkAccountCloud(): Promise<void> {
    const owner = this.account.accountId(), token = this.account.getAccessToken();
    if (!owner || !token || this.accountCheckBusy || this.destroyed) return;
    this.accountCheckAbort?.abort();
    const abort = new AbortController();
    this.accountCheckAbort = abort;
    const current = () => !this.destroyed && this.accountCheckAbort === abort &&
      this.account.accountId() === owner && this.account.getAccessToken() === token;
    this.accountCheck.set({ owner, token, status: 'checking' });
    try {
      const timeout = AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]);
      const [user] = await Promise.all([
        this.backend.getCurrentUser(timeout),
        this.backend.getEconomySnapshot(timeout)
      ]);
      if (!current()) return;
      if (!user || typeof user !== 'object' || !('_id' in user) || `mongo-${user._id}` !== owner) {
        throw new Error('Account response did not match the session.');
      }
      const email = 'email' in user && typeof user.email === 'string' ? user.email : undefined;
      this.accountCheck.set({ owner, token, status: 'available', email, checkedAt: Date.now() });
    } catch {
      abort.abort();
      if (current()) this.accountCheck.set({ owner, token, status: 'unavailable', checkedAt: Date.now() });
    } finally {
      if (this.accountCheckAbort === abort) this.accountCheckAbort = undefined;
    }
  }

  // Account edits are scoped to the active session and never touch game progress.
  profileBusy = false;
  private profileAbort?: AbortController;
  private profileStatus: keyof typeof ACCOUNT_PROFILE_TEXT['en'] | null = null;
  get profileText() { return ACCOUNT_PROFILE_TEXT[this.language.language()]; }
  get profileMessage(): string { return this.profileStatus ? this.profileText[this.profileStatus] : ''; }

  async saveAccountName(input: HTMLInputElement): Promise<void> {
    const username = input.value.trim();
    if (!username || username.length > 100 || /[\u0000-\u001f\u007f]/u.test(username)) { this.profileStatus = 'invalidName'; return; }
    await this.editAccount('name', async (owner, token, signal) => {
      const result = await this.cloud.changeAccountUsername(owner, username, signal);
      if (signal.aborted || this.destroyed || this.account.accountId() !== owner || this.account.getAccessToken() !== token) return;
      if (!this.account.applyConfirmedUsername(owner, token, result)) throw new Error('Unconfirmed username.');
      this.profileStatus = 'nameOk';
    });
  }

  async saveAccountPassword(current: HTMLInputElement, next: HTMLInputElement, repeat: HTMLInputElement): Promise<void> {
    if (this.profileBusy || !this.cloudControlsAvailable || this.destroyed) return;
    const currentPassword = current.value, newPassword = next.value, confirmation = repeat.value;
    // Do not keep passwords in component state, storage, logs or request journals.
    current.value = ''; next.value = ''; repeat.value = '';
    if (newPassword !== confirmation) { this.profileStatus = 'mismatch'; return; }
    const bytes = (text: string) => new TextEncoder().encode(text).length;
    if (!currentPassword || bytes(currentPassword) > 72 || newPassword.length < 8 || bytes(newPassword) > 72 || currentPassword === newPassword) {
      this.profileStatus = 'invalidPassword'; return;
    }
    await this.editAccount('password', async (owner, token, signal) => {
      const result = await this.cloud.changeAccountPassword(owner, currentPassword, newPassword, signal);
      if (signal.aborted || this.destroyed || this.account.accountId() !== owner || this.account.getAccessToken() !== token) return;
      if (!result || typeof result !== 'object' || !('changed' in result) || result.changed !== true) throw new Error('Unconfirmed password change.');
      this.profileStatus = 'passwordOk';
    });
  }

  private async editAccount(kind: 'name' | 'password', operation: (owner: string, token: string, signal: AbortSignal) => Promise<void>): Promise<void> {
    const owner = this.account.accountId(), token = this.account.getAccessToken();
    if (this.profileBusy || this.destroyed || !owner || !token) return;
    this.profileBusy = true; this.profileStatus = 'pending';
    const abort = new AbortController(); this.profileAbort = abort;
    try { await operation(owner, token, abort.signal); }
    catch (error) {
      if (!this.destroyed && !abort.signal.aborted && this.account.accountId() === owner && this.account.getAccessToken() === token) {
        this.profileStatus = kind === 'password' && error instanceof Error && 'status' in error && error.status === 403 ? 'provider' : 'failed';
      }
    } finally { if (this.profileAbort === abort) { this.profileAbort = undefined; this.profileBusy = false; } }
  }

  // Keep account-scoped saves and pending operation journals intact.
  logoutFailed = false;
  get logoutText(): LogoutText { return LOGOUT_TEXT[this.language.language()]; }

  get logoutBlocked(): boolean {
    return this.destroyed || !this.account.accountId() || this.focus.active ||
      this.loadoutBusy || this.checkpointBusy || this.cloudBusy || this.economyCheckBusy ||
      this.progressionRecoveryBusy || this.profileBusy || this.settings.cloudAutoBusy() || this.settings.checkpointAutoBusy() || this.accountCheckBusy;
  }

  logout(): void {
    if (typeof window === 'undefined' || this.logoutBlocked) return;
    this.logoutFailed = false;
    const text = this.logoutText;
    let pending = false;
    try {
      pending = ['kerr-economy-pending-v1', 'kerr-observatory-pending-v1', 'kerr-daily-pending-v1', 'lyra-cloud-pending-v1', 'kerr-farm-pending-v1','kerr-forge-pending-v1']
        .some(key => localStorage.getItem(this.account.storageKey(key)) !== null);
    } catch { pending = true; }
    const message = [text.confirm, pending ? text.pending : '', this.account.isGuest() ? text.guest : '']
      .filter(Boolean).join('\n\n');
    if (!window.confirm(message)) return;
    try {
      // Save the last known safe position locally only when autosave is enabled.
      this.settings.disableCloudAutoSave();
      this.settings.disableCheckpointAutoSave();
      if (this.settings.autoSave) this.settings.saveCheckpoint();
      this.account.endSession();
      // Reload all root services so the previous player's in-memory state is discarded.
      window.location.replace(new URL('?login=1', document.baseURI).href);
    } catch { this.logoutFailed = true; }
  }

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
export { checkedCheckpoint } from './checkpoint-autosave';
