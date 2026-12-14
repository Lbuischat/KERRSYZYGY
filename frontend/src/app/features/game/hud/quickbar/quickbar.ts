import { AccountSessionService } from '../../../../services/backend/account-session.service';
import { GameplayTextPipe } from '../../../../services/language/gameplay-text';
import { GameStateService } from '../../../../services/game-state/game-state.service';
import { FocusSessionService } from '../../../../services/tasks/focus-session';

import {
  Component,
  HostListener,
  OnDestroy,
  inject,
  signal
} from '@angular/core';

import {
  InventoryService
} from '../../../../services/inventory/inventory.service';

import {
  QuickbarService,
  type QuickbarSlot
} from '../../../../services/inventory/quickbar.service';

import { type InventoryItem, canQuickbar, gearFor } from '../inventory/inventory-item.model';

@Component({
  selector: 'app-quickbar',
  standalone: true,
  imports: [GameplayTextPipe],
  templateUrl: './quickbar.html',
  styleUrl: './quickbar.css'
})
export class Quickbar implements OnDestroy {

  readonly quickbar = inject(QuickbarService);

  private readonly inventory = inject(InventoryService);
  private readonly accountSession = inject(AccountSessionService);

  private availableItemsCache?: {
    account: string | null;
    revision: number;
    items: InventoryItem[];
  };
  private readonly assignedItemsCache: Partial<Record<QuickbarSlot, {
    account: string | null;
    revision: number;
    itemId: string | null;
    item: InventoryItem | undefined;
  }>> = {};

  private readonly worldState = inject(GameStateService);
  private readonly focusSession = inject(FocusSessionService);
  readonly selectedSlot = signal<QuickbarSlot | null>(null);
  private lastEmptyPress: { slot: QuickbarSlot; time: number } | null = null;
  readonly selecting = signal<QuickbarSlot | null>(null);

  readonly feedback = signal('');

  private messageTimeout?: ReturnType<typeof setTimeout>;

  // Itens disponíveis para equipar.
  get availableItems(): InventoryItem[] {
    const account = this.accountSession.accountId();
    const revision = this.inventory.revision();
    const cached = this.availableItemsCache;
    if (cached && cached.account === account && cached.revision === revision) {
      return cached.items;
    }

    const items = this.inventory.getItems().filter(
      item => canQuickbar(item)
    );
    // A leitura pode carregar o inventário de outra conta e incrementar a revisão.
    this.availableItemsCache = { account, revision: this.inventory.revision(), items };
    return items;
  }

  // Item atualmente associado a um slot.
  getItem(index: QuickbarSlot): InventoryItem | undefined {
    const account = this.accountSession.accountId();
    const revision = this.inventory.revision();
    const itemId = this.quickbar.slots()[index];
    const cached = this.assignedItemsCache[index];
    if (cached && cached.account === account && cached.revision === revision && cached.itemId === itemId) {
      return cached.item;
    }

    const item = this.quickbar.getAssignedItem(index);
    this.assignedItemsCache[index] = { account, revision: this.inventory.revision(), itemId, item };
    return item;
  }

  // Clicar no slot abre ou fecha o seletor.
  chooseSlot(index: QuickbarSlot): void {
    if (this.worldState.gameplayPaused || this.focusSession.active) return;
    this.selectedSlot.set(index);
    this.lastEmptyPress = null;
    this.selecting.set(
      this.selecting() === index ? null : index
    );
  }

  // Equipar item selecionado.
  equip(itemId: string): void {
    if (this.worldState.gameplayPaused || this.focusSession.active) return;
    const slot = this.selecting();

    if (slot === null) {
      return;
    }

    if (this.quickbar.assign(slot, itemId)) {
      this.selecting.set(null);
      this.quickbar.dismissTutorial();

      this.message(
        'Item equipped'
      );
    }
  }

  // Retira o item apenas da hotbar.
  unequip(index: QuickbarSlot): void {
    if (this.worldState.gameplayPaused || this.focusSession.active) return;
    this.quickbar.clear(index);
    this.selecting.set(null);
  }

  // Utiliza o consumível, quando permitido.
  async use(index: QuickbarSlot): Promise<void> {
    const item = this.getItem(index);

    if (!item) {
      this.message(
        'Press again to choose an item'
      );
      return;
    }

    if (await this.quickbar.useAsync(index)) {
      this.message(gearFor(item.id) ? 'Item equipped' : 'Item used');
    } else {
      this.message(
        this.quickbar.cloudUseStatus() || 'Item cannot be used right now'
      );
    }
  }

  // ==========================================
  // TECLAS 1, 2 E 3 DA FILEIRA SUPERIOR
  // ==========================================

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {

    if (this.worldState.gameplayPaused || this.focusSession.active) return;
    if (
      event.repeat ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    ) {
      return;
    }

    if (!(event.target instanceof HTMLElement)) {
      return;
    }

    // Não usar itens quando estiver digitando.
    if (
      event.target.closest(
        'input,textarea,select,[contenteditable="true"]'
      )
    ) {
      return;
    }

    // Não consumir itens com o inventário aberto.
    if (document.querySelector('app-inventory, app-settings, .aster-fountain-overlay')) {
      return;
    }

    if (event.key === 'Escape' && this.selecting() !== null) {
      this.selecting.set(null); this.lastEmptyPress = null; return;
    }
    const keys: Record<string, QuickbarSlot> = {
      Digit1: 0,
      Digit2: 1,
      Digit3: 2,
      Numpad1: 0,
      Numpad2: 1,
      Numpad3: 2
    };

    // Aceita a fileira superior e o teclado numérico.
    const slot = keys[event.code];

    if (slot === undefined) {
      return;
    }

    event.preventDefault();

    if (this.selecting() !== null) {
      return;
    }

    this.selectedSlot.set(slot);
    if (!this.getItem(slot)) {
      const now = performance.now();
      if (this.lastEmptyPress?.slot === slot && now - this.lastEmptyPress.time <= 900) {
        this.selecting.set(slot);
        this.lastEmptyPress = null;
      } else {
        this.lastEmptyPress = { slot, time: now };
        this.message('Press again to choose an item');
      }
      return;
    }
    this.lastEmptyPress = null;
    this.use(slot);
  }

  private message(message: string): void {
    this.feedback.set(message);

    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }

    this.messageTimeout = setTimeout(
      () => this.feedback.set(''),
      2000
    );
  }

  ngOnDestroy(): void {
    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }
  }
}
