import {
  Controller,
  Post,
  Patch,
  Body,
  Get,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from './users.service';
import { SavesService } from './saves.service';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import { Roles, RolesGuard } from '../../core/security/roles.guard';
import { Public } from '../../core/security/public.decorator';
import {
  DtoPipe,
  parseCreateAccount,
  parseLogin,
  parseGoogleLogin,
  parseChangeUsername,
  parseChangePassword,
} from '../auth/auth-input.dto';
import type {
  CreateAccountDto,
  LoginDto,
  GoogleLoginDto,
  ChangeUsernameDto,
  ChangePasswordDto,
} from '../auth/auth-input.dto';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly savesService: SavesService,
  ) {}

  // CREATE ACCOUNT

  @Public()
  @Post()
  createUser(@Body(new DtoPipe(parseCreateAccount)) body: CreateAccountDto) {
    return this.usersService.createUser(
      body.username,
      body.email,
      body.password,
    );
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

  // Identity is derived exclusively from the verified JWT, not the body.
  @UseGuards(JwtAuthGuard)
  @Patch('me/username')
  changeUsername(@Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseChangeUsername)) body: ChangeUsernameDto) {
    if (!request.user) throw new UnauthorizedException();
    return this.usersService.changeUsername(request.user.sub, body.username);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me/password')
  changePassword(@Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseChangePassword)) body: ChangePasswordDto) {
    if (!request.user) throw new UnauthorizedException();
    return this.usersService.changePassword(request.user.sub, body.currentPassword, body.newPassword);
  }

  // These endpoints expose capabilities only; no cross-account data or admin mutations.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('dev_primary', 'dev_secondary')
  @Get('dev/access')
  async developerAccess(@Req() request: AuthenticatedRequest) {
    const user = await this.usersService.findUserById(request.user!.sub);
    return { role: user.role, directNavigation: true, testEnvironment: true };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('dev_primary')
  @Get('dev/primary')
  primaryAccess() { return { role: 'dev_primary', primary: true }; }

  // GOOGLE LOGIN

  @Public()
  @Post('google')
  async googleLogin(@Body(new DtoPipe(parseGoogleLogin)) body: GoogleLoginDto) {
    const user = await this.usersService.verifyGoogleToken(body.credential);
    return this.issueSession(user);
  }

  // LOGIN WITH JWT

  @Public()
  @Post('login')
  async login(@Body(new DtoPipe(parseLogin)) body: LoginDto) {
    const user = await this.usersService.login(body.email, body.password);

    return this.issueSession(user);
  }

  // Os dois métodos de autenticação retornam o mesmo JWT interno e um save.
  private async issueSession(user: Awaited<ReturnType<UsersService['login']>>) {
    await this.savesService.createSave(user._id.toString());
    await this.savesService.initializeStarterInventory(user._id.toString());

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
