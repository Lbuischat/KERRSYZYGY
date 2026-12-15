import {checkedObservatoryStatus,observationRecovery,parseObservationPending} from './observatory-cloud-state';
const p={id:'2014-09-26:1796900000000',before:500};
const state={balance:450,observationId:p.id,expiresAt:1796900000000,price:50,unlocked:true,freePreview:false};
describe('Sirius cloud status',()=>{
 it('validates price and observation',()=>{expect(checkedObservatoryStatus(state,p.id,state.expiresAt,true)).toEqual(state);expect(()=>checkedObservatoryStatus({...state,price:0},p.id,state.expiresAt,true)).toThrow();});
 it('recovers confirmed debit only',()=>expect(observationRecovery(p,{credits:450,astronomical_observation_id:p.id},500)).toBe('apply'));
 it('does not charge twice',()=>expect(observationRecovery(p,{credits:450,astronomical_observation_id:p.id},450,p.id)).toBe('already-applied'));
 it('does not treat unknown debit as confirmed',()=>expect(observationRecovery(p,{credits:450,astronomical_observation_id:'other'},500)).toBe('conflict'));
 it('retains unresolved request',()=>expect(observationRecovery(p,{credits:500},500)).toBe('pending'));
 it('validates local journal',()=>{expect(parseObservationPending(JSON.stringify(p))).toEqual(p);expect(()=>parseObservationPending(JSON.stringify({...p,before:1}))).toThrow();});
});
