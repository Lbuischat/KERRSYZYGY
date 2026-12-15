import { readGuestCharacter,readGuestSettings } from './guest-transfer';
import { GUEST_PROFILE_KEY } from './guest-session';
function fixture(id='guest-valid'){const map=new Map<string,string>([[GUEST_PROFILE_KEY,JSON.stringify({accountId:id,stage:'game'})],['playerProfile:guest-valid',JSON.stringify({characterName:'Aether',credits:999})],['kerrsyzygy-settings:guest-valid',JSON.stringify({masterVolume:70})],['playerProfile:mongo-account',JSON.stringify({characterName:'Other'})]]);return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};}
describe('guest transfer inputs',()=>{
 it('reads only character name from local guest profile',()=>expect(readGuestCharacter(fixture())).toBe('Aether'));
 it('rejects a registered account masquerading as guest',()=>expect(readGuestCharacter(fixture('mongo-account'))).toBeNull());
 it('reads scoped settings only',()=>expect(readGuestSettings(fixture())).toEqual({masterVolume:70}));
 it('does not read legacy developer profile',()=>expect(readGuestSettings(fixture('guest-offline-senai'))).toBeNull());
});
