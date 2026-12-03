import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NasaService } from './nasa.service';

@Controller('nasa')
@UseGuards(JwtAuthGuard)
export class NasaController {
  constructor(private readonly nasaService: NasaService) {}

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
