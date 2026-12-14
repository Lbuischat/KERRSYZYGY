export interface ObservationPending {id:string;before:number;}
export function parseObservationPending(raw:string|null):ObservationPending|null {
  if(raw===null)return null;
  const p=JSON.parse(raw) as ObservationPending;
  if(!p||typeof p.id!=='string'||!/^\d{4}-\d{2}-\d{2}:\d{13}$/.test(p.id)||!Number.isSafeInteger(p.before)||p.before<50)throw new Error('Operação astronômica pendente inválida.');
  return p;
}
export function checkedObservatoryStatus(raw:unknown,id:string,expiresAt:number,hasImage:boolean) {
  const r=raw as {balance:number;observationId:string;expiresAt:number;price:number;unlocked:boolean;freePreview:boolean}|null;
  if(!r||r.observationId!==id||r.expiresAt!==expiresAt||!Number.isSafeInteger(r.balance)||r.balance<0||typeof r.unlocked!=='boolean'||r.freePreview!==!hasImage||r.price!==(hasImage?50:0)||(!hasImage&&!r.unlocked))throw new Error('Observação mudou ou resposta inválida. Consulte novamente.');
  return r;
}
export function observationRecovery(p:ObservationPending,save:{credits?:unknown;astronomical_observation_id?:unknown}|null,local:number,localId?:string):'apply'|'already-applied'|'pending'|'conflict' {
  if(save?.astronomical_observation_id===p.id&&save.credits===p.before-50){
    if(local===p.before-50&&localId===p.id)return 'already-applied';
    if(local===p.before&&localId!==p.id)return 'apply';
  }
  if(save?.astronomical_observation_id!==p.id&&save?.credits===p.before&&local===p.before&&localId!==p.id)return 'pending';
  return 'conflict';
}
