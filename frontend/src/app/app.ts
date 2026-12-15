import { Component, signal, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { isTemporaryOfflineMode } from './services/backend/temporary-offline-mode';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('KERRSYZYGY');

  constructor() {
    if (isTemporaryOfflineMode()) inject(Title).setTitle('KERRSYZYGY — TESTE LOCAL OFFLINE');
  }
}