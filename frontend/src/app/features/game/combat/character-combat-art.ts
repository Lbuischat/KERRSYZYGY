/** Presentation only: never supplies damage, range, speed, or rewards. */
type WeaponArt = 'compass'|'staff'|'sword'|'bow'|'clock'|'emitter'|'wrench'|'seed'|'daggers'|'sabre'|'comet'|'eclipse'|'telescope'|'tides'|'anchor'|'light'|'spindle'|'flask'|'trident'|'lyre'|'equipped';
interface CombatArt { weapon: WeaponArt; color: string; secondary: string; motion: 'sweep'|'thrust'|'cast'|'heavy'|'double'; }
export const CHARACTER_COMBAT_ART: Readonly<Record<string, CombatArt>> = {
  aether: {weapon:'compass',color:'#80d9ff',secondary:'#f6d68a',motion:'sweep'},
  selene: {weapon:'staff',color:'#bda6ff',secondary:'#f9f1ff',motion:'cast'},
  kael: {weapon:'sword',color:'#ffd078',secondary:'#ff843f',motion:'heavy'},
  vesper: {weapon:'bow',color:'#71e1c6',secondary:'#dcfbff',motion:'sweep'},
  chrona: {weapon:'clock',color:'#f29ac8',secondary:'#ffe0a0',motion:'cast'},
  lumi: {weapon:'emitter',color:'#69f0ed',secondary:'#f0ffff',motion:'thrust'},
  ravi: {weapon:'wrench',color:'#ffb164',secondary:'#d7e4ef',motion:'heavy'},
  iris: {weapon:'seed',color:'#9be78b',secondary:'#fff0a8',motion:'cast'},
  nox: {weapon:'daggers',color:'#ab99ef',secondary:'#ddd0ff',motion:'double'},
  atlas: {weapon:'sabre',color:'#e3ce96',secondary:'#a8c9ff',motion:'sweep'},
  altair: {weapon:'comet',color:'#80e7d8',secondary:'#ffffff',motion:'thrust'},
  draven: {weapon:'eclipse',color:'#ec9c87',secondary:'#7864b8',motion:'heavy'},
  sagan: {weapon:'telescope',color:'#e7cf83',secondary:'#9bcaf7',motion:'thrust'},
  cygni: {weapon:'tides',color:'#6fbbff',secondary:'#b5f6ff',motion:'double'},
  keiron: {weapon:'anchor',color:'#eab579',secondary:'#8bc6ff',motion:'heavy'},
  lyss: {weapon:'light',color:'#f6cce0',secondary:'#fff6bc',motion:'sweep'},
  nyra: {weapon:'spindle',color:'#c9a6ff',secondary:'#69ddd0',motion:'cast'},
  elowen: {weapon:'flask',color:'#c9ed9c',secondary:'#f7ca8f',motion:'cast'},
  calypso: {weapon:'trident',color:'#76d8e7',secondary:'#f1e0a0',motion:'thrust'},
  maelis: {weapon:'lyre',color:'#f2b9a2',secondary:'#ffe7bf',motion:'cast'},
};
export function combatArt(id: string, equippedColor?: string): CombatArt {
  if(equippedColor !== undefined) return {weapon:'equipped', color:/^#[\da-f]{3,8}$/i.test(equippedColor)?equippedColor:'#dfeaff', secondary:'#ffffff', motion:'sweep'};
  return Object.prototype.hasOwnProperty.call(CHARACTER_COMBAT_ART,id) ? CHARACTER_COMBAT_ART[id] : CHARACTER_COMBAT_ART['aether'];
}
// All geometry is authored here; SVG is rendered as an image (not inserted into HTML).
const glyphs: Record<WeaponArt,string> = {
 compass:'<circle r="11" fill="none"/><path d="M-3 3L3-10 4 2 10 5-3 3-10 8Z" fill="currentColor"/><path d="M-15 0H-10M10 0H15M0-15V-11M0 11V15"/>',
 staff:'<path d="M-5 15L4-6" stroke-width="3"/><path d="M9-14A9 9 0 1 0 11 1 8 8 0 0 1 9-14Z" fill="currentColor"/>',
 sword:'<path d="M-10 12L9-12 14-14 13-6-6 15Z" fill="currentColor"/><path d="M-14 4L-4 14M-14 17L-7 9" stroke-width="3"/>',
 bow:'<path d="M-8-15Q19 0-8 15L-1 0Z" fill="none"/><path d="M-12 0H15L9-5M15 0L9 5" stroke-width="2"/>',
 clock:'<circle r="13" fill="none"/><circle r="10" fill="none" opacity=".6"/><path d="M0-13V-9M13 0H9M0 13V9M-13 0H-9M0 0V-7M0 0L6 3" stroke-width="2"/><circle r="2" fill="currentColor"/>',
 emitter:'<path d="M-13-8H1L12 0 1 8H-13Z" fill="none"/><path d="M-6-4H1L7 0 1 4H-6Z" fill="currentColor"/><path d="M13-8V8M17-4V4"/>',
 wrench:'<path d="M-12 14L1-1A9 9 0 0 1 4-14L3-6 10-4 15-10A9 9 0 0 1 6 3L-7 18Z" fill="currentColor"/>',
 seed:'<path d="M-11 15L5-9" stroke-width="3"/><path d="M1-4Q-12-17 1-17 11-12 1-4ZM3-5Q15-17 17-7 13 0 3-5Z" fill="currentColor"/>',
 daggers:'<path d="M-15 10L6-11 1-1-10 14ZM0 13L15-7 14 3 4 16Z" fill="currentColor"/>',
 sabre:'<path d="M-13 13Q10 2 14-15 17 2-7 14Z" fill="currentColor"/><path d="M-15 4L-5 15" stroke-width="3"/>',
 comet:'<path d="M-13 13L1-8 15-13 9 2-8 16Z" fill="currentColor"/><path d="M-18-5L-4-9M-18 3L-8 0"/>',
 eclipse:'<path d="M-10 14L5-13 13-15 12-5-5 17Z" fill="currentColor"/><circle cx="2" cy="-6" r="5" fill="#252338"/><path d="M-14 5L-3 15" stroke-width="3"/>',
 telescope:'<path d="M-14-5H4V-9H13V9H4V5H-14Z" fill="none"/><path d="M9-6V6M-9-5V5" stroke-width="3"/>',
 tides:'<path d="M-13 13Q-3-3 13-13 4 3-8 16ZM-15-9Q-1-14 13 6 0 0-14-4Z" fill="currentColor"/>',
 anchor:'<circle cy="-10" r="4" fill="none"/><path d="M0-6V13M-8-3H8M-14 2Q-14 15 0 15T14 2M-17 5L-14 0-9 4M9 4L14 0 17 5" stroke-width="3"/>',
 light:'<path d="M-11 14L7-12 15-15 9 1-7 16Z" fill="currentColor"/><path d="M-15 5L-4 16M6-18V-8M1-13H11"/>',
 spindle:'<path d="M-12 12L12-12M-9 5L7-11M-6 9L10-7" stroke-width="3"/><path d="M-15-4Q1-14 13 3T-2 13" fill="none" stroke-dasharray="3 2"/>',
 flask:'<path d="M-5-15H5M-4-15V-5L-12 7Q-15 15 0 15T12 7L4-5V-15Z" fill="none"/><path d="M-8 7Q0 2 8 7L9 11H-9Z" fill="currentColor"/><circle cy="-1" r="2" fill="currentColor"/>',
 trident:'<path d="M-14 15L8-8M1-11L7-5 15-13M7-5L17 0M1-11V-17M15-13L15-18M17 0H21" fill="none" stroke-width="3"/>',
 lyre:'<path d="M-12-13Q-17 10 0 14 17 10 12-13M-12-9H12M-7-9V8M0-9V12M7-9V8" fill="none"/>',
 equipped:'<path d="M-10 12L9-12 14-14 13-6-6 15Z" fill="currentColor"/><path d="M-14 4L-4 14"/>',
};
// Projectiles are magical echoes of the weapon, not copies of the melee prop.
const projectileGlyphs: Partial<Record<WeaponArt,string>> = {
  compass:'<circle r="11"/><path d="M0-14L3-3 14 0 3 3 0 14-3 3-14 0-3-3Z" fill="currentColor"/>',
  staff:'<path d="M4-13A13 13 0 1 0 12 8 11 11 0 0 1 4-13Z" fill="currentColor"/><circle cx="8" cy="-2" r="2" fill="currentColor"/>',
  sword:'<path d="M-11 8Q-18-4-4-12L-5-3 8-14 7-5 15 0Q8 15-8 12Z" fill="currentColor"/>',
  bow:'<path d="M-15 0H15L7-6M15 0L7 6M-15-5L-9 0-15 5" stroke-width="3"/>',
  emitter:'<path d="M-14-8L5-8 15 0 5 8-14 8-5 0Z" fill="currentColor"/><path d="M-13-13V-8M-13 8V13M4-13L10-8M4 13L10 8"/>',
  wrench:'<path d="M-13-4L-8-11-1-9 5-14 12-7 15 0 9 10 2 8-4 14-12 7Z" fill="currentColor"/><circle r="4" stroke="#354052" fill="#354052"/>',
  seed:'<path d="M-12 6Q-10-13 14-10 15 11-6 13Z" fill="currentColor"/><path d="M-9 10L10-7" stroke="#244a39"/>',
  daggers:'<path d="M-12-8L15-13 4-3-11 1ZM-12 3L15 13 3 5-9 12Z" fill="currentColor"/>',
  sabre:'<path d="M-13 12Q-2-19 15-9 4-6-6 15Z" fill="currentColor"/><path d="M-6-3L8-12"/>',
  comet:'<path d="M-15-2L1-11 13-4 15 3 5 12Z" fill="currentColor"/><path d="M-18-8L-6-5M-20 5L-7 5"/>',
  eclipse:'<circle r="12" fill="#262338" stroke-width="3"/><path d="M-9-9A12 12 0 0 1 9 9" stroke-width="4"/>',
  telescope:'<ellipse rx="12" ry="6" fill="currentColor"/><ellipse rx="8" ry="12"/><path d="M-15 0H15"/>',
  tides:'<path d="M-14-6Q-2-18 13-7 3-8-2 0 5 8 13 7 0 17-14 6" fill="currentColor"/>',
  anchor:'<circle r="5" fill="currentColor"/><ellipse rx="15" ry="8"/><ellipse rx="8" ry="15" transform="rotate(40)"/>',
  light:'<path d="M0-15L3-4 14 0 3 4 0 15-3 4-14 0-3-4Z" fill="currentColor"/><circle r="9"/>',
  spindle:'<path d="M-14 6Q-1-19 12-6T-8 10Q-15 3 0-3T10 5" stroke-width="3"/><circle r="4" fill="currentColor"/>',
  flask:'<circle r="9" fill="currentColor" opacity=".65"/><circle cx="-12" cy="-6" r="4"/><circle cx="10" cy="-8" r="3"/><circle cx="7" cy="10" r="4"/>',
  trident:'<path d="M-15-8Q-3-15 0 0 4-13 15-8L6 0 15 8Q3 15 0 0-3 15-15 8L-6 0Z" fill="currentColor"/>',
  lyre:'<path d="M-7 11V-9L10-13V6M-7-5L10-9" stroke-width="3"/><ellipse cx="-11" cy="11" rx="5" ry="3" fill="currentColor"/><ellipse cx="6" cy="6" rx="5" ry="3" fill="currentColor"/>',
};
function image(svg:string): string { return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`; }
function svg(content:string,art:CombatArt,viewBox:string):string { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" color="${art.color}" stroke="${art.color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" fill="none">${content}</svg>`; }
export function projectileArt(art: CombatArt):string {
  const tail = art.motion==='double' ? 'M-24-7Q-12-15 0-4M-24 7Q-12 15 0 4' : art.motion==='cast' ? 'M-25 0Q-17-12-9 0T6 0M-25 0Q-17 12-9 0T6 0' : 'M-27 0L-8-5M-22 5L-8 2M-18-7L-5-3';
  return image(svg(`<path d="${tail}" opacity=".70" stroke="${art.secondary}"/><g transform="translate(4 0) scale(.64)">${projectileGlyphs[art.weapon] ?? glyphs[art.weapon]}</g><circle cx="4" r="2" fill="${art.secondary}" stroke="none"/>`,art,'-30 -17 68 34'));
}
export function meleeArt(art:CombatArt):string {
  const arc = art.weapon==='clock'?'M6-36A38 38 0 1 1 6 36M17-28L23-36M38-4L47-4M17 28L23 36':art.weapon==='lyre'?'M5-30Q38-16 25 0T5 30M19-35Q53-15 40 0T19 35':art.weapon==='anchor'?'M4-35Q69-37 52 25M34 20L55 26 64 20':art.weapon==='flask'?'M7-22Q54-12 50 20M29-25A4 4 0 1 0 30-25M48-8A5 5 0 1 0 49-8':art.motion==='cast'?'M9-28A38 38 0 0 1 9 28M20-24A27 27 0 0 1 20 24':art.motion==='thrust'?'M6-8L54 0 6 8M20-15L48-5M20 15L48 5':art.motion==='double'?'M5-36Q52-31 48 18M8 35Q53 25 48-15':'M1-40Q68-33 53 24M13-30Q57-21 42 21';
  return image(svg(`<path d="${arc}" stroke-width="${art.motion==='heavy'?5:2.5}" opacity=".55"/><path d="${arc}" stroke="${art.secondary}" stroke-width="1" opacity=".8"/><g transform="translate(24 0) scale(.92)">${glyphs[art.weapon]}</g>`,art,'-60 -60 120 120'));
}
export function impactArt(art:CombatArt):string { return image(svg(`<circle r="10" stroke="${art.secondary}" opacity=".8"/><path d="M0-17V-12M0 12V17M-17 0H-12M12 0H17M-12-12L-8-8M12 12L8 8M-12 12L-8 8M12-12L8-8"/><g transform="scale(.5)">${glyphs[art.weapon]}</g>`,art,'-20 -20 40 40')); }
export function meleeFrames(art:CombatArt, angle:number):Keyframe[] {
  const tr=(rotation:number,scale:number)=>`translate(-50%, -50%) rotate(${angle+rotation}deg) scale(${scale})`;
  const wind=art.motion==='heavy'?-88:art.motion==='sweep'?-65:art.motion==='double'?-45:art.motion==='cast'?-30:-8;
  const end=art.weapon==='clock'?145:art.weapon==='lyre'?60:art.motion==='double'?48:art.motion==='cast'?45:art.motion==='thrust'?6:74;
  return [{transform:tr(wind,.62),opacity:.55},{transform:tr(0,1),opacity:.95,offset:.40},{transform:tr(end,1.10),opacity:0}];
}
