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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';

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
  async updateSave(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.updateProgress(request.user.sub, body);
    return { save };
  }

  @Patch('me/profile')
  async updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }
    const save = await this.savesService.updateProfile(request.user.sub, body);
    return { save };
  }

  @Patch('me/character')
  async selectCharacter(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    if (!request.user) throw new UnauthorizedException();
    const save = await this.savesService.selectCharacter(request.user.sub, body);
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
