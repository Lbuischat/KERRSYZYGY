import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  ...['', 'start', 'game', 'settings', 'playerinfo', 'character', 'productivity', 'shop', 'new-quest'].map((path): ServerRoute => ({
    path,
    renderMode: RenderMode.Client
  })),
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
