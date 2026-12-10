import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Save, SaveDocument } from './save.schema';
import { UsersService } from '../users/users.service';
import { parseProfile, parseCharacter } from './save-input.dto';
import { parsePreferences, parsePreferencesUpdate } from './preferences';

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

    const save = await this.saveModel
      .findOneAndUpdate(
        { user_id: new Types.ObjectId(userId), slot: 'main' },
        { $set: { profile } },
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
    const save = await this.saveModel
      .findOneAndUpdate(
        { user_id: new Types.ObjectId(userId), slot: 'main' },
        {
          $set: {
            'profile.characterName': id,
            'profile.characterCreated': true,
            start_completed: true,
          },
        },
        { new: true, runValidators: true },
      )
      .exec();
    if (!save) throw new NotFoundException('Save not found.');
    return save;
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
        { user_id: new Types.ObjectId(userId), slot: 'main' },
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
