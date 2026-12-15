import { CHARACTERS } from '../player-info/character-catalog';
import { CHARACTER_COMBAT_ART, combatArt, impactArt, meleeArt, meleeFrames, projectileArt } from './character-combat-art';

describe('character combat art (visual only)', () => {
  it('covers the full character catalog with unique weapons and visuals', () => {
    const ids = CHARACTERS.map(character => character.id);
    expect(Object.keys(CHARACTER_COMBAT_ART).sort()).toEqual([...ids].sort());
    expect(new Set(ids.map(id => combatArt(id).weapon)).size).toBe(ids.length);
    expect(new Set(ids.map(id => projectileArt(combatArt(id)))).size).toBe(ids.length);
    expect(new Set(ids.map(id => meleeArt(combatArt(id)))).size).toBe(ids.length);
  });
  it('does not trust an arbitrary equipped color or unknown id', () => {
    expect(combatArt('constructor')).toEqual(combatArt('aether'));
    expect(combatArt('chrona', '#c4a2ff').weapon).toBe('equipped');
    expect(combatArt('chrona', 'bad color').color).toBe('#dfeaff');
  });
  it('generates a short visual animation and three SVG effects for each character', () => {
    for (const character of CHARACTERS) {
      const art = combatArt(character.id);
      expect(meleeFrames(art, 90)).toHaveLength(3);
      for (const image of [projectileArt(art), meleeArt(art), impactArt(art)]) {
        expect(image.startsWith('url("data:image/svg+xml,')).toBe(true);
      }
    }
  });
});
