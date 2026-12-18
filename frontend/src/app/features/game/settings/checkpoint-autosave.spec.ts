import { CheckpointAutoSave,checkedCheckpoint,samePosition } from './checkpoint-autosave';
const baseline={revision:4,position:{x:10,y:20}};
describe('checkpoint autosave',()=>{
 it('skips unchanged positions',()=>expect(new CheckpointAutoSave('a','t',baseline).next({x:10,y:20})).toBeNull());
 it('does not write a missing position',()=>expect(new CheckpointAutoSave('a','t',baseline).next(null)).toBeNull());
 it('uses only confirmed revision',()=>{const s=new CheckpointAutoSave('a','t',baseline);const next=s.next({x:11,y:20})!;expect(next.revision).toBe(4);s.confirm(next,{revision:5,position:next.position});expect(s.next({x:12,y:20})?.revision).toBe(5);});
 it('rejects conflicting receipt without updating revision',()=>{const s=new CheckpointAutoSave('a','t',baseline);const next=s.next({x:11,y:20})!;expect(()=>s.confirm(next,{revision:6,position:next.position})).toThrow();expect(s.next({x:12,y:20})?.revision).toBe(4);});
 it('rejects different returned position',()=>{const s=new CheckpointAutoSave('a','t',baseline);const next=s.next({x:11,y:20})!;expect(()=>s.confirm(next,{revision:5,position:{x:99,y:20}})).toThrow();});
 it('rejects invalid positions',()=>expect(()=>checkedCheckpoint({revision:0,position:{x:3000,y:0}})).toThrow());
 it('handles null baseline',()=>expect(samePosition(null,null)).toBe(true));
});
