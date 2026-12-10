import { GameSettingsService } from '../../settings/settings.service';
import { inject } from '@angular/core';
import { GameplayTextPipe } from '../../../../services/language/gameplay-text';
import {
  Component,
  Output,
  EventEmitter,
  HostListener
} from '@angular/core';

import { InventoryItem, ItemCategory, GearSlot, GEAR_LABELS, GEAR_SLOTS, gearFor, canQuickbar } from './inventory-item.model';

import {
  InventoryService
} from '../../../../services/Inventory/inventory.service';


// ================================================================
// INVENTORY COMPONENT
// ================================================================

@Component({
  selector: 'app-inventory',

  imports: [GameplayTextPipe],

  templateUrl: './inventory.html',

  styleUrl: './inventory.css',
})
export class Inventory {
  readonly settings = inject(GameSettingsService);


  // ==============================================================
  // EVENTS
  // ==============================================================

  @Output()
  closeInventory =
    new EventEmitter<void>();


  // ==============================================================
  // FILTER
  // ==============================================================

  activeFilter:
    | 'all'
    | ItemCategory =
    'all';


  // ==============================================================
  // SELECTED ITEM
  // ==============================================================

  selectedItem:
    InventoryItem |
    null =
    null;


  // ==============================================================
  // CONSTRUCTOR
  // ==============================================================

  constructor(
    private inventoryService:
      InventoryService
  ) { }


  readonly equipmentSlots=GEAR_SLOTS;
  readonly equipmentLabels=GEAR_LABELS;
  equippedName(slot:GearSlot):string {this.inventoryService.revision();return this.inventoryService.equipment(slot)?.name??'—';}
  isGear(item:InventoryItem):boolean{return !!gearFor(item.id);}
  isEquipped(item:InventoryItem):boolean{this.inventoryService.revision();return this.inventoryService.isEquipped(item.id);}
  canUse(item:InventoryItem):boolean{return canQuickbar(item);}

  // ==============================================================
  // GET FILTERED ITEMS
  // ==============================================================

  get filteredItems(): InventoryItem[] {

    const items =
      this.inventoryService
        .getItems();


    if (
      this.activeFilter ===
      'all'
    ) {

      return items;

    }


    return items.filter(
      item =>
        item.category ===
        this.activeFilter
    );

  }


  // ==============================================================
  // INVENTORY SLOTS
  // ==============================================================

  get slots(): (
    InventoryItem |
    null
  )[] {

    const items =
      this.filteredItems;

    const slots:
      (
        InventoryItem |
        null
      )[] = [];


    for (let i = 0; i < Math.max(30, items.length); i++) /* SHOP_INVENTORY_ALL_SLOTS_V1 */ {

      slots.push(
        items[i] ?? null
      );

    }


    return slots;

  }


  // ==============================================================
  // FILTER
  // ==============================================================

  selectFilter(
    filter:
      'all'
      | ItemCategory
  ): void {

    this.activeFilter =
      filter;

    /*
     * Don't leave an item selected if
     * it disappears because of the filter.
     */

    if (
      this.selectedItem &&
      !this.filteredItems.some(
        item =>
          item.id ===
          this.selectedItem?.id
      )
    ) {

      this.selectedItem =
        null;

    }

  }


  // ==============================================================
  // SELECT ITEM
  // ==============================================================

  selectItem(
    item:
      InventoryItem |
      null
  ): void {

    this.selectedItem =
      item;

  }


  // ==============================================================
  // USE ITEM
  // ==============================================================

  cloudUseMessage(): string {return this.inventoryService.cloudUseMessage();}
  cloudUseBusy(): boolean {return this.inventoryService.cloudUseBusy();}
  async useItem(): Promise<void> {

    if (
      !this.selectedItem
    ) {

      return;

    }


    const itemId =
      this.selectedItem.id;


    const success = this.isGear(this.selectedItem) && this.isEquipped(this.selectedItem)
      ? this.inventoryService.unequipItem(itemId)
      : await this.inventoryService.useItemAsync(itemId);


    if (!success) {

      return;

    }


    /*
     * Refresh the selected item.
     *
     * If its quantity reached zero,
     * remove it from the selected panel.
     */

    const updatedItem =
      this.inventoryService.getItem(
        itemId
      );


    if (this.selectedItem?.id === itemId) this.selectedItem =
      updatedItem ?? null;

  }


  // ==============================================================
  // DROP ITEM
  // ==============================================================

  dropItem(): void {

    if (
      !this.selectedItem
    ) {

      return;

    }


    const itemId =
      this.selectedItem.id;


    const success =
      this.inventoryService.removeItem(
        itemId,
        1
      );


    if (!success) {

      return;

    }


    const updatedItem =
      this.inventoryService.getItem(
        itemId
      );


    if (this.selectedItem?.id === itemId) this.selectedItem =
      updatedItem ?? null;

  }

  // ==============================================================
  // CLOSE
  // ==============================================================

  close(): void {

    this.closeInventory.emit();

  }

  @Output()
  itemUsed = new EventEmitter<InventoryItem>();

  // ================================================================
  // KEYBOARD
  // ================================================================

  @HostListener(
    'document:keydown',
    ['$event']
  )
  onKeyDown(
    event: KeyboardEvent
  ): void {

    if (
      event.key === 'Escape'
    ) {

      event.preventDefault();

      this.close();

    }

  }



}