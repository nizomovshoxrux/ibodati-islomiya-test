import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
import { AuthUser, CurrentUser, Public } from '../common/decorators.js'
import { ENV, Env } from '../config/env.js'
import { toPublicUser, UsersService } from '../users/users.service.js'
import { ChangePassword, ChangePasswordSchema, DeleteMe, DeleteMeSchema, Login, LoginSchema, Register, RegisterSchema, UpdateMe, UpdateMeSchema } from './auth.schemas.js'
import { AuthService } from './auth.service.js'
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './cookies.js'
import { RefreshTokensService } from './refresh-tokens.service.js'

const MINUTE = 60_000

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly refresh: RefreshTokensService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  @Post('register')
  async register(@Body({ schema: RegisterSchema }) dto: Register, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.register(dto, req.get('user-agent'))
    setRefreshCookie(res, s.refreshToken, this.env.COOKIE_SECURE, this.refresh.maxAgeMs)
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user }
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: MINUTE } })
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: LoginSchema }) dto: Login, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.login(dto, req.get('user-agent'))
    setRefreshCookie(res, s.refreshToken, this.env.COOKIE_SECURE, this.refresh.maxAgeMs)
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user }
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  @Post('refresh')
  @HttpCode(200)
  async refreshSession(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const s = await this.auth.refreshSession(readRefreshCookie(req, this.env.COOKIE_SECURE), req.get('user-agent'))
      setRefreshCookie(res, s.refreshToken, this.env.COOKIE_SECURE, this.refresh.maxAgeMs)
      return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user }
    } catch (e) {
      clearRefreshCookie(res, this.env.COOKIE_SECURE)
      throw e
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(readRefreshCookie(req, this.env.COOKIE_SECURE))
    clearRefreshCookie(res, this.env.COOKIE_SECURE)
  }

  @Post('logout-all')
  @HttpCode(204)
  async logoutAll(@CurrentUser('id') userId: string, @Res({ passthrough: true }) res: Response) {
    await this.auth.logoutAll(userId)
    clearRefreshCookie(res, this.env.COOKIE_SECURE)
  }

  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  @Post('password')
  @HttpCode(200)
  async changePassword(@CurrentUser('id') userId: string, @Body({ schema: ChangePasswordSchema }) dto: ChangePassword, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const s = await this.auth.changePassword(userId, dto, req.get('user-agent'))
    setRefreshCookie(res, s.refreshToken, this.env.COOKIE_SECURE, this.refresh.maxAgeMs)
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user }
  }
}

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService, private readonly auth: AuthService, @Inject(ENV) private readonly env: Env) {}

  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.users.findById(user.id)
    return toPublicUser(u!)
  }

  @Patch()
  async update(@CurrentUser('id') id: string, @Body({ schema: UpdateMeSchema }) dto: UpdateMe) {
    return toPublicUser((await this.users.update(id, dto))!)
  }

  /** Hisobni va barcha ma’lumotlarni o‘chirish (parol bilan tasdiqlanadi). */
  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser('id') id: string, @Body({ schema: DeleteMeSchema }) dto: DeleteMe, @Res({ passthrough: true }) res: Response) {
    await this.auth.verifyPasswordFor(id, dto.password)
    await this.users.delete(id)
    clearRefreshCookie(res, this.env.COOKIE_SECURE)
  }
}
