import { Module } from "@nestjs/common";
import { AccountsModule } from '../accounts/accounts.module';
import { CharactersController } from "./characters.controller";
import { CharacterCatalogService } from './character-catalog.service';
@Module({ imports:[AccountsModule], controllers: [CharactersController], providers:[CharacterCatalogService] })
export class CharactersModule {}
