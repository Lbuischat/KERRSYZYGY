import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Save, SaveDocument } from './save.schema';
import { UsersService } from './users.service';
import { parseProfile, parseCharacter } from './save-input.dto';
import { parsePreferences, parsePreferencesUpdate } from './preferences';
import { Character, PlayerCharacter } from '../characters/character.schema';
import { CHARACTER_RULES } from '../characters/character-rules';
import { parseCheckpointUpdate, parseResumePosition } from './checkpoint';
import { ensureStarterInventory } from '../inventory/starter-inventory';

@Injectable()
export class SavesService {
  constructor(
    @InjectModel(Save.name)
    private readonly saveModel: Model<SaveDocument>,
    private readonly usersService: UsersService,
  ) {}

  // RECUPERAR SALVAMENTO
  async getCurrentSave(userId: string) {
    await this.usersService.findUserById(userId);

    return this.saveModel
      .findOne({ user_id: new Types.ObjectId(userId), slot: 'main' })
      .exec();
  }

  // Preferences are versioned independently from economic progression.
  async getPreferences(userId: string) {
    const save = await this.getCurrentSave(userId);
    if (!save) throw new NotFoundException('Save not found.');
    return { revision: save.preferences_revision ?? 0,
      preferences: save.cloud_preferences ? parsePreferences(save.cloud_preferences) : null };
  }

  async updatePreferences(userId: string, raw: unknown) {
    const input = parsePreferencesUpdate(raw);
    const owner = { user_id: new Types.ObjectId(userId), slot: 'main' };
    await this.usersService.findUserById(userId);
    const revision = input.revision === 0 ? { $or: [{ preferences_revision: 0 }, { preferences_revision: { $exists: false } }] } : { preferences_revision: input.revision };
    const saved = await this.saveModel.findOneAndUpdate(
      { ...owner, ...revision },
      { $set: { cloud_preferences: input.preferences }, $inc: { preferences_revision: 1 } },
      { new: true, runValidators: true },
    ).exec();
    if (!saved) throw new ConflictException('Preferences changed. Reload before retrying.');
    return { revision: saved.preferences_revision, preferences: saved.cloud_preferences };
  }

  async getCheckpoint(userId:string) {
    const save = await this.getCurrentSave(userId);
    if (!save) throw new NotFoundException('Save not found.');
    const p = save.resume_position;
    return {revision:save.checkpoint_revision??0,position:p?parseResumePosition({x:p.x,y:p.y}):null};
  }

  async updateCheckpoint(userId:string, raw:unknown) {
    const input = parseCheckpointUpdate(raw);
    await this.usersService.findUserById(userId);
    const rev = input.revision===0 ? {$or:[{checkpoint_revision:0},{checkpoint_revision:{$exists:false}}]} : {checkpoint_revision:input.revision};
    const save = await this.saveModel.findOneAndUpdate(
      {user_id:new Types.ObjectId(userId),slot:'main',...rev},
      {$set:{resume_position:input.position},$inc:{checkpoint_revision:1}},
      {new:true,runValidators:true},
    ).exec();
    if(!save) throw new ConflictException('Checkpoint changed. Reload before retrying.');
    return {revision:save.checkpoint_revision,position:input.position};
  }

  // CRIAR SALVAMENTO INICIAL
  async createSave(userId: string) {
    await this.saveModel.init();
    const existingSave = await this.getCurrentSave(userId);

    if (existingSave) {
      return existingSave;
    }

    try {
      return await this.saveModel.create({
        user_id: new Types.ObjectId(userId),
        slot: 'main',
        current_location: 'world',
        current_levels: 1,
        current_health: 100,
        sol: 0,
        singularities: 0,
        prism: 0,
        xp: 0,
        credits: 0,
        shop_xp: 0,
        world_level: 1,
        tutorial_completed: false,
        start_completed: false,
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        const saved = await this.getCurrentSave(userId);
        if (saved) {
          return saved;
        }
      }
      throw error;
    }
  }

  // Called after a successful login; missing legacy starter rows are initialized once.
  async initializeStarterInventory(userId: string) {
    const save = await this.getCurrentSave(userId);
    if (!save) throw new NotFoundException('Save not found.');
    await ensureStarterInventory(this.saveModel.db, save._id, userId);
  }

  // ATUALIZAR PROGRESSO
  // Valores de economia e progressao devem vir de operacoes validadas no servidor.
  // O endpoint legado permanece bloqueado ate a integracao das recompensas.
  updateProgress(): never {
    throw new ForbiddenException('Progress is managed by the server.');
  }

  // ATUALIZAR PERFIL (sem modificar progresso ou identidade de login)
  async updateProfile(userId: string, body: unknown) {
    await this.usersService.findUserById(userId);
    const profile = parseProfile(body);
    // Only the character-selection transaction may change these two fields.
    const {characterName: _characterName, characterCreated: _characterCreated, ...editable} = profile;
    const fields = Object.fromEntries(Object.entries(editable).map(([key,value])=>[`profile.${key}`,value]));

    const save = await this.saveModel
      .findOneAndUpdate(
        { user_id: new Types.ObjectId(userId), slot: 'main' },
        { $set: fields },
        { new: true, runValidators: true },
      )
      .exec();
    if (!save) {
      throw new NotFoundException('Save not found.');
    }
    return save;
  }

  // Confirma somente o personagem. Nunca sobrescreve XP, créditos ou outros dados.
  async selectCharacter(userId: string, body: unknown) {
    const { characterId: id } = parseCharacter(body);
    await this.createSave(userId);
    const catalog = this.saveModel.db.model<Character>(Character.name);
    const links = this.saveModel.db.model<PlayerCharacter>(PlayerCharacter.name);
    await Promise.all([catalog.init(), links.init()]);
    const indexes = await links.listIndexes();
    if(!indexes.some(i=>i.unique===true&&!i.sparse&&(!i.collation||i.collation.locale==='simple')&&JSON.stringify(i.key)===JSON.stringify({save_id:1,slot:1})&&(!i.partialFilterExpression||JSON.stringify(i.partialFilterExpression)===JSON.stringify({slot:'selected'}))))throw new ServiceUnavailableException('Character links are not ready.');

    // Both documents are updated in one transaction; do not overwrite legacy sample records.
    return this.saveModel.db.transaction(async session => {
      const character = await catalog.findOne({code:id}).session(session).exec();
      if (!character) throw new ServiceUnavailableException('Character catalogue is not ready.');
      const save = await this.saveModel.findOneAndUpdate(
        {user_id:new Types.ObjectId(userId),slot:'main'},
        {$set:{'profile.characterName':id,'profile.characterCreated':true,start_completed:true}},
        {new:true,runValidators:true,session},
      ).exec();
      if (!save) throw new NotFoundException('Save not found.');
      await links.updateOne({save_id:save._id,slot:'selected'},
        {$set:{character_id:character._id,selected_at:new Date()},$setOnInsert:{save_id:save._id,slot:'selected'}},
        {upsert:true,runValidators:true,session}).exec();
      return save;
    });
  }

  // Read progression from the save rather than maintaining a duplicate level or HP.
  // Older saves can still be read; the link is created on their next character selection.
  async getCharacter(userId:string) {
    const save = await this.getCurrentSave(userId);
    if (!save) throw new NotFoundException('Save not found.');
    const rule = CHARACTER_RULES.find(r=>r.id===save.profile?.characterName);
    if (!rule || !save.profile?.characterCreated) return {character:null};
    return {character:{...rule,level:save.current_levels,health:save.current_health}};
  }

  // CONCLUIR TUTORIAL
  async completeTutorial(userId: string) {
    return this.completeMilestone(userId, 'tutorial_completed');
  }

  // CONCLUIR CONFIGURACAO INICIAL
  async completeStart(userId: string) {
    return this.completeMilestone(userId, 'start_completed');
  }

  private async completeMilestone(
    userId: string,
    field: 'tutorial_completed' | 'start_completed',
  ) {
    await this.usersService.findUserById(userId);
    const save = await this.saveModel
      .findOneAndUpdate(
        { user_id: new Types.ObjectId(userId), slot: 'main', ...(field==='start_completed'?{'profile.characterCreated':true,'profile.characterName':{$in:CHARACTER_RULES.map(r=>r.id)}}:{}) },
        { $set: { [field]: true } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!save) {
      throw new NotFoundException('Save not found.');
    }
    return save;
  }
}
