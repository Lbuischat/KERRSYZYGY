import { checkedForgeState,reconcilePickaxe } from './forge-cloud';
import type { EconomySnapshot } from './backend-read.service';
const snapshot:EconomySnapshot={accountId:'account',saveId:'save',wallet:{credits:5,shopXp:1},inventory:[{itemCode:'berry',quantity:1},{itemCode:'forge-pickaxe',quantity:1}],hotbar:[null,null,null],equipment:{melee:null,ranged:null,armor:null,accessory:null}};
const local={credits:5,shopXp:1,inventory:[{id:'berry',quantity:1}]};
describe('Forge cloud onboarding',()=>{
 it('validates confirmed state',()=>expect(checkedForgeState({stage:2,guardianDefeated:false,mined:[],wood:[],unlocked:false})).toEqual({stage:2,guardian:false,mined:[],wood:[]}));
 it('rejects unexpected node IDs',()=>expect(()=>checkedForgeState({stage:2,guardianDefeated:false,mined:['fake'],wood:[],unlocked:false})).toThrow());
 it('rejects inconsistent unlock',()=>expect(()=>checkedForgeState({stage:3,guardianDefeated:true,mined:[],wood:[],unlocked:false})).toThrow());
 it('applies only the expected single pickaxe',()=>expect(reconcilePickaxe(snapshot,local,0)).toBe('apply'));
 it('does not duplicate a recovered pickaxe',()=>expect(reconcilePickaxe(snapshot,{...local,inventory:[...local.inventory,{id:'forge-pickaxe',quantity:1}]},0)).toBe('already-applied'));
 it('does not overwrite divergent wallets',()=>expect(reconcilePickaxe(snapshot,{...local,credits:6},0)).toBe('conflict'));
 it('does not invent an additional pickaxe',()=>expect(reconcilePickaxe(snapshot,local,1)).toBe('conflict'));
});
