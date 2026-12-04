import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { DB, Db } from '../db/db.module.js'
import { toPublicUser, UsersService } from '../users/users.service.js'
import { ChangePassword, Login, Register } from './auth.schemas.js'
import { passwordProblems, PasswordService } from './password.service.js'
import { RefreshTokensService } from './refresh-tokens.service.js'
import { TokensService } from './tokens.service.js'

const INVALID = () => new UnauthorizedException({ message: 'E-pochta yoki parol noto‘g‘ri', code: 'invalid_credentials' })

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokensService,
    private readonly refresh: RefreshTokensService,
  ) {}

  async register(dto: Register, userAgent?: string) {
    const problems = passwordProblems(dto.password, dto)
    if (problems.length) throw new BadRequestException({ message: problems, code: 'weak_password' })
    const user = await this.users.create({ email: dto.email, displayName: dto.displayName, passwordHash: await this.passwords.hash(dto.password) })
    return this.session(user, userAgent)
  }

  async login(dto: Login, userAgent?: string) {
    const user = await this.users.findByEmail(dto.email)
    const ok = await this.passwords.verify(user?.passwordHash, dto.password)   // foydalanuvchi bo‘lmasa ham — soxta xesh bilan
    if (!user || !ok) throw INVALID()
    const patch: Parameters<UsersService['update']>[1] = { lastLoginAt: new Date() }
    if (this.passwords.needsRehash(user.passwordHash)) patch.passwordHash = await this.passwords.hash(dto.password)
    await this.users.update(user.id, patch)
    return this.session(user, userAgent)
  }

  async refreshSession(rawRefresh: string | undefined, userAgent?: string) {
    const { userId, token } = await this.refresh.rotate(rawRefresh, userAgent)
    const user = await this.users.findById(userId)
    if (!user) throw new UnauthorizedException({ message: 'Sessiya yaroqsiz', code: 'session_unknown' })
    return { refreshToken: token, ...(await this.accessFor(user)) }
  }

  logout(rawRefresh: string | undefined) {
    return this.refresh.revokeFamilyOf(rawRefresh)
  }

  /** Hamma qurilmalardan chiqish: access token’lar (ver) va refresh oilalari bekor. */
  async logoutAll(userId: string) {
    await this.db.transaction(async tx => {
      await this.users.bumpTokenVersion(userId, tx)
      await this.refresh.revokeAllForUser(userId, tx)
    })
  }

  async changePassword(userId: string, dto: ChangePassword, userAgent?: string) {
    const user = await this.users.findById(userId)
    if (!user || !(await this.passwords.verify(user.passwordHash, dto.currentPassword))) throw INVALID()
    const problems = passwordProblems(dto.newPassword, user)
    if (problems.length) throw new BadRequestException({ message: problems, code: 'weak_password' })
    await this.users.update(userId, { passwordHash: await this.passwords.hash(dto.newPassword) })
    await this.logoutAll(userId)                                  // eski sessiyalar yopiladi, joriysi yangidan
    const fresh = await this.users.findById(userId)
    return this.session(fresh!, userAgent)
  }

  async verifyPasswordFor(userId: string, password: string) {
    const user = await this.users.findById(userId)
    if (!user || !(await this.passwords.verify(user.passwordHash, password))) throw INVALID()
  }

  private async session(user: NonNullable<Awaited<ReturnType<UsersService['findById']>>>, userAgent?: string) {
    const refreshToken = await this.refresh.issue(user.id, userAgent)
    return { refreshToken, ...(await this.accessFor(user)) }
  }

  private async accessFor(user: NonNullable<Awaited<ReturnType<UsersService['findById']>>>) {
    return { accessToken: await this.tokens.signAccess(user.id, user.tokenVersion), expiresIn: this.tokens.accessTtlSec, user: toPublicUser(user) }
  }
}
