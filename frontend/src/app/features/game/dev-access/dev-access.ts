import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AccountSessionService } from '../../../services/account-session.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main>
      <h1>KERRSYZYGY · Dev</h1>
      <p>{{ account.temporaryOffline ? "Offline UI test · no backend" : account.role() + " · isolated test database" }}</p>
      <nav>
        @for (page of pages; track page) { <a [routerLink]="page">{{ page }}</a> }
      </nav>
      @if (!account.temporaryOffline) {
        <button (click)="normalFlow()">Test normal onboarding</button>
        <p>To restore direct access, sign in again. No administrative data edits are enabled.</p>
      } @else {
        <p>Temporary local navigation only. No developer privileges, no real account or cloud data.</p>
      }
    </main>
  `,
  styles: [':host{display:block;height:100%;overflow:auto;background:#182025;color:#eaf2f5;font:16px system-ui}main{max-width:720px;margin:auto;padding:24px}nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:24px 0}a,button{padding:12px;background:#283b44;color:#fff;border:1px solid #607780;border-radius:6px;text-decoration:none}']
})
export class DevAccess {
  readonly account = inject(AccountSessionService);
  private readonly router = inject(Router);
  readonly pages = ['/', '/create-account', '/start', '/character', '/productivity', '/playerinfo', '/game', '/settings', '/shop', '/new-quest', '/dev/procedural'];
  normalFlow() { this.account.setNormalFlow(true); void this.router.navigateByUrl('/start'); }
}
