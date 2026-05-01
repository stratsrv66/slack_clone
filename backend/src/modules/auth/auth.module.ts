import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

import { AppConfig } from '../../config/configuration';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { WorkspaceContextGuard } from './guards/workspace-context.guard';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cs: ConfigService<AppConfig, true>) => ({
        secret: cs.get('jwt.accessSecret', { infer: true }),
        signOptions: { expiresIn: cs.get('jwt.accessExpiresIn', { infer: true }) },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, WorkspaceContextGuard],
  exports: [AuthService, JwtStrategy, PassportModule, JwtModule, WorkspaceContextGuard],
})
export class AuthModule {}
