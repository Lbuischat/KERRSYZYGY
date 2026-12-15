import { readGuestProfile } from './guest-session';
type ReadStorage=Pick<Storage,'getItem'|'setItem'>;
export function readGuestCharacter(storage:ReadStorage):string|null{
 try{const guest=readGuestProfile(storage);if(!guest)return null;const raw=JSON.parse(storage.getItem(`playerProfile:${guest.accountId}`)??'null');return typeof raw?.characterName==='string'&&raw.characterName.length<=100?raw.characterName:null;}catch{return null;}
}
export function readGuestSettings(storage:ReadStorage):unknown{
 try{const guest=readGuestProfile(storage);if(!guest)return null;return JSON.parse(storage.getItem(`kerrsyzygy-settings:${guest.accountId}`)??'null');}catch{return null;}
}
