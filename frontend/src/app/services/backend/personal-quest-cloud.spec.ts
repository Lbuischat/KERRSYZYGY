import { personalQuestDraft,checkedPersonalQuest } from './personal-quest-cloud';
const quest={id:1234567890123,name:'Read',details:'One chapter',mode:'normal' as const,difficulty:'easy' as const,noReward:true};
describe('Explicit personal quest cloud copy',()=>{
 it('uses stable id and sends only allowlisted fields',()=>expect(personalQuestDraft({...quest})).toEqual({clientId:'local-quest-1234567890123',title:'Read',details:'One chapter',mode:'normal',difficulty:'easy',durationSeconds:0,syncConsent:true}));
 it('rejects private task',()=>expect(()=>personalQuestDraft({...quest,privateQuest:true})).toThrow());
 it('rejects rewarded task',()=>expect(()=>personalQuestDraft({...quest,noReward:false})).toThrow());
 it('rejects invalid focus duration',()=>expect(()=>personalQuestDraft({...quest,mode:'focus',durationSeconds:30})).toThrow());
 it('keeps valid focus duration',()=>expect(personalQuestDraft({...quest,mode:'focus',durationSeconds:120}).durationSeconds).toBe(120));
 it('validates receipt and rejects wrong client id',()=>{const d=personalQuestDraft(quest);const row={_id:'1234567890abcdef12345678',client_id:d.clientId,title:d.title,details:d.details,mode:d.mode,difficulty:d.difficulty,duration_seconds:0,status:'pending',revision:0};expect(checkedPersonalQuest(row,d)).toEqual(row);expect(()=>checkedPersonalQuest({...row,client_id:'wrong'},d)).toThrow();});
});
