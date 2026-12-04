import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Save, SaveDocument } from './save.schema';
import { UsersService } from '../users/users.service';
import type { PlayerProfile } from './player-profile.schema';

const CHARACTER_IDS = new Set([
  'aether',
  'selene',
  'kael',
  'vesper',
  'chrona',
  'lumi',
  'ravi',
  'iris',
  'nox',
  'atlas',
  'altair',
  'draven',
  'sagan',
  'cygni',
  'keiron',
  'lyss',
  'nyra',
  'elowen',
  'calypso',
  'maelis',
]);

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
  async updateProgress(userId: string, body: unknown) {
    await this.usersService.findUserById(userId);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Invalid progress data.');
    }
    const data = body as Record<string, unknown>;
    const allowedFields = ['level', 'xp', 'credits', 'shopXp', 'worldLevel'];
    for (const key of Object.keys(data)) {
      if (!allowedFields.includes(key)) {
        throw new BadRequestException(`Field ${key} is not allowed.`);
      }
    }

    const level = this.validateInteger(data['level'], 'level', 0, 2147483646);
    const xp = this.validateInteger(data['xp'], 'xp');
    const credits = this.validateInteger(data['credits'], 'credits');
    const shopXp = this.validateInteger(data['shopXp'], 'shopXp');
    const worldLevel = this.validateInteger(
      data['worldLevel'],
      'worldLevel',
      1,
    );

    const requiredXp = 50 + level * 5;
    if (xp >= requiredXp) {
      throw new BadRequestException('XP exceeds the current level limit.');
    }

    const save = await this.saveModel
      .findOneAndUpdate(
        { user_id: new Types.ObjectId(userId), slot: 'main' },
        {
          $set: {
            current_levels: level + 1,
            xp,
            credits,
            shop_xp: shopXp,
            world_level: worldLevel,
          },
        },
        { new: true, runValidators: true },
      )
      .exec();
    if (!save) {
      throw new NotFoundException('Save not found.');
    }
    return save;
  }

  // ATUALIZAR PERFIL (sem modificar progresso ou identidade de login)
  async updateProfile(userId: string, body: unknown) {
    await this.usersService.findUserById(userId);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Invalid profile data.');
    }
    const data = body as Record<string, unknown>;
    const allowedFields = [
      'username',
      'gender',
      'pronouns',
      'birthday',
      'language',
      'characterName',
      'bio',
      'receiveBirthdayEmails',
      'characterCreated',
    ];
    for (const key of Object.keys(data)) {
      if (!allowedFields.includes(key)) {
        throw new BadRequestException(`Field ${key} is not allowed.`);
      }
    }

    const birthday = this.validateText(data['birthday'], 'birthday', 10);
    if (birthday) {
      const date = new Date(`${birthday}T00:00:00.000Z`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(birthday) ||
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== birthday ||
        birthday > new Date().toISOString().slice(0, 10)
      ) {
        throw new BadRequestException('Invalid birthday.');
      }
    }

    let characterName = this.validateText(
      data['characterName'],
      'characterName',
      40,
    )
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (characterName === 'shop') characterName = 'lumi';
    if (characterName === 'crona') characterName = 'chrona';
    if (characterName && !CHARACTER_IDS.has(characterName)) {
      throw new BadRequestException('Invalid character.');
    }

    const profile: PlayerProfile = {
      username: this.validateText(data['username'], 'username', 30),
      gender: this.validateText(data['gender'], 'gender', 40),
      pronouns: this.validateText(data['pronouns'], 'pronouns', 40),
      birthday,
      language: this.validateText(data['language'], 'language', 40),
      characterName,
      bio: this.validateText(data['bio'], 'bio', 500),
      receiveBirthdayEmails: this.validateBoolean(
        data['receiveBirthdayEmails'],
        'receiveBirthdayEmails',
      ),
      characterCreated: this.validateBoolean(
        data['characterCreated'],
        'characterCreated',
      ),
    };
    if (profile.characterCreated && !profile.characterName) {
      throw new BadRequestException('Character is required.');
    }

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
    const id = body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)['characterId'] : null;
    if (typeof id !== 'string' || !CHARACTER_IDS.has(id)) {
      throw new BadRequestException('Invalid character.');
    }
    await this.createSave(userId);
    const save = await this.saveModel.findOneAndUpdate(
      { user_id: new Types.ObjectId(userId), slot: 'main' },
      { $set: { 'profile.characterName': id, 'profile.characterCreated': true, start_completed: true } },
      { new: true, runValidators: true },
    ).exec();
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

  private validateInteger(
    value: unknown,
    field: string,
    minimum = 0,
    maximum = 2147483647,
  ): number {
    if (
      typeof value !== 'number' ||
      !Number.isSafeInteger(value) ||
      value < minimum ||
      value > maximum
    ) {
      throw new BadRequestException(`Invalid value for ${field}.`);
    }
    return value;
  }

  private validateText(value: unknown, field: string, maximum: number): string {
    if (typeof value !== 'string' || value.trim().length > maximum) {
      throw new BadRequestException(`Invalid value for ${field}.`);
    }
    return value.trim();
  }

  private validateBoolean(value: unknown, field: string): boolean {
    if (typeof value !== 'boolean') {
      throw new BadRequestException(`Invalid value for ${field}.`);
    }
    return value;
  }
}
