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
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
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

  @Get()
  findUser(@Query('email') email: string) {
    return this.usersService.findUserByEmail(email);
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
    return this.usersService.verifyGoogleToken(credential);
  }

  // LOGIN WITH JWT

  @Post('login')
  async login(
    @Body('email') email: string,
    @Body('password') password: string,
  ) {
    const user = await this.usersService.login(email, password);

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
