---
num: 6
title: So‘rov hayot sikli: middleware, guard, pipe, interceptor va filter
short: So‘rov sikli
en: Request lifecycle
zone: teal
zonename: Framework
roadmap: 7-hafta
time: 10–12 soat
versions: NestJS 12 · RxJS 7 · Zod 4 · class-validator 0.14
lead: 5-bobda ilova tuzilmasini qurdik; bu bob so‘rov shu tuzilmadan qanday o‘tishini ko‘rsatadi. Express’da hammasi middleware edi; Nest esa vazifalarni ajratadi — kirishni tekshirish guard’da, kiritmani o‘girish va validatsiya pipe’da, javobni o‘rash va vaqt o‘lchash interceptor’da, xatoni HTTP javobga aylantirish filter’da. Har birining aniq joyi va tartibi bor; ularni to‘g‘ri tanlash — Nest’da toza va xavfsiz API yozishning asosi.
---

## So‘rov qayerdan o‘tadi

::: fig NestJS so‘rov hayot sikli: har bosqich bitta savolga javob beradi
<!--dg:nest_pipeline-->
:::

| Qurilma | Savol | Nimani ko‘radi | Natija | Tipik ishlatish |
|---|---|---|---|---|
| **Middleware** | So‘rovga umumiy ishlov kerakmi? | `req`, `res`, `next` (qaysi handler’ligini bilmaydi) | `next()` yoki javob | Log, CORS, request id, `helmet`, cookie parser |
| **Guard** | Bu so‘rov **o‘tishi mumkinmi**? | `ExecutionContext` — handler, klass, metadata | `true` / `false` (403) / xato | Autentifikatsiya, rollar, egalik, feature flag |
| **Interceptor** | Handler atrofida nima qilinadi? | Kontekst + natija oqimi (Observable) | O‘zgargan natija yoki xato | Vaqt o‘lchash, javobni o‘rash, kesh, timeout, serializatsiya |
| **Pipe** | Kiritma **to‘g‘rimi** va kerakli turdami? | Bitta parametr qiymati + metadata | O‘girilgan qiymat yoki 400 | Validatsiya, `ParseIntPipe`, standart qiymat |
| **Exception filter** | Xato qanday **HTTP javobga** aylanadi? | Xato + `ArgumentsHost` | Javob | RFC 9457 problem, log, xato kodlari |

**Tartib (yodlab oling):** middleware → guard’lar → interceptor’lar (oldin) → pipe’lar → handler → interceptor’lar (keyin) → filter (xato bo‘lsa). Har tur ichida: **global → controller → metod**; pipe’lar oxirida parametr darajasida. Filter’lar teskari: **eng yaqini** (metod) birinchi tekshiriladi va faqat **bittasi** xatoni ushlaydi.

## ExecutionContext va ArgumentsHost

::: api ExecutionContext ¦ @nestjs/common
Guard va interceptor’ga beriladigan kontekst: qaysi transport (HTTP, WebSocket, RPC), qaysi klass va metod ishlayapti. `ArgumentsHost` ning kengaytmasi (filter’lar `ArgumentsHost` oladi).

| Metod | Qaytaradi |
|---|---|
| `switchToHttp().getRequest()` / `.getResponse()` | Express (yoki Fastify) `req` / `res` |
| `getHandler()` | Chaqiriladigan metod (funksiya) — metodga yozilgan metadata shu yerda |
| `getClass()` | Controller klassi — klassga yozilgan metadata shu yerda |
| `getType()` | `'http'`, `'ws'`, `'rpc'` |

```ts
canActivate(ctx: ExecutionContext) {
  const req = ctx.switchToHttp().getRequest<Request>()
  const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, [ctx.getHandler(), ctx.getClass()])
  ...
}
```

**Nega muhim:** middleware qaysi handler ishlashini bilmaydi; guard va interceptor esa biladi — shuning uchun `@Roles('admin')` kabi metadata’ga qarab qaror qila oladi.
:::

## Middleware

::: api NestMiddleware va configure(consumer) ¦ @nestjs/common
Express middleware’ining Nest’dagi shakli: klass (`use(req, res, next)`, DI bilan) yoki oddiy funksiya. Modulda `configure()` orqali yo‘llarga bog‘lanadi.

```ts
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const id = req.get('X-Request-Id') ?? crypto.randomUUID()
    req.id = id
    res.set('X-Request-Id', id)
    next()
  }
}

@Module({ ... })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*splat')          // Express 5 yo‘l sintaksisi (Nest 11+)
    consumer.apply(AuditMiddleware).exclude({ path: 'health', method: RequestMethod.GET }).forRoutes(TasksController)
  }
}
// global, DI’siz: app.use(helmet())
```

**Qachon:** handler’ni bilish shart bo‘lmagan umumiy ishlar — request id, log, `helmet`, `cookie-parser`, body hajmi. **Qachon emas:** ruxsat tekshiruvi (guard), javobni o‘zgartirish (interceptor), validatsiya (pipe).

**Tipik xato:** Nest 11+ da eski `forRoutes('*')` yozuvi — Express 5 da nomsiz wildcard yo‘q, `'*splat'` yoki `'{*splat}'` (ildizni ham qamrash uchun) yoziladi.
:::

## Guard’lar

::: api CanActivate va @UseGuards() ¦ @nestjs/common
`canActivate(ctx)` — `true` bo‘lsa so‘rov davom etadi, `false` bo‘lsa Nest `ForbiddenException` (403) tashlaydi. Boshqa status kerak bo‘lsa (401) — xatoni o‘zingiz tashlaysiz. `async` bo‘lishi mumkin.

```ts
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly tokens: TokenService, private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true
    const req = ctx.switchToHttp().getRequest()
    const token = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (!token) throw new UnauthorizedException()
    req.user = await this.tokens.verifyAccess(token)        // yaroqsiz bo‘lsa — 401 (8-bob)
    return true
  }
}

@UseGuards(JwtAuthGuard, RolesGuard)                        // klass yoki metod darajasida; tartib — chapdan o‘ngga
@Controller('admin/users') export class AdminUsersController {}
```

**Qachon:** “bu so‘rov handler’gacha yetishi mumkinmi?” — autentifikatsiya, rol, obuna rejasi, feature flag. **Qachon emas:** obyekt darajasidagi egalik tekshiruvi ko‘pincha servisda qilinadi (resursni bazadan o‘qish kerak bo‘ladi) — 9-bob.

**Tipik xato:** 401 va 403 ni aralashtirish: token yo‘q yoki yaroqsiz — `401 Unauthorized`; foydalanuvchi ma’lum, lekin huquqi yo‘q — `403 Forbidden`.
:::

### Metadata: `@Roles()`, `@Public()` va Reflector

Guard qaysi handler uchun nima talab qilinishini **metadata**’dan o‘qiydi. Metadata dekorator orqali yoziladi, `Reflector` orqali o‘qiladi.

::: api Reflector.createDecorator() / SetMetadata() / getAllAndOverride() ¦ @nestjs/core
`Reflector.createDecorator<T>()` — tiplangan dekorator va kalitni birga yaratadi. `SetMetadata(key, value)` — eski, satr kalitli usul. O‘qish: `get` (bitta nishon), `getAllAndOverride` (birinchi topilgani — metod klassdan ustun), `getAllAndMerge` (massiv/obyektlarni birlashtiradi).

```ts
export const Roles = Reflector.createDecorator<Role[]>()
export const IS_PUBLIC = 'isPublic'
export const Public = () => SetMetadata(IS_PUBLIC, true)

@Roles(['member', 'admin'])
@Controller('tasks')
export class TasksController {
  @Public() @Get('stats/public') publicStats() {}
  @Roles(['admin']) @Delete(':id/purge') purge() {}       // metod qiymati klassnikini bekor qiladi
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride(Roles, [ctx.getHandler(), ctx.getClass()])
    if (!roles?.length) return true
    const user = ctx.switchToHttp().getRequest().user
    return roles.some(r => user?.roles?.includes(r))
  }
}
```

**Qachon:** deklarativ talablar: rollar, `@Public()`, `@RequirePlan('pro')`, `@Throttle(...)`. **Tipik xato:** `getAllAndOverride` da nishonlar tartibini almashtirish (`[getClass(), getHandler()]`) — klass qiymati metodnikidan ustun bo‘lib qoladi.
:::

::: tip “Hammasi yopiq, keraklisi ochiq”
Guard’ni har controller’ga qo‘lda qo‘shish o‘rniga **global** ro‘yxatdan o‘tkazing va ochiq yo‘llarni `@Public()` bilan belgilang. Yangi endpoint qo‘shilganda himoya unutilmaydi — xavfsiz standart (secure by default). Global guard `APP_GUARD` provider’i orqali ulanadi, shunda u DI’dan foydalana oladi (pastda).
:::

## Pipe’lar va validatsiya

::: api PipeTransform ¦ @nestjs/common
`transform(value, metadata)` — bitta parametr qiymatini oladi, o‘girilganini qaytaradi yoki xato tashlaydi. `metadata: ArgumentMetadata` — `type` (`'body' | 'query' | 'param' | 'custom'`), `metatype` (TS tipi klassi), `data` (dekoratorga berilgan kalit, masalan `'id'`).

```ts
@Injectable()
export class ParseTaskIdPipe implements PipeTransform<string, string> {
  transform(value: string) {
    if (!/^t_[0-9a-z]{10}$/.test(value)) throw new BadRequestException('Vazifa ID formati noto‘g‘ri')
    return value
  }
}

@Get(':id') get(@Param('id', ParseTaskIdPipe) id: string) {}
```

**Qachon:** “handler qiymatni faqat to‘g‘ri va kerakli turda olsin”. Pipe biznes qoidani tekshirmaydi (masalan, “loyiha arxivlangan”) — bu servisda.
:::

::: api Ichki pipe’lar: ParseIntPipe, ParseUUIDPipe, ParseEnumPipe, DefaultValuePipe… ¦ @nestjs/common
Tayyor o‘giruvchilar; xato bo‘lsa 400 (`errorHttpStatusCode` bilan o‘zgaradi).

| Pipe | Nima qiladi |
|---|---|
| `ParseIntPipe`, `ParseFloatPipe`, `ParseBoolPipe` | Satrni songa/mantiqiyga o‘giradi |
| `ParseUUIDPipe({ version: '7' })` | UUID formatini tekshiradi |
| `ParseEnumPipe(Status)` | Qiymat ruxsat etilganlar ichidami |
| `ParseArrayPipe({ items: Number, separator: ',' })` | `?ids=1,2,3` → `[1, 2, 3]` |
| `ParseDatePipe` | Satrni `Date` ga (Nest 11+) |
| `DefaultValuePipe(20)` | `undefined` bo‘lsa standart qiymat — boshqa pipe’dan **oldin** yoziladi |
| `ParseFilePipe` | Yuklangan fayl hajmi va turini tekshiradi |

```ts
@Get()
list(
  @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  @Query('status', new ParseEnumPipe(TaskStatus, { optional: true })) status?: TaskStatus,
) {}
```
:::

Butun body yoki query’ni tekshirish uchun **validatsiya pipe’i** kerak. NestJS 12 da ikki yo‘l bor.

::: api StandardSchemaValidationPipe va @Body({ schema }) ¦ @nestjs/common
NestJS 12 dagi yangi usul: parametrga Standard Schema sxemasi (Zod 4, Valibot, ArkType) biriktiriladi, pipe uni tekshiradi va sxema **natijasini** (tozalangan, o‘girilgan, standart qiymatli) handler’ga beradi. Pipe faqat sxemasi bor parametrlarni tekshiradi, shuning uchun uni global ulash xavfsiz.

| Variant | Standart | Ma’nosi |
|---|---|---|
| `transform` | `true` | Sxema chiqishini uzatish; `false` — asl kiritmani |
| `errorHttpStatusCode` | `400` | Xato status kodi |
| `exceptionFactory` | — | `issues` dan o‘z xatongizni yasash (masalan, 422 + problem) |
| `validateCustomDecorators` | `false` | `createParamDecorator` parametrlarini ham tekshirish |

```ts
// main.ts
app.useGlobalPipes(new StandardSchemaValidationPipe())

// dto/create-task.schema.ts
export const CreateTaskSchema = z.strictObject({         // noma’lum maydon — xato (mass assignment’ga qarshi)
  title: z.string().trim().min(1).max(200),
  priority: z.coerce.number().int().min(1).max(3).default(2),
  dueDate: z.iso.date().optional(),
})
export type CreateTask = z.infer<typeof CreateTaskSchema>

// controller
@Post()
create(@Body({ schema: CreateTaskSchema }) dto: CreateTask) {}
@Get()
list(@Query({ schema: ListQuerySchema }) q: ListQuery) {}
```

Xato javobi (standart): `400`, `{ "statusCode": 400, "error": "Bad Request", "message": ["title: Too small: expected string to have >=1 characters"] }` — har xabar oldida maydon yo‘li.

**Noma’lum maydonlar** sxemaga bog‘liq: `z.object` — tashlab yuboradi, `z.strictObject` — rad etadi, `z.looseObject` — qoldiradi.

**Qachon:** yangi loyihalar, frontend bilan sxemani bo‘lishish (1-tomdagi Zod), bitta manbadan tip + validatsiya + OpenAPI (7-bob).
:::

::: api ValidationPipe + class-validator DTO ¦ @nestjs/common
Klassik usul: DTO klassi `class-validator` dekoratorlari bilan, `ValidationPipe` uni `class-transformer` orqali nusxaga aylantirib tekshiradi. Mavjud loyihalarning ko‘pchiligi va hujjatlardagi misollar shu usulda.

```ts
export class CreateTaskDto {
  @IsString() @Length(1, 200) title!: string
  @IsOptional() @IsInt() @Min(1) @Max(3) priority?: number
}

app.useGlobalPipes(new ValidationPipe({
  whitelist: true,              // dekoratorsiz maydonlarni olib tashlash
  forbidNonWhitelisted: true,   // …yoki ular bo‘lsa 400 (whitelist bilan birga)
  transform: true,              // DTO nusxasi va primitiv tur o‘girish
}))
```

**Muhim sozlamalar:** `whitelist` va `forbidNonWhitelisted` — mass assignment himoyasi; `transform` — `@Param('id') id: number` haqiqiy songa aylanadi; `disableErrorMessages` — production’da batafsil xabarlarni yashirish; `exceptionFactory` — o‘z xato formatingiz.

**Tipik xato:** `@IsOptional()` `null` ni ham o‘tkazib yuboradi — maydon “yo‘q yoki qiymatli” bo‘lishi kerak bo‘lsa, `null` ni alohida taqiqlang.
:::

| | Standard Schema (Zod) | class-validator DTO |
|---|---|---|
| Tip | Sxemadan chiqariladi (`z.infer`) | Klass — tip va validatsiya bitta joyda |
| Frontend bilan bo‘lishish | Oson (bitta paket) | Qiyin (dekoratorlar, reflect-metadata) |
| Murakkab qoidalar | `refine`, `superRefine`, `transform` | Maxsus validator klasslari |
| OpenAPI | `z.toJSONSchema()` / zod-openapi (7-bob) | `@nestjs/swagger` plagini |
| Qachon | Yangi loyiha, TaskFlow | Mavjud kod, jamoa tajribasi |

Bu qo‘llanmada TaskFlow uchun **Zod + StandardSchemaValidationPipe** ishlatiladi; `class-validator` ni o‘qib tushunish uchun bilish shart.

## Interceptor’lar

::: fig Interceptor handler’ni o‘raydi: oldin — oddiy kod, keyin — natija oqimi ustida operatorlar
<!--dg:nest_rx-->
:::

::: api NestInterceptor: intercept(context, next) ¦ @nestjs/common
`next.handle()` handler’ni ishga tushiradi va natijani **Observable** sifatida qaytaradi. Undan oldingi kod — so‘rovgacha, RxJS operatorlari — javobdan keyin. `next.handle()` chaqirilmasa, handler umuman ishlamaydi (kesh).

```ts
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const t0 = performance.now()
    const { method, url } = ctx.switchToHttp().getRequest()
    return next.handle().pipe(
      tap({
        next: () => this.logger.log({ method, url, ms: Math.round(performance.now() - t0) }),
        error: err => this.logger.warn({ method, url, ms: Math.round(performance.now() - t0), err: err.name }),
      }),
    )
  }
}

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      timeout(5_000),
      catchError(err => throwError(() => err instanceof TimeoutError ? new RequestTimeoutException() : err)),
    )
  }
}
```

| RxJS operatori | Interceptor’da |
|---|---|
| `map(fn)` | Natijani o‘zgartirish (`{ data }` konverti, maydonlarni olib tashlash) |
| `tap(fn)` | Yon ta’sir: log, metrika — natija o‘zgarmaydi |
| `catchError(fn)` | Xatoni boshqasiga aylantirish yoki zaxira qiymat |
| `timeout(ms)` | Juda uzoq ishlovni to‘xtatish |
| `of(value)` | `next.handle()` o‘rniga tayyor qiymat (keshdan) |

**Qachon:** handler’ga tegmasdan uning **atrofida** ishlash — vaqt, javob shakli, kesh, timeout, serializatsiya (`ClassSerializerInterceptor`). **Qachon emas:** ruxsat (guard), kiritma validatsiyasi (pipe), xato formatlash (filter) — interceptor ham qila oladi, lekin mas’uliyatlar aralashadi.
:::

## Exception filter’lar

Nest’da xato tashlansa (istalgan qatlamda), u **exception filter**ga yetadi. Standart filter `HttpException` ni uning status va javobiga aylantiradi, boshqa har qanday xatoni — `500 Internal Server Error` ga (ichki xabarni oshkor qilmasdan).

::: api HttpException va ichki xatolar ¦ @nestjs/common
`new HttpException(response, status, options?)` — `response` satr yoki obyekt, `options.cause` — asl xato (log uchun), `options.description`.

| Klass | Status |
|---|---|
| `BadRequestException` | 400 |
| `UnauthorizedException` | 401 |
| `ForbiddenException` | 403 |
| `NotFoundException` | 404 |
| `ConflictException` | 409 |
| `PreconditionFailedException` | 412 |
| `UnprocessableEntityException` | 422 |
| `RequestTimeoutException` | 408 |
| `InternalServerErrorException` | 500 |

```ts
const task = await this.repo.findById(id)
if (!task) throw new NotFoundException(`Vazifa ${id} topilmadi`)
// standart javob: { "statusCode": 404, "message": "Vazifa t_1 topilmadi", "error": "Not Found" }
```

**Qachon:** servis va controller’da kutilgan xatolar uchun. **Tipik xato:** `throw new Error('Not found')` — u 500 bo‘lib chiqadi; HTTP ma’noli xatolar uchun Nest klasslari yoki o‘z domen xatolaringiz + filter.
:::

::: api ExceptionFilter va @Catch() ¦ @nestjs/common
`@Catch(Tur1, Tur2)` — qaysi xatolarni ushlash (bo‘sh — hammasini). `catch(exception, host)` javobni o‘zi yuboradi.

```ts
@Catch()
export class ProblemFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const req = ctx.getRequest<Request>(), res = ctx.getResponse<Response>()
    const status = exception instanceof HttpException ? exception.getStatus() : 500
    if (status >= 500) this.logger.error({ err: exception, requestId: req.id })
    const body = exception instanceof HttpException ? exception.getResponse() : null
    const message = typeof body === 'string' ? body : (body as any)?.message
    res.status(status).type('application/problem+json').json({
      type: 'about:blank',
      title: STATUS_TEXT[status] ?? 'Error',
      status,
      detail: status >= 500 ? 'Kutilmagan xato' : Array.isArray(message) ? 'Validatsiya xatosi' : message,
      ...(Array.isArray(message) && { errors: message }),
      instance: req.originalUrl,
      requestId: req.id,
    })
  }
}
```

**Domen xatolarini xaritalash:** servis `TaskNotFoundError`, `VersionConflictError` kabi o‘z xatolarini tashlaydi (HTTP’ni bilmaydi), filter ularni 404/409 ga aylantiradi — servis CLI yoki worker’da ham qayta ishlatiladi (11-bob). Baza xatolari ham shu yerda: noyoblik buzilishi (`P2002` — Prisma, 3-tom) → `409`.

**Tipik xato:** filter’da `exception.message` ni 500 javobga qo‘yish — SQL, fayl yo‘li yoki ichki manzillar sizadi (OWASP API8).
:::

## Maxsus dekoratorlar

::: api createParamDecorator() / applyDecorators() ¦ @nestjs/common
`createParamDecorator((data, ctx) => qiymat)` — o‘z parametr dekoratoringiz (`@CurrentUser()`). `applyDecorators(...)` — bir nechta dekoratorni bittaga birlashtirish.

```ts
export const CurrentUser = createParamDecorator((field: keyof User | undefined, ctx: ExecutionContext) => {
  const user = ctx.switchToHttp().getRequest().user
  return field ? user?.[field] : user
})

export function Auth(...roles: Role[]) {
  return applyDecorators(Roles(roles), ApiBearerAuth(), ApiForbiddenResponse({ description: 'Ruxsat yo‘q' }))
}

@Auth('admin')
@Get('audit')
audit(@CurrentUser('id') userId: string) {}
```

**Qachon:** `req.user` ni har handler’da `@Req()` orqali olish o‘rniga; takrorlanuvchi dekorator to‘plamlari uchun. Maxsus dekorator parametrini validatsiya qilish uchun pipe’da `validateCustomDecorators: true` kerak.
:::

## Bog‘lash darajalari va global ro‘yxat

| Daraja | Qanday | DI bormi |
|---|---|---|
| Metod | `@UseGuards(X)` / `@UsePipes` / `@UseInterceptors` / `@UseFilters` metod ustida | Klass berilsa — ha |
| Controller | Xuddi shu dekoratorlar klass ustida | Ha |
| Global (`main.ts`) | `app.useGlobalGuards(new X())` va h.k. | **Yo‘q** — `new` bilan o‘zingiz yaratasiz |
| Global (modul) | `{ provide: APP_GUARD, useClass: X }` (`APP_PIPE`, `APP_INTERCEPTOR`, `APP_FILTER`) | **Ha** — tavsiya etiladi |

```ts
@Module({
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },          // tartib: ro‘yxatdagi tartib
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: TimingInterceptor },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
```

Dekoratorga klass bering (`@UseGuards(RolesGuard)`), nusxa emas (`new RolesGuard()`) — shunda Nest uni DI bilan yaratadi va qayta ishlatadi.

::: rare
- **`ClassSerializerInterceptor`** + `@Exclude()` / `@Expose()` — entity’dan maxfiy maydonlarni (parol xeshi) avtomatik olib tashlash; Zod bilan esa javob sxemasi orqali (7-bob). [Hujjat](https://docs.nestjs.com/techniques/serialization)
- **`CacheInterceptor`** (`@nestjs/cache-manager`) — GET javoblarini keshlash; 3-tomda Redis bilan. [Hujjat](https://docs.nestjs.com/techniques/caching)
- **`@nestjs/throttler`** — rate limit guard’i; 10-bobda. [Hujjat](https://docs.nestjs.com/security/rate-limiting)
- **`BaseExceptionFilter`** — standart filter’ni kengaytirish (`super.catch()`). [Hujjat](https://docs.nestjs.com/exception-filters#inheritance)
- **`nestjs-cls`** — `AsyncLocalStorage` asosidagi so‘rov konteksti (request id, tenant) — request scope’siz. [GitHub](https://github.com/Papooch/nestjs-cls)
- **`RouterModule`** — modul bo‘yicha yo‘l prefikslari (`/admin/...`). [Hujjat](https://docs.nestjs.com/recipes/router-module)
- **`@Sse()`** — Server-Sent Events endpoint’i (Observable qaytaradi). [Hujjat](https://docs.nestjs.com/techniques/server-sent-events)
:::

## Muqobillar

| Yondashuv | Qanday | Farq |
|---|---|---|
| **Express middleware** (4-bob) | Hammasi bitta mexanizm | Oddiy, lekin auth/validatsiya/xato tartibi qo‘lda; handler metadata’sini bilmaydi |
| **Fastify hook’lari** | `onRequest`, `preValidation`, `preHandler`, `onSend`, `onError` | Hayot sikli bosqichlari bor, JSON Schema validatsiyasi ichida |
| **tRPC / oRPC middleware** | Protsedura atrofida zanjir, kontekst kengayadi | To‘liq tiplangan, RPC uslubi |
| **Hono middleware** | `async (c, next)` piyoz modeli | Yengil, Web standartlari |

## Tipik xatolar

1. **Hammasini middleware’da qilish** — handler metadata’si (`@Roles`, `@Public`) ko‘rinmaydi, Nest’ning xato boshqaruvi to‘liq ishlamaydi.
2. **Validatsiya pipe’i ulanmagan** — DTO faqat tip; mijoz istalgan maydonni yuboradi.
3. **`z.object` bilan mass assignment’ni “to‘xtatdim” deb o‘ylash** — u noma’lum maydonlarni jim tashlaydi (xavfsiz), lekin xatoni ko‘rsatmaydi; qat’iy kontrakt kerak bo‘lsa `z.strictObject`.
4. **`app.useGlobalGuards(new X())`** bilan DI kerak bo‘lgan guard — bog‘liqliklar `undefined`. `APP_GUARD` ishlating.
5. **401 o‘rniga 403** (yoki aksincha).
6. **Interceptor’da `next.handle()` ni unutish** — handler ishlamaydi, so‘rov osiladi yoki bo‘sh javob.
7. **Filter’da ichki xabarni 500 javobga qo‘yish** — ma’lumot sizishi.
8. **`DefaultValuePipe` ni `ParseIntPipe` dan keyin yozish** — `undefined` avval `ParseIntPipe` da xato beradi.
9. **`getAllAndOverride([getClass(), getHandler()])`** — metod darajasidagi qiymat e’tiborsiz qoladi.

## Xavfsizlik

- **Secure by default:** autentifikatsiya guard’i global (`APP_GUARD`), ochiq yo‘llar faqat `@Public()` bilan — yangi endpoint himoyasiz qolmaydi (OWASP API5).
- **Har kiritma sxema orqali:** body, query, params va header’lar; `strictObject` yoki `forbidNonWhitelisted` — mass assignment’ga qarshi (API3).
- **Xato javoblari** — 5xx da umumiy matn, tafsilot faqat logda (`requestId` bilan bog‘lanadi) (API8).
- **Timeout interceptor** va body hajmi chegarasi — resurs iste’moli (API4).
- **Javob sxemasi / serializatsiya** — `passwordHash`, ichki maydonlar javobga tushmasin (API3: ortiqcha ma’lumot oshkor qilish).
- **Guard tartibi:** avval autentifikatsiya, keyin rol; aks holda rol guard’i `req.user` ni topmaydi.

::: new NestJS 11–12
- **Express 5 standart** (Nest 11) — yo‘l sintaksisi: `*splat`, `{*splat}`, `:id?` o‘rniga `{:id}`; middleware `forRoutes` ham shunga bo‘ysunadi.
- **`ParseDatePipe`** (Nest 11) va `ParseFilePipe` takomillashuvlari.
- **`StandardSchemaValidationPipe`** va `@Body({ schema })` / `@Query({ schema })` / `@Param({ schema })` (Nest 12) — Zod, Valibot, ArkType bitta pipe orqali.
- **`ConsoleLogger`** tuzilmali parametrlar va JSON log (Nest 11–12) — interceptor’dagi log’lar to‘g‘ridan-to‘g‘ri log tizimiga tushadi.
- **Nest 12.1** — o‘rnatilgan cookie, CSRF va xavfsizlik header’lari yordamchilari (8, 10-boblar).
:::

## Mashqlar

:::: ex oson | Tartibni ayting
Quyidagi ilovada `GET /tasks/1` so‘rovi kelganda konsolga nima chiqadi? (`LogGuard` `canActivate` da nomini chiqaradi, `LogPipe` — `transform` da, `LogInterceptor` — `next.handle()` dan oldin “oldin”, `tap` da “keyin”.)

```ts
// main.ts
app.use((req, res, next) => { console.log('middleware'); next() })
app.useGlobalGuards(new LogGuard('global guard'))
app.useGlobalInterceptors(new LogInterceptor('global interceptor'))
app.useGlobalPipes(new LogPipe('global pipe'))

@Controller('tasks')
@UseGuards(new LogGuard('controller guard'))
@UseInterceptors(new LogInterceptor('controller interceptor'))
export class TasksController {
  @Get(':id')
  @UseGuards(new LogGuard('method guard'))
  get(@Param('id', new LogPipe('param pipe')) id: string) {
    console.log('handler')
    return { id }
  }
}
```
::: ans
`middleware` → `global guard` → `controller guard` → `method guard` → `global interceptor oldin` → `controller interceptor oldin` → `global pipe` → `param pipe` → `handler` → `controller interceptor keyin` → `global interceptor keyin`. Interceptor’lar piyoz kabi: kim avval kirsa, oxirida chiqadi.
:::
::::

:::: ex oson | Qaysi qurilma?
Har vazifa uchun middleware, guard, pipe, interceptor yoki filter’dan birini tanlang: 1) `X-Request-Id` header’ini qo‘yish; 2) faqat `admin` roli `DELETE /users/:id` ni chaqira olsin; 3) `?limit=abc` — 400; 4) har javobni `{ data, meta }` ga o‘rash; 5) `TaskNotFoundError` → 404 problem javob; 6) 3 soniyadan uzun handler → 408; 7) `helmet()` header’lari; 8) obuna rejasi `free` bo‘lsa eksport endpoint’i yopiq.
::: ans
1) Middleware. 2) Guard (`@Roles('admin')` + `RolesGuard`). 3) Pipe (`ParseIntPipe` yoki sxema). 4) Interceptor (`map`). 5) Exception filter. 6) Interceptor (`timeout`). 7) Middleware (`app.use(helmet())`). 8) Guard (`@RequirePlan('pro')` metadata’si bilan).
:::
::::

:::: ex o‘rta | Rollar guard’i
`AuthRolesGuard` ni yozing (Nest guard’ining soddalashtirilgan muhitida): `@Public()` belgilangan handler yoki klass — o‘tkazadi; foydalanuvchi yo‘q — `401`; `roles` metadata’si (metod klassdan ustun) bo‘lmasa — o‘tkazadi; foydalanuvchida rollardan biri bo‘lsa — o‘tkazadi, aks holda `403`.
::: ans
```js
class AuthRolesGuard {
  constructor(reflector) { this.reflector = reflector }
  canActivate(ctx) {
    const targets = [ctx.getHandler(), ctx.getClass()]
    if (this.reflector.getAllAndOverride('isPublic', targets)) return true
    const user = ctx.switchToHttp().getRequest().user
    if (!user) throw httpError(401, 'Autentifikatsiya kerak')
    const roles = this.reflector.getAllAndOverride('roles', targets)
    if (!roles?.length) return true
    if (roles.some(r => user.roles?.includes(r))) return true
    throw httpError(403, 'Ruxsat yo‘q')
  }
}
```
Nest’da `false` qaytarish ham 403 beradi; 401 uchun esa `UnauthorizedException` ni o‘zingiz tashlaysiz.
:::
::::

:::: ex o‘rta | Standard Schema pipe
`StandardSchemaValidationPipe` ning soddalashtirilgan nusxasini yozing: `transform(value, metadata)` — `metadata.schema` bo‘lmasa qiymatni o‘zgartirmaydi; bo‘lsa `schema['~standard'].validate(value)` ni chaqiradi (natija Promise bo‘lishi mumkin). Xatoda `{ statusCode, error: 'Bad Request', message: ['yo‘l: xabar', ...] }` bilan `errorHttpStatusCode` (standart 400) statusli xato; muvaffaqiyatda `transform: true` bo‘lsa sxema chiqishi, aks holda asl qiymat.
::: ans
```js
class SchemaValidationPipe {
  constructor({ transform = true, errorHttpStatusCode = 400 } = {}) { this.opts = { transform, errorHttpStatusCode } }
  async transform(value, metadata) {
    const schema = metadata?.schema
    if (!schema) return value
    const result = await schema['~standard'].validate(value)
    if (result.issues) {
      const message = result.issues.map(i => {
        const path = (i.path ?? []).map(s => (typeof s === 'object' ? s.key : s)).join('.')
        return path ? `${path}: ${i.message}` : i.message
      })
      throw httpError(this.opts.errorHttpStatusCode, { statusCode: this.opts.errorHttpStatusCode, error: 'Bad Request', message })
    }
    return this.opts.transform ? result.value : value
  }
}
```
Standard Schema — kutubxonalararo umumiy interfeys: pipe Zod’ni bilmaydi, faqat `~standard.validate` ni chaqiradi; Valibot yoki ArkType sxemasi ham shu pipe’dan o‘tadi.
:::
::::

:::: ex o‘rta | Problem filter
`ProblemFilter` ni yozing: `HttpException` — o‘z statusi, `detail` — javobdagi `message` (massiv bo‘lsa `detail: 'Validatsiya xatosi'` va `errors` maydoni); `code: 'P2002'` li xato — `409`; boshqa har qanday xato — `500`, `detail: 'Kutilmagan xato'`, logger’ga yoziladi. Javob: `application/problem+json`, `type`, `title`, `status`, `detail`, `instance` (so‘rov URL’i), `requestId`.
::: ans
```js
const TITLES = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict', 422: 'Unprocessable Entity', 500: 'Internal Server Error' }
class ProblemFilter {
  constructor(logger) { this.logger = logger }
  catch(exception, host) {
    const http = host.switchToHttp(), req = http.getRequest(), res = http.getResponse()
    let status = 500, detail = 'Kutilmagan xato', errors
    if (exception instanceof HttpException) {
      status = exception.getStatus()
      const r = exception.getResponse()
      const msg = typeof r === 'string' ? r : r?.message
      if (Array.isArray(msg)) { detail = 'Validatsiya xatosi'; errors = msg } else detail = msg
    } else if (exception?.code === 'P2002') {
      status = 409; detail = 'Bunday yozuv allaqachon mavjud'
    }
    if (status >= 500) this.logger.error(exception, { requestId: req.id })
    res.status(status).type('application/problem+json').json({
      type: 'about:blank', title: TITLES[status] ?? 'Error', status, detail, ...(errors && { errors }), instance: req.url, requestId: req.id,
    })
  }
}
```
:::
::::

:::: ex qiyin | Interceptor zanjiri
Nest interceptor’lari qanday tizilishini Promise bilan modellashtiring: `runChain(interceptors, ctx, handler)` — har interceptor `{ intercept(ctx, next) }`, `next.handle()` keyingi interceptor’ni (oxirida handler’ni) ishga tushirib Promise qaytaradi; birinchi interceptor eng tashqi. So‘ng `timeoutInterceptor(ms)` ni yozing: handler `ms` dan uzoq ishlasa `status: 408` xato, aks holda natija; taymer har holda tozalansin.
::: ans
```js
function runChain(interceptors, ctx, handler) {
  const call = i => i === interceptors.length
    ? Promise.resolve().then(() => handler(ctx))
    : Promise.resolve().then(() => interceptors[i].intercept(ctx, { handle: () => call(i + 1) }))
  return call(0)
}

const timeoutInterceptor = ms => ({
  intercept(ctx, next) {
    let timer
    const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('Request Timeout'), { status: 408 })), ms) })
    return Promise.race([next.handle(), limit]).finally(() => clearTimeout(timer))
  },
})
```
Nest’da `next.handle()` Observable qaytaradi — `map`, `tap`, `timeout` operatorlari xuddi shu “oldin → keyingi → keyin” tuzilmasini beradi; Observable’ning afzalligi — bekor qilish va oqimlar (SSE) bilan ishlash.
:::
::::

:::: ex o‘rta | @CurrentUser va @Auth
1) `@CurrentUser()` dekoratorini yozing: argument berilsa (`@CurrentUser('id')`) faqat o‘sha maydon, aks holda butun `req.user`. 2) `@Auth(...roles)` kompozit dekoratorini yozing: `Roles`, `ApiBearerAuth()` va `ApiUnauthorizedResponse()` ni birlashtirsin. 3) Nega `@Req() req` va `req.user` dan ko‘ra bu yaxshiroq?
::: ans
```ts
export const CurrentUser = createParamDecorator((field: keyof AuthUser | undefined, ctx: ExecutionContext) => {
  const user = ctx.switchToHttp().getRequest().user as AuthUser | undefined
  return field ? user?.[field] : user
})
export const Auth = (...roles: Role[]) => applyDecorators(Roles(roles), ApiBearerAuth(), ApiUnauthorizedResponse())
```
3) Handler Express `req` ga bog‘lanmaydi (Fastify yoki WebSocket’ga o‘tishda o‘zgarmaydi), tiplangan, testda oddiy argument sifatida uzatiladi; `@Auth` — xavfsizlik va hujjat talablarini bitta joyda saqlaydi, birini unutish ehtimoli kamayadi.
:::
::::

:::: ex o‘rta | Global guard DI bilan
Jamoadosh `main.ts` da `app.useGlobalGuards(new JwtAuthGuard())` yozgan, lekin guard ichida `this.tokens` `undefined`. Nega? To‘g‘ri yozing va `@Public()` bilan `GET /health` ni oching.
::: ans
`new JwtAuthGuard()` — Nest DI’sidan tashqarida yaratilgan nusxa, konstruktor bog‘liqliklari (`TokenService`, `Reflector`) uzatilmagan. To‘g‘risi — modulda: `providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }]`. Guard ichida `reflector.getAllAndOverride(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])` tekshiriladi; `HealthController` da `@Public() @Get() check() {}`.
:::
::::

:::: ex qiyin | Timeout interceptor (RxJS)
Nest uchun `TimeoutInterceptor` yozing: standart 5 s, metadata orqali o‘zgartiriladi (`@Timeout(30_000)` — eksport endpoint’i uchun); vaqt tugasa `RequestTimeoutException`; boshqa xatolar o‘zgarmasdan o‘tsin.
::: ans
```ts
export const Timeout = Reflector.createDecorator<number>()

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const ms = this.reflector.getAllAndOverride(Timeout, [ctx.getHandler(), ctx.getClass()]) ?? 5_000
    return next.handle().pipe(
      timeout(ms),
      catchError(err => throwError(() => (err instanceof TimeoutError ? new RequestTimeoutException() : err))),
    )
  }
}
```
Eslatma: timeout faqat javobni to‘xtatadi — handler ichidagi ish (baza so‘rovi) davom etishi mumkin; uni ham to‘xtatish uchun `AbortSignal` uzatiladi (2-bob).
:::
::::

:::: ex o‘rta | Validatsiya natijasini bashorat qiling
`CreateTaskSchema = z.strictObject({ title: z.string().trim().min(1), priority: z.coerce.number().int().min(1).max(3).default(2) })`, global `StandardSchemaValidationPipe()`. Qaysi so‘rov qanday natija beradi? a) `{ "title": " Hisobot " }`; b) `{ "title": "A", "priority": "3" }`; c) `{ "title": "A", "role": "admin" }`; d) `{ "title": "", "priority": 7 }`; e) sxema `z.object` bo‘lsa, (c) qanday bo‘ladi?
::: ans
a) O‘tadi: `{ title: 'Hisobot', priority: 2 }`. b) O‘tadi: `priority: 3` (son). c) `400`: `Unrecognized key: "role"`. d) `400`, ikkita xabar: `title: …>=1 characters` va `priority: …<=3`. e) O‘tadi, `role` jim tashlanadi: `{ title: 'A', priority: 2 }`.
:::
::::

::: q
1. So‘rov hayot siklidagi bosqichlar tartibi qanday; filter’lar nega teskari tartibda tanlanadi?
2. Middleware va guard farqi nima; nega ruxsat tekshiruvi guard’da?
3. `ExecutionContext` nima beradi va `Reflector.getAllAndOverride` qanday ishlaydi?
4. `StandardSchemaValidationPipe` va `ValidationPipe` farqlari; noma’lum maydonlar har birida qanday boshqariladi?
5. Interceptor’da `next.handle()` dan oldingi va keyingi kod qachon ishlaydi; kesh interceptor’i qanday ishlaydi?
6. Exception filter’ni domen xatolari va baza xatolari uchun qanday ishlatasiz?
7. `app.useGlobalGuards()` va `APP_GUARD` farqi.
8. “Secure by default” qanday amalga oshiriladi?
:::

::: src
- [NestJS: Request lifecycle](https://docs.nestjs.com/faq/request-lifecycle)
- [NestJS: Middleware](https://docs.nestjs.com/middleware)
- [NestJS: Guards](https://docs.nestjs.com/guards)
- [NestJS: Pipes](https://docs.nestjs.com/pipes)
- [NestJS: Validation](https://docs.nestjs.com/techniques/validation)
- [NestJS: Interceptors](https://docs.nestjs.com/interceptors)
- [NestJS: Exception filters](https://docs.nestjs.com/exception-filters)
- [NestJS: Custom decorators](https://docs.nestjs.com/custom-decorators)
- [NestJS: Execution context](https://docs.nestjs.com/fundamentals/execution-context)
- [Standard Schema spetsifikatsiyasi](https://standardschema.dev/)
- [RxJS operatorlari](https://rxjs.dev/guide/operators)
- [NestJS 11 migration guide (Express 5)](https://docs.nestjs.com/migration-guide)
:::
