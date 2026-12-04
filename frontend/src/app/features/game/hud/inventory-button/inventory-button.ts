import { GameplayTextPipe } from '../../../../services/language/gameplay-text';
import { GameSettingsService } from '../../settings/settings.service';
import { Component, Output, EventEmitter, inject } from '@angular/core';

@Component({
  selector: 'app-inventory-button',
  imports: [GameplayTextPipe, ],
  templateUrl: './inventory-button.html',
  styleUrl: './inventory-button.css',
})
export class InventoryButton {
  readonly settings = inject(GameSettingsService);
  @Output() inventoryClicked = new EventEmitter<void>();

  openInventory(): void {
    console.log('🎒 INVENTORY BUTTON CLICKED');
    this.inventoryClicked.emit();
  }
}