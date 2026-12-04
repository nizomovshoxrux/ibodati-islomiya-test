import { Inject, Injectable } from '@nestjs/common'
import { jwtVerify, SignJWT } from 'jose'
import { ENV, Env } from '../config/env.js'

export const ISSUER = 'qollanma'
export const AUDIENCE = 'qollanma-api'

export interface AccessClaims { sub: string; ver: number }

@Injectable()
export class TokensService {
  private readonly key: Uint8Array
  readonly accessTtlSec: number

  constructor(@Inject(ENV) env: Env) {
    this.key = new TextEncoder().encode(env.JWT_SECRET)
    this.accessTtlSec = env.ACCESS_TOKEN_TTL_MIN * 60
  }

  signAccess(userId: string, tokenVersion: number) {
    return new SignJWT({ ver: tokenVersion })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTtlSec}s`)
      .sign(this.key)
  }

  /** Yaroqsiz bo‘lsa — null (sababini chaqiruvchiga oshkor qilmaymiz). */
  async verifyAccess(token: string): Promise<AccessClaims | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE, clockTolerance: 5 })
      if (typeof payload.sub !== 'string' || typeof payload.ver !== 'number') return null
      return { sub: payload.sub, ver: payload.ver }
    } catch {
      return null
    }
  }
}
