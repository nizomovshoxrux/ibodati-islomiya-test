import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common'
import type { Request, Response } from 'express'

const TITLES: Record<number, string> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed',
  409: 'Conflict', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity',
  429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable',
}

/** Barcha xatolar — RFC 9457 `application/problem+json`; 5xx tafsilotlari faqat logda. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter')

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp()
    const req = http.getRequest<Request & { id?: string }>()
    const res = http.getResponse<Response>()
    if (res.headersSent) return

    let status = 500
    let detail = 'Kutilmagan xato. Keyinroq qayta urinib ko‘ring.'
    let code: string | undefined
    let errors: string[] | undefined

    if (exception instanceof HttpException) {
      status = exception.getStatus()
      const body = exception.getResponse() as string | { message?: unknown; code?: string; error?: string }
      const msg = typeof body === 'string' ? body : body?.message
      if (Array.isArray(msg)) { errors = msg.map(String); detail = 'So‘rov ma’lumotlari noto‘g‘ri' }
      else if (typeof msg === 'string') detail = msg
      if (typeof body === 'object' && body && typeof body.code === 'string') code = body.code
      const cause = (exception as { cause?: unknown }).cause
      if (cause instanceof SyntaxError || isBodyParserError(cause)) {
        detail = status === 413 ? 'So‘rov hajmi juda katta' : status === 415 ? 'Kodlash qo‘llab-quvvatlanmaydi' : 'JSON formati noto‘g‘ri'
      }
    } else if (isBodyParserError(exception)) {
      status = exception.status
      detail = status === 413 ? 'So‘rov hajmi juda katta' : 'JSON formati noto‘g‘ri'
    }

    if (status >= 500) this.logger.error({ err: exception, reqId: req.id }, 'Kutilmagan xato')

    res.status(status).type('application/problem+json').json({
      type: 'about:blank',
      title: TITLES[status] ?? 'Error',
      status,
      detail,
      ...(code && { code }),
      ...(errors && { errors }),
      instance: req.originalUrl?.split('?')[0],
      ...(req.id && { requestId: String(req.id) }),
    })
  }
}

function isBodyParserError(e: unknown): e is { status: number; type: string } {
  return !!e && typeof e === 'object' && 'type' in e && 'status' in e && typeof (e as any).status === 'number'
    && ['entity.parse.failed', 'entity.too.large', 'encoding.unsupported'].includes((e as any).type)
}
