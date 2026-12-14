import { BadRequestException } from '@nestjs/common';

// A resume hint only: never use it as evidence of proximity, movement or rewards.
export interface ResumePosition {x:number;y:number}
export function parseResumePosition(value:unknown):ResumePosition {
  if(!value || typeof value!=='object' || Array.isArray(value)) throw new BadRequestException('Invalid checkpoint.');
  const d=value as Record<string,unknown>;
  if(Object.keys(d).length!==2 || !Object.hasOwn(d,'x') || !Object.hasOwn(d,'y') ||
     typeof d.x!=='number' || typeof d.y!=='number' || !Number.isFinite(d.x) || !Number.isFinite(d.y) ||
     d.x<0 || d.y<0 || d.x>2500 || d.y>2500) throw new BadRequestException('Invalid checkpoint.');
  return {x:d.x,y:d.y};
}
export function parseCheckpointUpdate(value:unknown) {
  if(!value || typeof value!=='object' || Array.isArray(value)) throw new BadRequestException('Invalid checkpoint.');
  const d=value as Record<string,unknown>;
  if(Object.keys(d).length!==3 || d.syncConsent!==true || typeof d.revision!=='number' || !Number.isSafeInteger(d.revision) || d.revision<0 || d.revision>=2147483647) throw new BadRequestException('Invalid checkpoint or missing consent.');
  return {revision:d.revision,position:parseResumePosition(d.position),syncConsent:true as const};
}
