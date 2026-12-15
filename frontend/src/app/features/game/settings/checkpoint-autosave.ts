export type Position={x:number;y:number};
export type Checkpoint={revision:number;position:Position|null};
export function checkedCheckpoint(raw:unknown):Checkpoint {
 if(!raw||typeof raw!=='object')throw new Error('Invalid checkpoint response.');
 const r=raw as Checkpoint;
 if(!Number.isSafeInteger(r.revision)||r.revision<0||r.revision>2147483647||(r.position!==null&&(!r.position||!Number.isFinite(r.position.x)||!Number.isFinite(r.position.y)||r.position.x<0||r.position.y<0||r.position.x>2500||r.position.y>2500)))throw new Error('Invalid checkpoint response.');
 return {revision:r.revision,position:r.position===null?null:{x:r.position.x,y:r.position.y}};
}
export function samePosition(a:Position|null,b:Position|null){return a===null||b===null?a===b:a.x===b.x&&a.y===b.y;}
export class CheckpointAutoSave {
 constructor(readonly owner:string,readonly token:string,private confirmed:Checkpoint){}
 next(position:Position|null){return position&&!samePosition(position,this.confirmed.position)?{revision:this.confirmed.revision,position:{...position}}:null;}
 confirm(sent:{revision:number;position:Position},response:unknown){const result=checkedCheckpoint(response);if(sent.revision!==this.confirmed.revision||result.revision!==sent.revision+1||!samePosition(sent.position,result.position))throw new Error('Checkpoint not confirmed.');this.confirmed=result;}
}
