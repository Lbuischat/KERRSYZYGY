import { CharacterCatalogService, characterDefinition } from './character-catalog.service';
import { CHARACTER_RULES } from './character-rules';
import { SavesService } from '../accounts/saves.service';
import { Types } from 'mongoose';
const owner='000000000000000000000001';
describe('Canonical character persistence',()=>{
 it('seeds exactly twenty actual definitions without replacing ObjectIds',async()=>{
  const model={init:async()=>{},updateOne:jest.fn(()=>({exec:async()=>({})}))};await new CharacterCatalogService(model as any).onModuleInit();
  expect(model.updateOne).toHaveBeenCalledTimes(20);expect(new Set(CHARACTER_RULES.map(r=>r.id)).size).toBe(20);
  expect(model.updateOne).toHaveBeenCalledWith({code:'aether'},{$set:characterDefinition(CHARACTER_RULES[0])},{upsert:true,runValidators:true});
 });
 it('selects a character and updates its link in the same transaction',async()=>{
  const sid=new Types.ObjectId(),cid=new Types.ObjectId(), session={};
  const catalog={init:async()=>{},findOne:jest.fn(()=>({session:()=>({exec:async()=>({_id:cid})})}))};
  const links={init:async()=>{},listIndexes:async()=>[{key:{save_id:1,slot:1},unique:true,partialFilterExpression:{slot:'selected'}}],updateOne:jest.fn(()=>({exec:async()=>({})}))};
  const model={init:async()=>{},findOne:()=>({exec:async()=>({_id:sid})}),findOneAndUpdate:jest.fn(()=>({exec:async()=>({_id:sid})})),db:{model:(name:string)=>name==='Character'?catalog:links,transaction:async(fn:any)=>fn(session)}};
  const service=new SavesService(model as any,{findUserById:async()=>({})} as any);
  await service.selectCharacter(owner,{characterId:'aether'});
  expect(model.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({slot:'main'}),{$set:{'profile.characterName':'aether','profile.characterCreated':true,start_completed:true}},{new:true,runValidators:true,session});
  expect(links.updateOne).toHaveBeenCalledWith({save_id:sid,slot:'selected'},expect.objectContaining({$set:expect.objectContaining({character_id:cid})}),{upsert:true,runValidators:true,session});
 });
 it('refuses invalid selection before any DB write',async()=>{
  const service=new SavesService({} as any,{} as any);await expect(service.selectCharacter(owner,{characterId:'admin'})).rejects.toThrow();
 });
});
