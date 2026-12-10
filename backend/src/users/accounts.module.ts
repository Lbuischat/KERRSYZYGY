import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { Save, SaveSchema } from '../saves/save.schema';
import { SavesController } from '../saves/saves.controller';
import { SavesService } from '../saves/saves.service';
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
    ]),
  ],
  controllers: [UsersController, SavesController],
  providers: [UsersService, SavesService],
  exports: [SavesService, MongooseModule],
})
export class AccountsModule {}
