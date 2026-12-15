import { parseCheckpointUpdate, parseResumePosition } from './checkpoint';
import { SavesService } from './saves.service';
const uid='000000000000000000000001';
const update={revision:0,position:{x:30,y:50},syncConsent:true};
describe('Cloud checkpoint isolation',()=>{
 it('rejects non-position fields and invalid coordinates',()=>{
  expect(parseCheckpointUpdate(update)).toEqual(update);
  for(const position of [{x:-1,y:2},{x:2501,y:1},{x:NaN,y:2},{x:1,y:2,credits:100}])expect(()=>parseResumePosition(position)).toThrow();
  expect(()=>parseCheckpointUpdate({...update,syncConsent:false})).toThrow();expect(()=>parseCheckpointUpdate({...update,health:100})).toThrow();
 });
 it('updates only owner, visual position and revision',async()=>{
  const model={findOneAndUpdate:jest.fn(()=>({exec:async()=>({checkpoint_revision:1})}))};
  const users={findUserById:jest.fn(async()=>({}))};const service=new SavesService(model as any,users as any);
  await expect(service.updateCheckpoint(uid,update)).resolves.toEqual({revision:1,position:update.position});
  expect(model.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({user_id:expect.any(Object),slot:'main',$or:[{checkpoint_revision:0},{checkpoint_revision:{$exists:false}}]}),{$set:{resume_position:update.position},$inc:{checkpoint_revision:1}},{new:true,runValidators:true});
 });
 it('refuses stale revisions without overwriting',async()=>{
  const model={findOneAndUpdate:jest.fn(()=>({exec:async()=>null}))};const service=new SavesService(model as any,{findUserById:async()=>({})} as any);
  await expect(service.updateCheckpoint(uid,{...update,revision:1})).rejects.toThrow('Checkpoint changed');
 });
});
