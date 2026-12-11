import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { gameplayText } from '../../../services/language/gameplay-text';
import { LanguageService } from '../../../services/language/language.service';
import { BIOME_COLORS, BIOMES, CHUNK_TILES, ChunkCache, DEFAULT_SEED, GENERATOR_VERSION, MAX_CHUNK_COORD, PREVIEW_RADIUS, validSeed } from './procedural-world';

@Component({
  selector: 'app-procedural-preview',
  standalone: true,
  templateUrl: './procedural-preview.html',
  styleUrl: './procedural-preview.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProceduralPreview implements OnInit {
  readonly initiallyOpen = input(false);
  ngOnInit(): void { if (this.initiallyOpen()) this.open.set(true); }
  private readonly language = inject(LanguageService);
  private readonly portuguese: Readonly<Record<string, string>> = {
    'Close procedural preview': 'Fechar prévia procedural',
    'Procedural world · Preview': 'Mundo procedural · Prévia',
    'Experimental map only. Aster is unchanged; no progress or rewards are affected.': 'Mapa experimental. Aster permanece intacta; nenhum progresso ou recompensa é alterado.',
    'Generate': 'Gerar', 'Enter a seed between 0 and 4294967295.': 'Informe uma seed entre 0 e 4294967295.',
    'West': 'Oeste', 'North': 'Norte', 'South': 'Sul', 'East': 'Leste',
    'Procedural world preview': 'Prévia do mundo procedural', 'Water': 'Água', 'Shore': 'Margem',
    'Grassland': 'Planície', 'Forest': 'Floresta', 'Rocky terrain': 'Terreno rochoso', 'Snow': 'Neve',
  };
  label(text: string): string {
    const language = this.language.language();
    return language === 'pt' ? this.portuguese[text] ?? text : gameplayText(text, language);
  }
  readonly open = signal(false);
  readonly seed = signal(DEFAULT_SEED);
  readonly draft = signal(String(DEFAULT_SEED));
  readonly invalid = signal(false);
  readonly center = signal({ x: 1, y: 1 });
  readonly version = GENERATOR_VERSION;
  readonly colors = BIOME_COLORS;
  readonly biomes = BIOMES;
  readonly names = { water: 'Water', shore: 'Shore', grassland: 'Grassland', forest: 'Forest', rocky: 'Rocky terrain', snow: 'Snow' };
  private readonly cache = new ChunkCache();
  readonly visible = computed(() => this.open() ? this.cache.visible(this.seed(), this.center().x, this.center().y) : []);
  readonly origin = computed(() => ({ x: (this.center().x - PREVIEW_RADIUS) * CHUNK_TILES, y: (this.center().y - PREVIEW_RADIUS) * CHUNK_TILES }));
  readonly extent = CHUNK_TILES * (PREVIEW_RADIUS * 2 + 1);
  readonly viewBox = computed(() => `${this.origin().x} ${this.origin().y} ${this.extent} ${this.extent}`);
  readonly showAster = computed(() => this.visible().some(chunk => chunk.protected));
  toggle(): void { this.open.update(value => !value); if (!this.open()) this.cache.clear(); }
  applySeed(): void {
    const raw = this.draft().trim();
    const value = Number(raw);
    if (!/^\d{1,10}$/.test(raw) || !validSeed(value)) { this.invalid.set(true); return; }
    this.invalid.set(false);
    this.cache.clear();
    this.seed.set(value);
  }
  canPan(dx: number, dy: number): boolean {
    return Math.abs(this.center().x + dx) <= MAX_CHUNK_COORD - PREVIEW_RADIUS && Math.abs(this.center().y + dy) <= MAX_CHUNK_COORD - PREVIEW_RADIUS;
  }
  pan(dx: number, dy: number): void { if (this.canPan(dx, dy)) this.center.update(p => ({ x: p.x + dx, y: p.y + dy })); }
  reset(): void { this.center.set({ x: 1, y: 1 }); }
  onKey(event: KeyboardEvent): void { if (event.key !== 'Escape') event.stopPropagation(); }
}
