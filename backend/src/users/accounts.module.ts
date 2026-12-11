import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RolesGuard } from '../auth/roles.guard';
import { AuthModule } from '../auth/auth.module';
import { Save, SaveSchema } from '../saves/save.schema';
import { SavesController } from '../saves/saves.controller';
import { SavesService } from '../saves/saves.service';
import { Character, CharacterSchema, PlayerCharacter, PlayerCharacterSchema } from '../characters/character.schema';
import { User, UserSchema } from './user.schema';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

// Account creation and login also initialize a save. Keep their services in
// one module to avoid circular module dependencies.
@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Save.name, schema: SaveSchema },
      { name: Character.name, schema: CharacterSchema },
      { name: PlayerCharacter.name, schema: PlayerCharacterSchema },
    ]),
  ],
  controllers: [UsersController, SavesController],
  providers: [UsersService, SavesService, RolesGuard],
  exports: [SavesService, MongooseModule],
})
export class AccountsModule {}
