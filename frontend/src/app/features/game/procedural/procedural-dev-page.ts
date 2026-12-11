import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProceduralPreview } from './procedural-preview';

@Component({
  standalone: true,
  imports: [RouterLink, ProceduralPreview],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="local-preview">
      <div class="preview-panel">
        <header><h1>KERRSYZYGY · Procedural</h1><a routerLink="/">← Home</a></header>
        <p>Local development preview · No account, save, or gameplay rewards.</p>
        <app-procedural-preview [initiallyOpen]="true" />
      </div>
    </main>
  `,
  styles: [`
    :host { display:block; height:100%; }
    .local-preview { height:100%; overflow:auto; background:#172720; color:#f1f6ee; padding:20px; box-sizing:border-box; font:14px/1.5 system-ui,sans-serif; }
    .preview-panel { max-width:720px; margin:auto; }
    header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; }
    h1 { font-size:20px; margin:0; }
    a { color:#f8dd9e; }
    p { margin:8px 0; }
  `],
})
export class ProceduralDevPage {}
