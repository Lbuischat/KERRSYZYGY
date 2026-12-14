import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Req,
  UseGuards,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SavesService } from './saves.service';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';

import { DtoPipe } from '../auth/auth-input.dto';
import { parseProfile, parseCharacter } from './save-input.dto';
import { parsePreferencesUpdate } from './preferences';
import { parseCheckpointUpdate } from './checkpoint';
import type { ProfileDto, CharacterDto } from './save-input.dto';

@Controller('saves')
@UseGuards(JwtAuthGuard)
export class SavesController {
  constructor(private readonly savesService: SavesService) {}

  @Get('me')
  async getSave(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.getCurrentSave(request.user.sub);
    return { save };
  }

  @Post('me')
  @HttpCode(HttpStatus.OK)
  async createSave(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.createSave(request.user.sub);
    return { save };
  }

  @Patch('me')
  updateSave(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    return this.savesService.updateProgress();
  }

  @Get('me/preferences')
  getPreferences(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return this.savesService.getPreferences(request.user.sub);
  }

  @Patch('me/preferences')
  updatePreferences(@Req() request: AuthenticatedRequest, @Body(new DtoPipe(parsePreferencesUpdate)) body: unknown) {
    if (!request.user) throw new UnauthorizedException();
    return this.savesService.updatePreferences(request.user.sub, body);
  }

  @Get('me/checkpoint')
  getCheckpoint(@Req() request: AuthenticatedRequest) {
    if(!request.user) throw new UnauthorizedException();
    return this.savesService.getCheckpoint(request.user.sub);
  }

  @Patch('me/checkpoint')
  updateCheckpoint(@Req() request: AuthenticatedRequest,@Body(new DtoPipe(parseCheckpointUpdate)) body:unknown) {
    if(!request.user) throw new UnauthorizedException();
    return this.savesService.updateCheckpoint(request.user.sub,body);
  }

  @Patch('me/profile')
  async updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseProfile)) body: ProfileDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.updateProfile(request.user.sub, body);
    return { save };
  }

  @Get('me/character')
  getCharacter(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return this.savesService.getCharacter(request.user.sub);
  }

  @Patch('me/character')
  async selectCharacter(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseCharacter)) body: CharacterDto,
  ) {
    if (!request.user) throw new UnauthorizedException();
    const save = await this.savesService.selectCharacter(
      request.user.sub,
      body,
    );
    return { save };
  }

  @Patch('me/tutorial')
  async completeTutorial(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.completeTutorial(request.user.sub);
    return { save };
  }

  @Patch('me/start')
  async completeStart(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.completeStart(request.user.sub);
    return { save };
  }
}
