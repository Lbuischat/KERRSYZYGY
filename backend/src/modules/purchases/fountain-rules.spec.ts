import { fountainDay, parseFountainOffer, rollFountainReward } from './fountain-rules';

describe('Astral Fountain rules', () => {
  it('preserves the original rarity boundaries', () => {
    const cases = [[0,'crimson-salve'],[59,'crimson-salve'],[60,'endurance-drink'],[84,'endurance-drink'],[85,'ironheart-tea'],[94,'ironheart-tea'],[95,'moonwater-elixir'],[98,'moonwater-elixir'],[99,'phoenix-dew']] as const;
    for(const [roll,expected] of cases) expect(rollFountainReward(max=>max===100?roll:0)).toBe(expected);
  });
  it('uses UTC day boundaries, like daily quests', () => {
    const state = fountainDay(new Date('2026-12-15T23:59:59.000Z'));
    expect(state.day).toBe('2026-12-15');
    expect(state.start.toISOString()).toBe('2026-12-15T00:00:00.000Z');
    expect(state.end.toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });
  it('does not accept any client-controlled reward, amount or owner', () => {
    const requestId='test-fountain-0001';
    expect(parseFountainOffer({requestId})).toBe(requestId);
    for(const body of [null,[],{requestId:'short'},{requestId,price:0},{requestId,itemCode:'phoenix-dew'},{requestId,userId:'other'},{requestId,quantity:5}]) expect(()=>parseFountainOffer(body)).toThrow();
  });
});
