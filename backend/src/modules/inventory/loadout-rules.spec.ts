import { parseLoadout } from './inventory-input.dto';
import { validateLoadoutOwnership } from './loadout-rules';
const empty = { melee:null,ranged:null,armor:null,accessory:null };
const items = [{_id:'one',code:'berry',usable:true,buff:{type:'health'}},{_id:'two',code:'forge-sword',gear:{slot:'melee'}},{_id:'three',code:'wood',usable:false}];
const owned = new Set(['one','two','three']);
describe('Atomic loadout input and ownership',()=>{
  it('accepts an owned consumable and weapon',()=>{
    const input=parseLoadout({slots:['berry',null,null],equipment:{...empty,melee:'forge-sword'}});
    expect(()=>validateLoadoutOwnership(input,items,owned,[])).not.toThrow();
  });
  it('rejects arbitrary wallet fields',()=>{
    expect(()=>parseLoadout({slots:[null,null,null],equipment:empty,credits:999})).toThrow();
  });
  it('rejects duplicate shortcuts',()=>{
    expect(()=>parseLoadout({slots:['berry','berry',null],equipment:empty})).toThrow();
  });
  it('rejects an unowned weapon even when assigned previously',()=>{
    const input=parseLoadout({slots:[null,null,null],equipment:{...empty,melee:'forge-sword'}});
    expect(()=>validateLoadoutOwnership(input,items,new Set(),['forge-sword'])).toThrow();
  });
  it('rejects incorrect equipment slots',()=>{
    const input=parseLoadout({slots:[null,null,null],equipment:{...empty,armor:'forge-sword'}});
    expect(()=>validateLoadoutOwnership(input,items,owned,[])).toThrow();
  });
  it('keeps existing depleted shortcuts but rejects new unowned ones',()=>{
    const input=parseLoadout({slots:['berry',null,null],equipment:empty});
    expect(()=>validateLoadoutOwnership(input,items,new Set(),['berry'])).not.toThrow();
    expect(()=>validateLoadoutOwnership(input,items,new Set(),[])).toThrow();
  });
  it('rejects materials without usable effects',()=>{
    const input=parseLoadout({slots:['wood',null,null],equipment:empty});
    expect(()=>validateLoadoutOwnership(input,items,owned,[])).toThrow();
  });
});
