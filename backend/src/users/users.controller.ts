import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from './users.service';
import { SavesService } from '../saves/saves.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly savesService: SavesService,
  ) {}

  // CREATE ACCOUNT

  @Post()
  createUser(
    @Body('username') username: string,
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    return this.usersService.createUser(username, email, password);
  }

  // FIND USER

  @UseGuards(JwtAuthGuard)
  @Get()
  async findUser(
    @Query('email') email: string,
    @Req() request: AuthenticatedRequest,
  ) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    // A consulta legada só pode retornar a própria conta autenticada.
    if (typeof email !== 'string' || !email.trim()) {
      return null;
    }

    const user = await this.usersService.findUserById(request.user.sub);
    return user.email === email.trim() ? user : null;
  }

  // AUTHENTICATED USER

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getProfile(@Req() request: AuthenticatedRequest) {
    if (!request.user) {
      throw new UnauthorizedException();
    }

    return this.usersService.findUserById(request.user.sub);
  }

  // GOOGLE LOGIN

  @Post('google')
  async googleLogin(@Body('credential') credential: string) {
    const user = await this.usersService.verifyGoogleToken(credential);
    return this.issueSession(user);
  }

  // LOGIN WITH JWT

  @Post('login')
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    const user = await this.usersService.login(email, password);

    return this.issueSession(user);
  }

  // Os dois métodos de autenticação retornam o mesmo JWT interno e um save.
  private async issueSession(user: Awaited<ReturnType<UsersService['login']>>) {
    await this.savesService.createSave(user._id.toString());

    const payload = {
      sub: user._id.toString(),
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      ...user,
      access_token: accessToken,
    };
  }
}
