import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC } from '../common/decorators.js'
import { UsersService } from '../users/users.service.js'
import { TokensService } from './tokens.service.js'

/** Global guard: hammasi yopiq, `@Public()` — ochiq. Ochiq yo‘lda yaroqli token bo‘lsa ham `req.user` qo‘yiladi. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly tokens: TokensService, private readonly users: UsersService) {}

  async canActivate(ctx: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])
    const req = ctx.switchToHttp().getRequest()
    const header: string | undefined = req.headers?.authorization
    const token = header?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1]
    const user = token ? await this.resolve(token) : null
    if (user) req.user = user
    if (isPublic) return true
    if (!user) {
      throw new UnauthorizedException({ message: token ? 'Token yaroqsiz yoki muddati tugagan' : 'Avval tizimga kiring', code: token ? 'token_invalid' : 'auth_required' })
    }
    return true
  }

  private async resolve(token: string) {
    const claims = await this.tokens.verifyAccess(token)
    if (!claims) return null
    const user = await this.users.findById(claims.sub)
    if (!user || user.tokenVersion !== claims.ver) return null      // “hamma qurilmalardan chiqish” yoki o‘chirilgan hisob
    return { id: user.id, email: user.email, displayName: user.displayName }
  }
}
