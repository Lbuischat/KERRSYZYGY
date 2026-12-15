import { readCloudPreferences } from './cloud-preferences';
const defaults={graphicsQuality:'medium',difficulty:1,autoSave:true,masterVolume:100};
describe('Cloud preferences',()=>{
  it('accepts versioned settings',()=>expect(readCloudPreferences({revision:2,preferences:{...defaults,graphicsQuality:'low'}},defaults).preferences).toEqual({...defaults,graphicsQuality:'low'}));
  it('handles an empty cloud save',()=>expect(readCloudPreferences({revision:0,preferences:null},defaults).preferences).toBeNull());
  it('rejects wallet fields',()=>expect(()=>readCloudPreferences({revision:1,preferences:{...defaults,credits:500}},defaults)).toThrow());
  it('rejects out-of-range values and invalid revision',()=>{
    expect(()=>readCloudPreferences({revision:1,preferences:{...defaults,difficulty:11}},defaults)).toThrow();
    expect(()=>readCloudPreferences({revision:-1,preferences:defaults},defaults)).toThrow();
  });
});
