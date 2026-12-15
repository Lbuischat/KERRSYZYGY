import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { jwtSettings } from '../../core/test-environment';
import { JwtAuthGuard } from '../../core/security/jwt-auth.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const { secret, issuer, audience } = jwtSettings(configService);
        return {
          secret,
          signOptions: { expiresIn: '1h', algorithm: 'HS256', ...(issuer ? { issuer, audience } : {}) },
          verifyOptions: issuer ? { issuer, audience } : {},
        };
      },
    }),
  ],
  providers: [JwtAuthGuard, { provide: APP_GUARD, useExisting: JwtAuthGuard }],
  exports: [JwtModule, JwtAuthGuard],
})
export class AuthModule {}
