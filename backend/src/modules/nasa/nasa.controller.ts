import {
  Controller,
  Body,
  Post,
  Req,
  HttpCode,
  UnauthorizedException,
  Get,
  Header,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';
import { NasaService } from './nasa.service';
import type { AuthenticatedRequest } from '../../core/security/jwt-auth.guard';
import { DtoPipe } from '../auth/auth-input.dto';
import {
  ObservatoryService,
  parseObservationUnlock,
} from './observatory.service';

@Controller('nasa')
@UseGuards(JwtAuthGuard)
export class NasaController {
  constructor(
    private readonly nasaService: NasaService,
    private readonly observatoryService: ObservatoryService,
  ) {}

  @Get('observatory/status')
  @Header('Cache-Control', 'no-store')
  async status(@Req() request: AuthenticatedRequest) {
    if (!request.user) throw new UnauthorizedException();
    return this.observatoryService.getStatus(request.user.sub);
  }

  @Post('observatory/unlock')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async unlock(
    @Req() request: AuthenticatedRequest,
    @Body(new DtoPipe(parseObservationUnlock)) body: unknown,
  ) {
    if (!request.user) throw new UnauthorizedException();
    return this.observatoryService.unlock(request.user.sub, body);
  }

  @Get('observation')
  @Header('Cache-Control', 'no-store')
  async getObservation() {
    try {
      return await this.nasaService.getCurrentObservation();
    } catch {
      throw new ServiceUnavailableException(
        'Astronomical observation temporarily unavailable.',
      );
    }
  }
}
