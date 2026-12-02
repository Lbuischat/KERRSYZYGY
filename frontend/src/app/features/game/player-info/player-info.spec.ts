import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlayerInfo } from './player-info';

describe('PlayerInfo', () => {
  let component: PlayerInfo;
  let fixture: ComponentFixture<PlayerInfo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlayerInfo],
    }).compileComponents();

    fixture = TestBed.createComponent(PlayerInfo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { CHARACTERS, SPRITES, resolveCharacter } from './character-catalog';

describe('Character catalog', () => {
  it('has twenty unique playable IDs and palettes', () => {
    expect(CHARACTERS.length).toBe(20);
    expect(new Set(CHARACTERS.map(c => c.id)).size).toBe(20);
    expect(CHARACTERS.every(c => !!SPRITES[c.id] && !!c.descricao && !!c.personalidade && !!c.movimento)).toBe(true);
  });
  it('preserves legacy save names', () => {
    expect(resolveCharacter('Shop').id).toBe('lumi');
    expect(resolveCharacter('Crona').id).toBe('chrona');
    expect(resolveCharacter('Íris').id).toBe('iris');
  });
});
