import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Character, CharacterDocument } from './character.schema';
import { CHARACTER_RULES } from './character-rules';

export function characterDefinition(rule: (typeof CHARACTER_RULES)[number]) {
  return {code:rule.id,name:rule.nome,character_class:rule.classe,weapon:rule.weapon,passive:{...rule.passive}};
}

@Injectable()
export class CharacterCatalogService implements OnModuleInit {
  constructor(@InjectModel(Character.name) private readonly characters: Model<CharacterDocument>) {}
  async onModuleInit() {
    await this.characters.init();
    for (const rule of CHARACTER_RULES) {
      const definition = characterDefinition(rule);
      await this.characters.updateOne({code:definition.code},{$set:definition},{upsert:true,runValidators:true}).exec();
    }
  }
}
