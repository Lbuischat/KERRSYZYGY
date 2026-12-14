import { BadRequestException } from '@nestjs/common';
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

export type ProfileDto = PlayerProfile;
export interface CharacterDto {
  characterId: string;
}

export function parseProfile(body: unknown): ProfileDto {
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
  if (
    allowedFields.some(
      (key) => !Object.prototype.hasOwnProperty.call(data, key),
    )
  ) {
    throw new BadRequestException('Missing profile fields.');
  }
  for (const key of Object.keys(data)) {
    if (!allowedFields.includes(key)) {
      throw new BadRequestException('Invalid profile fields.');
    }
  }

  const birthday = validateText(data['birthday'], 'birthday', 10);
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

  let characterName = validateText(data['characterName'], 'characterName', 40)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (characterName === 'shop') characterName = 'lumi';
  if (characterName === 'crona') characterName = 'chrona';
  if (characterName && !CHARACTER_IDS.has(characterName)) {
    throw new BadRequestException('Invalid character.');
  }

  const profile: PlayerProfile = {
    username: validateText(data['username'], 'username', 30),
    gender: validateText(data['gender'], 'gender', 40),
    pronouns: validateText(data['pronouns'], 'pronouns', 40),
    birthday,
    language: validateText(data['language'], 'language', 40),
    characterName,
    bio: validateText(data['bio'], 'bio', 500),
    receiveBirthdayEmails: validateBoolean(
      data['receiveBirthdayEmails'],
      'receiveBirthdayEmails',
    ),
    characterCreated: validateBoolean(
      data['characterCreated'],
      'characterCreated',
    ),
  };
  if (profile.characterCreated && !profile.characterName) {
    throw new BadRequestException('Character is required.');
  }

  return profile;
}

export function parseCharacter(body: unknown): CharacterDto {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Invalid character.');
  }
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).length !== 1 ||
    !Object.prototype.hasOwnProperty.call(data, 'characterId') ||
    typeof data.characterId !== 'string' ||
    !CHARACTER_IDS.has(data.characterId)
  ) {
    throw new BadRequestException('Invalid character.');
  }
  return { characterId: data.characterId };
}

function validateText(value: unknown, field: string, maximum: number): string {
  if (typeof value !== 'string' || value.trim().length > maximum) {
    throw new BadRequestException(`Invalid value for ${field}.`);
  }
  return value.trim();
}

function validateBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new BadRequestException(`Invalid value for ${field}.`);
  }
  return value;
}
