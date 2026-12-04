import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { UsersService } from '../users/users.service.js'
import { AuthController, MeController } from './auth.controller.js'
import { AuthService } from './auth.service.js'
import { JwtAuthGuard } from './jwt-auth.guard.js'
import { PasswordService } from './password.service.js'
import { RefreshTokensService } from './refresh-tokens.service.js'
import { TokensService } from './tokens.service.js'

@Module({
  controllers: [AuthController, MeController],
  providers: [UsersService, PasswordService, TokensService, RefreshTokensService, AuthService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
  exports: [UsersService, TokensService, RefreshTokensService],
})
export class AuthModule {}
