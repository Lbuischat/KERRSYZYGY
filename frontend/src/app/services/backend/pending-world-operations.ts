// Every cloud economic mutation must respect other unresolved world operations.
export const WORLD_PENDING_KEYS = ['lyra-cloud-pending-v1','kerr-observatory-pending-v1','kerr-daily-pending-v1','kerr-farm-pending-v1','kerr-forge-pending-v1'] as const;
export function hasOtherWorldPending(storage:Pick<Storage,'getItem'>,key:(name:string)=>string,except?:string):boolean {
  return WORLD_PENDING_KEYS.some(name=>name!==except && storage.getItem(key(name))!==null);
}
