import { GameplayTextPipe } from '../../../services/language/gameplay-text';
import { Component } from '@angular/core';
import { Router } from '@angular/router';

import { GameSettingsService } from './settings.service';

type SettingsSection = 'gameplay' | 'sound' | 'accessibility' | 'graphics';

@Component({
  imports: [GameplayTextPipe, ],
  selector: 'app-settings',
  styleUrl: './settings.css',
  templateUrl: './settings.html',
})
export class Settings {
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