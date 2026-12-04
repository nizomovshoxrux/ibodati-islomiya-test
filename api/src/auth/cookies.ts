import type { CookieOptions, Request, Response } from 'express'

export const REFRESH_PATH = '/api/v1/auth'
export const refreshCookieName = (secure: boolean) => (secure ? '__Secure-qollanma_rt' : 'qollanma_rt')

const base = (secure: boolean): CookieOptions => ({ httpOnly: true, secure, sameSite: 'strict', path: REFRESH_PATH })

export function setRefreshCookie(res: Response, token: string, secure: boolean, maxAgeMs: number) {
  res.cookie(refreshCookieName(secure), token, { ...base(secure), maxAge: maxAgeMs })
}
export function clearRefreshCookie(res: Response, secure: boolean) {
  res.clearCookie(refreshCookieName(secure), base(secure))
}
export function readRefreshCookie(req: Request, secure: boolean): string | undefined {
  const v = (req as Request & { cookies?: Record<string, string> }).cookies?.[refreshCookieName(secure)]
  return typeof v === 'string' ? v : undefined
}
