import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common'

export const IS_PUBLIC = 'isPublic'
/** Autentifikatsiyasiz ochiq endpoint (standart — hammasi yopiq). */
export const Public = () => SetMetadata(IS_PUBLIC, true)

export interface AuthUser {
  id: string
  email: string
  displayName: string
}

/** `req.user` (JwtAuthGuard qo‘ygan) yoki uning maydoni. */
export const CurrentUser = createParamDecorator((field: keyof AuthUser | undefined, ctx: ExecutionContext) => {
  const user = ctx.switchToHttp().getRequest().user as AuthUser | undefined
  return field ? user?.[field] : user
})
