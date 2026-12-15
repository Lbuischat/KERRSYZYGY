import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NasaController } from './nasa.controller';
import { NasaService } from './nasa.service';
import { AccountsModule } from '../accounts/accounts.module';
import { ObservatoryService } from './observatory.service';

@Module({
  imports: [AuthModule, AccountsModule],
  controllers: [NasaController],
  providers: [NasaService, ObservatoryService],
})
export class NasaModule {}
