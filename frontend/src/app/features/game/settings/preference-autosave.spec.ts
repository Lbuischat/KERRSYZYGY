import { PreferenceAutoSave } from './preference-autosave';
const initial = {autoSave:true, masterVolume:100};
describe('Preference autosave revision', () => {
  it('does not write unchanged settings', () => expect(new PreferenceAutoSave('a','t',1,initial).next(initial)).toBeNull());
  it('uses the confirmed revision and acknowledges only the sent snapshot', () => {
    const sync = new PreferenceAutoSave('a','t',1,initial);
    const request = sync.next({...initial,masterVolume:70})!;
    expect(request.revision).toBe(1);
    sync.confirm(request,{revision:2,preferences:request.preferences});
    expect(sync.next(request.preferences)).toBeNull();
    expect(sync.next({...initial,masterVolume:30})?.revision).toBe(2);
  });
  it('rejects skipped revisions and leaves the baseline unchanged', () => {
    const sync = new PreferenceAutoSave('a','t',1,initial);
    const request = sync.next({...initial,masterVolume:70})!;
    expect(()=>sync.confirm(request,{revision:3,preferences:request.preferences})).toThrow();
    expect(sync.next(request.preferences)?.revision).toBe(1);
  });
  it('rejects unexpected settings in the receipt', () => {
    const sync = new PreferenceAutoSave('a','t',1,initial);
    const request = sync.next({...initial,masterVolume:70})!;
    expect(()=>sync.confirm(request,{revision:2,preferences:initial})).toThrow();
  });
  it('binds consent to the original account and token', () => {
    const sync = new PreferenceAutoSave('a','t',1,initial);
    expect(sync.matches('a','t')).toBe(true);
    expect(sync.matches('b','t')).toBe(false);
    expect(sync.matches('a','new-token')).toBe(false);
    expect(sync.matches('a',null)).toBe(false);
  });
});
