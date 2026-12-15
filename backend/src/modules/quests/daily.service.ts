import { Injectable, NotFoundException, ConflictException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Save, SaveDocument } from '../accounts/save.schema';
import { QuestTemplate, QuestTemplateDocument } from './quest.schema';
import { checkedUpgrades } from '../purchases/progression';
import { DAILY_TEMPLATES, DAILY_REWARDS, dailyDate, dailyState, parseDailyCommand, advanceDaily } from './daily-rules';

@Injectable()
export class DailyService implements OnModuleInit {
  constructor(@InjectModel(Save.name) private readonly saves:Model<SaveDocument>,@InjectModel(QuestTemplate.name) private readonly catalog:Model<QuestTemplateDocument>){}
  async onModuleInit(){
    await this.catalog.init();
    for(const [id,name,description,difficulty] of DAILY_TEMPLATES){
      const reward=DAILY_REWARDS[difficulty], code=`daily-${id}`;
      await this.catalog.updateOne({code},{$set:{code,name,description,type:'daily',difficulty,reward_xp:reward.xp,reward_coins:reward.credits,reward_shop_xp:reward.shopXp}},{upsert:true,runValidators:true}).exec();
    }
  }
  private async read(user:string){
    if(!/^[a-fA-F0-9]{24}$/.test(user))throw new NotFoundException('Save not found.');
    const save=await this.saves.findOne({user_id:new Types.ObjectId(user),slot:'main'}).exec();
    if(!save||!save.start_completed)throw new NotFoundException('Started save not found.');
    return save;
  }
  async get(user:string){
    const save=await this.read(user);
    return {state:dailyState(save.daily_progress,String(save._id),dailyDate()),wallet:{credits:save.credits,shopXp:save.shop_xp},progression:{xp:save.xp,level:save.current_levels-1,xpGain:checkedUpgrades(save.permanent_upgrades).xpGain}};
  }
  async command(user:string,raw:unknown){
    const command=parseDailyCommand(raw), save=await this.read(user), date=dailyDate();
    const prior=save.daily_progress;
    const state=dailyState(prior,String(save._id),date), {next,changes}=advanceDaily(state,command,save);
    // Compare and set both the previous state AND progression. No reward replay,
    // no overwriting a concurrent purchase, item use or other reward.
    const filter={_id:save._id,user_id:save.user_id,slot:'main',
      ...(prior?{'daily_progress.date':prior.date,'daily_progress.revision':prior.revision}:{daily_progress:{$exists:false}}),
      credits:save.credits,shop_xp:save.shop_xp,xp:save.xp,current_levels:save.current_levels,
      updated_at:save.updated_at,
      ...(save.permanent_upgrades?.xpGain!==undefined?{'permanent_upgrades.xpGain':save.permanent_upgrades.xpGain}:{$or:[{'permanent_upgrades.xpGain':{$exists:false}},{'permanent_upgrades.xpGain':0}]})};
    const result=await this.saves.findOneAndUpdate(filter,{$set:{...changes,daily_progress:next}},{new:true,runValidators:true}).exec();
    if(!result)throw new ConflictException('Save changed. Reload before retrying.');
    return {state:next,wallet:{credits:result.credits,shopXp:result.shop_xp},progression:{xp:result.xp,level:result.current_levels-1,xpGain:checkedUpgrades(result.permanent_upgrades).xpGain}};
  }
}
