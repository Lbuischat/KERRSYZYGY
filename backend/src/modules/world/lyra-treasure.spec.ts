import { WorldController } from './world.controller';
import { Types } from 'mongoose';

describe('Lyra treasure', () => {
  const id = '000000000000000000000001';
  const request = {headers: {}, user: {sub: id}};
  function setup(started = true) {
    const save = {credits: 0, lyra_treasure_claimed: false};
    const result = (data: unknown) => ({select: () => ({lean: () => ({exec: async () => data})})});
    const model = {
      findOne: jest.fn(filter => {
        expect(filter).toEqual({user_id: new Types.ObjectId(id), slot: 'main', start_completed: true});
        return result(started ? {...save} : null);
      }),
      findOneAndUpdate: jest.fn((filter, update) => {
        expect(filter.user_id).toEqual(new Types.ObjectId(id));
        expect(filter.slot).toBe('main');
        expect(filter.start_completed).toBe(true);
        expect(filter.lyra_treasure_claimed).toEqual({$ne: true});
        expect(update).toEqual({$set:{lyra_treasure_claimed:true},$inc:{credits:60}});
        if (!started || save.lyra_treasure_claimed) return result(null);
        save.lyra_treasure_claimed = true;
        save.credits += 60;
        return result({...save});
      }),
    };
    return {controller:new WorldController(model as any),save,model};
  }
  it('grants exactly once, including repeated requests', async () => {
    const {controller,save} = setup();
    expect(await controller.lyraStatus(request)).toEqual({claimed:false,credits:0});
    expect(await controller.claimLyra(request,{})).toEqual({claimed:true,granted:true,credits:60});
    expect(await controller.claimLyra(request,{})).toEqual({claimed:true,granted:false,credits:60});
    expect(save.credits).toBe(60);
  });
  it('rejects foreign owners, custom credit values and unauthenticated requests', async () => {
    const {controller,model} = setup();
    await expect(controller.claimLyra(request,{credits:10000})).rejects.toThrow();
    await expect(controller.claimLyra(request,{user_id:'other'})).rejects.toThrow();
    await expect(controller.claimLyra({headers:{}},{})).rejects.toThrow();
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });
  it('requires a started save', async () => {
    const {controller,save} = setup(false);
    await expect(controller.claimLyra(request,{})).rejects.toThrow();
    expect(save.credits).toBe(0);
  });
});
