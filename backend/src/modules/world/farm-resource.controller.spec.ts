import { parseFarmClaim } from './farm-resource.controller';
describe('Bounded farm input',()=>{
 it('accepts only a known node and previous cooldown',()=>{expect(parseFarmClaim({node:'egg1',expectedReadyAt:0})).toEqual({node:'egg1',expectedReadyAt:0});});
 it('rejects arbitrary items, quantities, ownership and invalid nodes',()=>{for(const d of [{node:'egg1',expectedReadyAt:0,quantity:50},{node:'egg1',expectedReadyAt:0,userId:'x'},{node:'__proto__',expectedReadyAt:0},{node:'egg1',expectedReadyAt:-1}])expect(()=>parseFarmClaim(d)).toThrow();});
});
