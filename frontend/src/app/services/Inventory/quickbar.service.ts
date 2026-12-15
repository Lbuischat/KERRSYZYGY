
import { isPlatformBrowser } from '@angular/common';
import {
  Injectable,
  PLATFORM_ID,
  effect,
  inject,
  signal
} from '@angular/core';

import { AccountSessionService } from '../backend/account-session.service';
import { InventoryService } from './inventory.service';
import { canQuickbar } from '../../features/game/hud/inventory/inventory-item.model';

export type QuickbarSlot = 0 | 1 | 2;

@Injectable({
  providedIn: 'root'
})
export class QuickbarService {

  private readonly platformId = inject(PLATFORM_ID);
  private readonly accountSession = inject(AccountSessionService);
  private readonly inventory = inject(InventoryService);
  private loadedOwner: string | null | undefined = undefined;

  // Os três slots começam vazios.
  // Só recebem itens quando o jogador os escolhe.
  readonly slots = signal<(string | null)[]>([
    null,
    null,
    null
  ]);

  readonly tutorialVisible = signal(true);

  constructor() {
    // Recupera os slots salvos da conta ativa.
    effect(() => {
      this.accountSession.accountId();
      this.load();
    });
  }

  getAssignedItem(index: QuickbarSlot) {
    this.ensureAccount();
    const itemId = this.slots()[index];

    const item=itemId ? this.inventory.getItem(itemId) : undefined;
    return canQuickbar(item) ? item : undefined;
  }

  // Equipar um item em um dos três slots.
  assign(index: QuickbarSlot, itemId: string): boolean {
    this.ensureAccount();
    const item = this.inventory.getItem(itemId);

    if (!canQuickbar(item)) {
      return false;
    }

    const next = [...this.slots()];

    // O mesmo item não ocupa dois atalhos.
    for (let i = 0; i < next.length; i++) {
      if (
        i !== index &&
        next[i] === itemId
      ) {
        next[i] = null;
      }
    }

    next[index] = itemId;

    this.slots.set(next);
    this.save();

    return true;
  }

  restoreCloudSlots(accountId: string, slots: readonly (string|null)[]): boolean {
    if (this.accountSession.accountId() !== accountId || slots.length !== 3 ||
        !slots.every(slot => slot === null || /^[a-z0-9][a-z0-9-]{0,79}$/.test(slot)) ||
        new Set(slots.filter(slot=>slot!==null)).size !== slots.filter(slot=>slot!==null).length) return false;
    this.ensureAccount();
    this.slots.set([...slots]);
    this.save();
    return true;
  }

  // Retira um item do slot, sem descartá-lo.
  clear(index: QuickbarSlot): void {
    this.ensureAccount();
    const next = [...this.slots()];

    next[index] = null;

    this.slots.set(next);
    this.save();
  }

  // Utiliza o item do slot.
  use(index: QuickbarSlot): boolean {
    this.ensureAccount();
    const itemId = this.slots()[index];

    if (!itemId) {
      return false;
    }

    return this.inventory.useItem(itemId);
  }

  async useAsync(index: QuickbarSlot): Promise<boolean> {
    this.ensureAccount();
    const itemId=this.slots()[index];
    return itemId ? this.inventory.useItemAsync(itemId) : false;
  }
  cloudUseStatus(): string {return this.inventory.cloudUseMessage();}

  dismissTutorial(): void {
    this.ensureAccount();
    this.tutorialVisible.set(false);

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    localStorage.setItem(
      this.accountSession.storageKey('quickbar-help-seen'),
      '1'
    );
  }

  showTutorial(): void {
    this.tutorialVisible.set(true);
  }

  private ensureAccount(): void {
    if (this.loadedOwner !== this.accountSession.accountId()) this.load();
  }

  // Recupera dados salvos ou mantém os slots vazios.
  private load(): void {
    this.loadedOwner = this.accountSession.accountId();
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      const raw = localStorage.getItem(
        this.accountSession.storageKey('quickbar-slots-v1')
      );

      const data: unknown = raw
        ? JSON.parse(raw)
        : null;

      const clean = Array.isArray(data)
        ? [0, 1, 2].map(index =>
            typeof data[index] === 'string'
              ? data[index]
              : null
          )
        : [null, null, null];

      this.slots.set(clean);

      this.tutorialVisible.set(
        localStorage.getItem(
          this.accountSession.storageKey('quickbar-help-seen')
        ) !== '1'
      );

    } catch {
      this.slots.set([null, null, null]);
      this.tutorialVisible.set(true);
    }
  }

  // Salva por conta, sem misturar jogadores.
  private save(): void {
    if (this.loadedOwner !== this.accountSession.accountId() || !isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      localStorage.setItem(
        this.accountSession.storageKey('quickbar-slots-v1'),
        JSON.stringify(this.slots())
      );

    } catch (error) {
      console.warn(
        'Não foi possível salvar a hotbar:',
        error
      );
    }
  }
}
