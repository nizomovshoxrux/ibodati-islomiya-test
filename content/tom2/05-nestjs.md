---
num: 5
title: NestJS asoslari: modullar, controller’lar va dependency injection
short: NestJS asoslari
en: Modules, controllers, providers and DI
zone: teal
zonename: Framework
roadmap: 6-hafta
time: 10–12 soat
versions: NestJS 12 · TypeScript 6 · Node.js 20.19+ / 22.12+
lead: Express sizga erkinlik beradi, NestJS esa tuzilma: har domen — modul, HTTP qatlami — controller, biznes mantiq — provider (servis), ularning bog‘lanishi — dependency injection. Bu tuzilma loyiha kattalashganda, jamoa ko‘payganda va testlar ko‘payganda o‘zini oqlaydi. Bob NestJS’ning asosiy qurilish bloklarini to‘liq ko‘rsatadi va 4-bobdagi Express `/api/tasks` ni Nest’ga ko‘chiradi; keyingi bob so‘rov hayot siklini — guard, pipe, interceptor va filter’larni ko‘radi.
---

## NestJS nima beradi

**Vazifasi.** NestJS — Node.js uchun server tomon framework: TypeScript’da yoziladi, ostida Express (yoki Fastify) ishlaydi, ustiga **arxitektura** qo‘shadi. Angular’dan ilhomlangan: dekoratorlar, modullar, DI konteyneri.

| Muammo (katta Express ilovada) | NestJS’dagi javob |
|---|---|
| Har jamoa papkalarni o‘zicha tuzadi | Modul → controller → servis → repository; CLI generatorlari |
| Bog‘liqliklar `import` va global obyektlar orqali — testda almashtirish qiyin | **DI konteyneri**: konstruktorda e’lon qilinadi, testda almashtiriladi |
| Validatsiya, auth, log, xato formati — har route’da qo‘lda | **Pipe, guard, interceptor, filter** — bir marta yoziladi, deklarativ ulanadi |
| OpenAPI hujjati alohida yoziladi | DTO va dekoratorlardan avtomatik (7-bob) |
| WebSocket, navbat, mikroservis, cron — har biri alohida kutubxona uslubida | Bir xil modul/DI modeli bilan rasmiy paketlar |

**Qachon tanlanadi:** o‘rta va katta API’lar, bir necha kishilik jamoa, uzoq yashaydigan loyiha, modulli monolit (11-bob) — roadmapdagi capstone aynan shunday. **Qachon ortiqcha:** bitta webhook yoki 3 ta endpoint’li servis — Express yoki Hono yetadi.

## Loyiha yaratish va tuzilma

```bash
npm i -g @nestjs/cli
nest new taskflow-api          # ESM yoki CommonJS tanlanadi; ESM — Vitest va oxlint bilan
cd taskflow-api && npm run start:dev
nest g resource tasks          # modul, controller, servis, DTO, testlar — bitta buyruqda
```

```text
src/
  main.ts                     ← ilovani ishga tushirish (bootstrap)
  app.module.ts               ← ildiz modul
  config/                     config.module.ts, env.schema.ts
  tasks/
    tasks.module.ts
    tasks.controller.ts       ← HTTP: yo‘llar, status kodlar, DTO
    tasks.service.ts          ← biznes qoidalar
    tasks.repository.ts       ← ma’lumot saqlash (bu tomda xotirada, 3-tomda Prisma)
    dto/ create-task.dto.ts, update-task.dto.ts
    tasks.service.spec.ts
  users/ ...
```

```ts
// src/main.ts
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')                    // hamma yo‘llar /api/...
  app.enableShutdownHooks()                     // SIGTERM’da lifecycle hook’lar (1-bobdagi graceful shutdown)
  await app.listen(process.env.PORT ?? 3000)
}
bootstrap()
```

::: note ESM va CommonJS
NestJS 12’dan boshlab core paketlar ES modul sifatida chiqadi. Yangi loyihada ESM tanlansa: nisbiy import’larda `.js` kengaytmasi (`'./app.module.js'`), `__dirname` o‘rniga `import.meta.dirname`, testlar — Vitest. Eski CommonJS loyihalar Node 20.19+/22.12+ dagi `require(esm)` hisobiga o‘zgarishsiz ishlaydi. `nest upgrade` paketlarni 12 ga ko‘taradi, lekin loyihani ESM’ga o‘tkazmaydi.
:::

## Modullar

::: fig Modullar grafi: provider faqat eksport qilinsa boshqa modulga ko‘rinadi
<!--dg:nest_modules-->
:::

::: api @Module({ imports, controllers, providers, exports }) ¦ @nestjs/common
Klassni modul sifatida belgilaydi va Nest’ga uning tarkibini aytadi.

| Maydon | Nima |
|---|---|
| `imports` | Shu modulga kerak bo‘lgan boshqa modullar (ularning `exports` i ko‘rinadi) |
| `controllers` | Shu moduldagi HTTP controller’lar |
| `providers` | Shu modul yaratadigan va ichida ishlatadigan provider’lar (servis, repository, factory) |
| `exports` | `providers` dan qaysilari boshqa modullarga ochiq |

```ts
@Module({
  imports: [UsersModule],
  controllers: [TasksController],
  providers: [TasksService, { provide: TASKS_REPO, useClass: MemoryTasksRepository }],
  exports: [TasksService],
})
export class TasksModule {}
```

**Qachon:** har domen uchun bitta modul (feature module). **Tipik xato:** provider’ni ikki modulning `providers` iga qo‘shish — ikki xil nusxa yaratiladi (holat bo‘linadi). To‘g‘risi: bitta modulda e’lon qilib `exports`, boshqasida `imports`.
:::

::: api @Global() ¦ @nestjs/common
Modulning eksportlarini `imports` siz hamma joyda ko‘rinadigan qiladi.

```ts
@Global()
@Module({ providers: [ConfigService], exports: [ConfigService] })
export class AppConfigModule {}
```

**Qachon:** haqiqatan hamma joyda kerak bo‘lgan infratuzilma — konfiguratsiya, logger, baza ulanishi. **Qachon emas:** domen modullari — global qilish bog‘liqliklarni yashiradi va modul chegaralarini buzadi.
:::

## Controller’lar

::: api @Controller(prefix) va @Get / @Post / @Patch / @Delete(path) ¦ @nestjs/common
Klassni HTTP controller qiladi; metod dekoratorlari yo‘l va metodni belgilaydi. Metod qaytargan qiymat avtomatik JSON javobga aylanadi (`async` bo‘lsa — Promise kutiladi).

**Standart status:** `@Post` — 201, qolganlari — 200; `@HttpCode(204)` bilan o‘zgartiriladi.

```ts
@Controller('tasks')                       // global prefiks bilan: /api/tasks
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@Query() query: ListTasksQuery) { return this.tasks.list(query) }

  @Get(':id')
  get(@Param('id') id: string) { return this.tasks.get(id) }      // topilmasa servis NotFoundException tashlaydi

  @Post()
  create(@Body() dto: CreateTaskDto) { return this.tasks.create(dto) }   // 201

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string) { await this.tasks.remove(id) }
}
```

**Qachon:** HTTP qatlami — yo‘l, status, kiritmani olish, javobni qaytarish. **Qachon emas:** biznes qoidalar (“bajarilgan vazifani o‘chirib bo‘lmaydi”) — ular servisda; controller yupqa bo‘lsin.

**Tipik xato:** controller’da baza bilan to‘g‘ridan-to‘g‘ri ishlash yoki `if` lar bilan to‘la mantiq — test qilish va qayta ishlatish qiyinlashadi.
:::

::: api @Param() / @Query() / @Body() / @Headers() ¦ @nestjs/common
Handler parametrlariga so‘rov qismlarini uzatadi. Kalit berilsa — bitta qiymat (`@Param('id')`), berilmasa — butun obyekt. Pipe (validatsiya, tur o‘zgartirish) shu yerga ulanadi.

```ts
@Get(':id')
get(@Param('id', ParseUUIDPipe) id: string) {}                  // UUID bo‘lmasa — 400

@Get()
list(@Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number) {}

@Post()
create(@Body({ schema: CreateTaskSchema }) dto: CreateTask) {}  // Zod sxema bilan (NestJS 12, 6–7-boblar)
```

**Tipik xato:** `@Query('limit') limit: number` deb yozib, son keladi deb o‘ylash — TypeScript tipi runtime’da hech narsa qilmaydi, qiymat satr. Pipe kerak (`ParseIntPipe` yoki sxema).
:::

::: api @HttpCode(code) / @Header(name, value) / @Redirect(url) ¦ @nestjs/common
Handler darajasida status kod, statik header va yo‘naltirish.

```ts
@Post(':id/archive')
@HttpCode(200)                                  // POST standart 201 o‘rniga
@Header('Cache-Control', 'no-store')
archive(@Param('id') id: string) { return this.tasks.archive(id) }
```

Dinamik header (masalan, `ETag`, `Location`) uchun interceptor yoki `@Res({ passthrough: true })` ishlatiladi.
:::

::: warn @Res() dan ehtiyot bo‘ling
`@Res() res: Response` olinsa, Nest javob boshqaruvini **sizga topshiradi**: qaytargan qiymat e’tiborsiz qoladi, interceptor’lar va serializatsiya ishlamaydi, `res.json()` ni o‘zingiz chaqirishingiz shart. Faqat header yoki cookie qo‘yish kerak bo‘lsa — `@Res({ passthrough: true })`: javobni hali ham Nest beradi.
:::

## Provider’lar va dependency injection

**Provider** — Nest DI konteyneri yaratadigan va uzatadigan har qanday qiymat: servis, repository, factory natijasi, konfiguratsiya obyekti. Eng ko‘p uchraydigani — `@Injectable()` klass.

::: fig Nest ishga tushganda bog‘liqliklar grafini quradi va har provider’ni bir marta yaratadi
<!--dg:nest_di-->
:::

::: api @Injectable() va konstruktor orqali injeksiya ¦ @nestjs/common
Klassni provider qiladi. Konstruktor parametrlari **tipi** bo‘yicha (TypeScript metadata) yoki `@Inject(token)` bo‘yicha qidiriladi va Nest ularni o‘zi uzatadi.

```ts
@Injectable()
export class TasksService {
  constructor(
    @Inject(TASKS_REPO) private readonly repo: TasksRepository,   // interfeys — token orqali
    private readonly config: ConfigService,                        // klass — tipi bo‘yicha
    private readonly events: EventEmitter2,
  ) {}

  async create(dto: CreateTask, user: User) {
    const task = await this.repo.insert({ ...dto, status: 'todo', createdBy: user.id })
    this.events.emit('task.created', task)
    return task
  }
}
```

**Standart holatda singleton:** butun ilovada bitta nusxa — holatni (masalan, joriy foydalanuvchini) servis maydonida saqlamang, u so‘rovlar orasida aralashadi.

**Tipik xato:** `import type` bilan klassni import qilish — tip runtime’da yo‘qoladi va Nest bog‘liqlikni topa olmaydi (`can't resolve dependencies`). Injeksiya qilinadigan klasslarni oddiy `import` bilan oling.
:::

### Maxsus provider’lar

Interfeys TypeScript’da runtime’da mavjud emas, shuning uchun “repository interfeysi → implementatsiya” bog‘lanishi **token** orqali qilinadi.

::: api { provide, useClass | useValue | useFactory | useExisting } ¦ @nestjs/common
Provider’ni qanday yaratishni aniq aytadi.

| Shakl | Nima qiladi | Misol |
|---|---|---|
| `useClass` | Token uchun klass nusxasi | Interfeys → `MemoryTasksRepository`, 3-tomda → `PrismaTasksRepository` |
| `useValue` | Tayyor qiymat | Konstanta, testdagi mock, tashqi SDK nusxasi |
| `useFactory` + `inject` | Funksiya natijasi; boshqa provider’larni oladi, `async` bo‘lishi mumkin | Baza ulanishi, sozlamaga bog‘liq klient |
| `useExisting` | Mavjud provider’ga taxallus | Bitta servisni ikki token bilan |

```ts
export const TASKS_REPO = Symbol('TASKS_REPO')
export interface TasksRepository { insert(t: NewTask): Promise<Task>; findById(id: string): Promise<Task | null> }

providers: [
  { provide: TASKS_REPO, useClass: MemoryTasksRepository },
  { provide: 'CLOCK', useValue: { now: () => new Date() } },
  {
    provide: 'PARTNER_API',
    inject: [ConfigService],
    useFactory: (config: ConfigService) => new PartnerClient({ baseUrl: config.getOrThrow('PARTNER_URL'), timeoutMs: 3000 }),
  },
]
```

**Qachon:** interfeys orqali bog‘lash (dependency inversion — 11-bob), tashqi kutubxonalarni DI’ga kiritish, testda almashtirish. **Tipik xato:** token sifatida satr ishlatib, ikki joyda har xil yozish (`'TASKS_REPO'` va `'TaskRepo'`) — `Symbol` yoki eksport qilingan konstanta xavfsizroq.
:::

### Provider scope’lari

| Scope | Nusxa | Qachon |
|---|---|---|
| `DEFAULT` (singleton) | Ilovaga bitta | **Deyarli har doim** |
| `REQUEST` | Har so‘rovga yangi | So‘rovga bog‘liq holat kerak bo‘lsa — lekin u butun bog‘liqlik zanjirini ham request-scoped qiladi va unumdorlikni pasaytiradi |
| `TRANSIENT` | Har injeksiya joyiga yangi | Kam; masalan, har servisga alohida kontekstli logger |

So‘rov konteksti (foydalanuvchi, tenant, request id) uchun request scope o‘rniga ko‘pincha **`AsyncLocalStorage`** ishlatiladi (`nestjs-cls` paketi, 9-bob) — singleton’lar saqlanib qoladi.

## Konfiguratsiya: `@nestjs/config`

::: api ConfigModule.forRoot({ isGlobal, validate }) / ConfigService ¦ @nestjs/config
`.env` va muhit o‘zgaruvchilarini o‘qiydi, **ishga tushishda tekshiradi** va `ConfigService` orqali tarqatadi. Nest 12 da `validate` Standard Schema sxemalarini (Zod, Valibot) qabul qiladi.

```ts
// config/env.schema.ts
import { z } from 'zod'
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string().default('').transform(s => s.split(',').map(x => x.trim()).filter(Boolean)),
})                                  // Zod 4: .default() transform’dan OLDIN — aks holda '' to‘g‘ridan-to‘g‘ri qaytadi
export type Env = z.infer<typeof EnvSchema>

// app.module.ts
ConfigModule.forRoot({ isGlobal: true, validate: env => EnvSchema.parse(env) })

// ishlatish
constructor(private readonly config: ConfigService<Env, true>) {}
const port = this.config.get('PORT', { infer: true })        // number
const secret = this.config.getOrThrow('JWT_SECRET')
```

**Qachon:** har loyihada — 1-bobdagi “konfiguratsiyani bir marta o‘qib, tekshirib, tiplash” qoidasining Nest shakli. **Tipik xato:** `validate` siz ishlash — noto‘g‘ri `PORT` yoki yo‘q sir production’da birinchi so‘rovda bilinadi, deploy paytida emas.
:::

## Dinamik modullar

Ba’zi modullar sozlama bilan ulanadi: `ConfigModule.forRoot({...})`, `JwtModule.registerAsync({...})`, `ThrottlerModule.forRoot([...])`. Bu **dinamik modul** — `forRoot`/`register` statik metodi sozlangan modulni qaytaradi.

```ts
@Module({})
export class MailModule {
  static forRoot(opts: { from: string; transport: 'smtp' | 'log' }): DynamicModule {
    return {
      module: MailModule,
      providers: [{ provide: MAIL_OPTIONS, useValue: opts }, MailService],
      exports: [MailService],
    }
  }
}
// AppModule: imports: [MailModule.forRoot({ from: 'no-reply@taskflow.uz', transport: 'log' })]
```

Konvensiya: `forRoot` — ilova bo‘yicha bir marta (ildizda), `forFeature` — har modul o‘z qismini qo‘shadi, `…Async` — sozlama boshqa provider’dan (odatda `ConfigService`) olinadi. Ko‘p qolipli kodni `ConfigurableModuleBuilder` yaratib beradi.

## Lifecycle hook’lar

| Hook (interfeys) | Qachon chaqiriladi | Nima uchun |
|---|---|---|
| `onModuleInit` | Modulning bog‘liqliklari tayyor bo‘lgach | Kesh isitish, tekshiruvlar |
| `onApplicationBootstrap` | Hamma modullar tayyor, server tinglashidan oldin | Fon vazifalarini boshlash |
| `onModuleDestroy` | To‘xtash signali kelgach | Taymerlarni to‘xtatish |
| `beforeApplicationShutdown(signal)` | Ulanishlar yopilishidan oldin | Navbatdagi ishlarni tugatish |
| `onApplicationShutdown(signal)` | Oxirida | Baza, Redis ulanishlarini yopish |

```ts
@Injectable()
export class OutboxWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout
  onApplicationBootstrap() { this.timer = setInterval(() => this.flush(), 5_000) }
  onModuleDestroy() { clearInterval(this.timer) }
}
```

To‘xtash hook’lari faqat `app.enableShutdownHooks()` chaqirilgan bo‘lsa signal bilan ishlaydi. NestJS 12 da hook’lar **komponent ierarxiyasi darajasi** bo‘yicha chaqiriladi — bir-biriga bog‘liq hook’lar tartibiga tayangan kod va testlarni yangilashda tekshiring.

::: rare
- **`forwardRef(() => X)`** — ikki modul/provider bir-biriga bog‘liq bo‘lsa; odatda dizayn xatosi belgisi, hodisa yoki uchinchi modul bilan hal qilinadi. [Hujjat](https://docs.nestjs.com/fundamentals/circular-dependency)
- **`ModuleRef`** — provider’ni dinamik olish (`moduleRef.get`, `resolve`); plugin tizimlarida. [Hujjat](https://docs.nestjs.com/fundamentals/module-ref)
- **`@Optional()`** — bog‘liqlik bo‘lmasa ham xato bermaslik. [Hujjat](https://docs.nestjs.com/providers#optional-providers)
- **Lazy-loading modullar** (`LazyModuleLoader`) — serverless’da ishga tushish vaqtini qisqartirish. [Hujjat](https://docs.nestjs.com/fundamentals/lazy-loading-modules)
- **Fastify adapteri** (`@nestjs/platform-fastify`) — Express o‘rniga tezroq HTTP qatlam. [Hujjat](https://docs.nestjs.com/techniques/performance)
- **Standalone ilova** (`NestFactory.createApplicationContext`) — HTTP’siz: CLI, cron, worker. [Hujjat](https://docs.nestjs.com/standalone-applications)
- **`@nestjs/observe`** (NestJS 12) — controller va provider darajasidagi trace’lar; 11-bobda OpenTelemetry bilan taqqoslanadi. [InfoQ](https://www.infoq.com/news/2026/10/nestjs-12-observability/)
:::

## Express’dan Nest’ga: bir xil API, boshqa shakl

| 4-bobdagi Express | NestJS |
|---|---|
| `createApp({ repo, logger })` — qo‘lda DI | Modul `providers` + konstruktor injeksiyasi |
| `express.Router()` + `app.use('/api/tasks', r)` | `@Controller('tasks')` + `setGlobalPrefix('api')` |
| `r.get('/:id', handler)` | `@Get(':id') get(@Param('id') id)` |
| `validate({ body: CreateTask })` middleware | Pipe: `@Body({ schema })` yoki `ValidationPipe` + DTO (6–7-boblar) |
| `requireAuth` middleware | Guard (6-bob) |
| `requestId`, timing middleware | Middleware yoki interceptor (6-bob) |
| Xato middleware’i | Exception filter (6-bob) |
| `throw new HttpError(404, …)` | `throw new NotFoundException(…)` |

## Muqobillar

| Yondashuv | Kuchli tomoni | Qachon |
|---|---|---|
| **NestJS** | To‘liq arxitektura, DI, keng rasmiy ekotizim | Katta API, jamoa, capstone |
| **Express/Fastify + o‘z tuzilmangiz** | Kam abstraksiya, to‘liq nazorat | Kichik servislar, tajribali jamoa |
| **AdonisJS** | “Batteries included” (ORM, auth, validatsiya) — Laravel uslubi | Monolit veb-ilova, tez boshlash |
| **Hono / Elysia** | Yengil, Web standartlari, edge/Bun | Kichik va tez API’lar |
| **Encore.ts** | Infratuzilma koddan e’lon qilinadi | Cloud-native, ko‘p servisli loyihalar |

## Tipik xatolar

1. **“Nest can't resolve dependencies of X (?)”** — provider `providers` da yo‘q, boshqa modulda `exports`/`imports` qilinmagan, `import type` ishlatilgan yoki aylana bog‘liqlik.
2. **Bitta provider ikki modulning `providers` ida** — ikki nusxa, bo‘lingan holat.
3. **Singleton servisda so‘rov holati** (`this.currentUser = …`) — foydalanuvchilar ma’lumoti aralashadi.
4. **Hamma narsani `@Global()`** qilish — modul chegaralari yo‘qoladi.
5. **Semiz controller** — biznes qoidalar, baza so‘rovlari, `if` zanjirlari handler ichida.
6. **`@Res()` bilan qaytarish** — interceptor va serializatsiya ishlamaydi, javob osilishi mumkin.
7. **TypeScript tipi runtime’da tekshiradi deb o‘ylash** (`@Query('limit') limit: number`).
8. **`enableShutdownHooks()` siz** shutdown hook’lariga tayanish.
9. **Konfiguratsiyani tekshirmaslik** — xato deploy’da emas, birinchi so‘rovda chiqadi.

## Xavfsizlik

- **DTO va validatsiya — majburiy.** Nest hech narsani o‘zi tekshirmaydi: `@Body() dto: CreateTaskDto` faqat tip; pipe ulanmasa, mijoz istalgan obyektni yuboradi (6–7-boblar).
- **Global prefiks va versiyalash** — eski yoki ichki endpoint’lar unutilmasin (OWASP API9).
- **Sirlar** — faqat `ConfigService` orqali, tekshirilgan; loglarga chiqarmang.
- **Request-scoped holat** to‘g‘ri ajratilsin; singleton’da foydalanuvchi ma’lumoti saqlanmasin — bu ma’lumot sizishiga olib keladi.
- **Rasmiy paketlar** (`@nestjs/*`) versiyalarini bir xil major’da ushlang; aralash versiyalar g‘alati DI xatolariga olib keladi.
- **NestJS 12.1** cookie, CSRF himoyasi va xavfsizlik header’lari uchun o‘rnatilgan yordamchilar qo‘shdi — 8, 10-boblarda ko‘ramiz.

::: new NestJS 12 (2026)
- **Core paketlar ESM** — CommonJS ilovalar `require(esm)` orqali ishlaydi; Node 20.19+ yoki 22.12+ talab qilinadi.
- **`nest new`** — ESM/CJS tanlovi; ESM loyihalarda Vitest va oxlint standart, monorepo’da Rspack.
- **Standard Schema validatsiya** — `@Body({ schema })`, `@Query`, `@Param` va `@nestjs/config` Zod/Valibot/ArkType sxemalarini qabul qiladi (`StandardSchemaValidationPipe`); `class-validator` ham qoladi.
- **`@nestjs/observe`** — opt-in kuzatuv SDK; **`nest upgrade`** va **`nest deploy`** buyruqlari.
- **Lifecycle hook’lar ierarxiya darajasi bo‘yicha** chaqiriladi; `ConsoleLogger` tuzilmali parametrlarni qo‘llaydi.
- **12.1** — o‘rnatilgan cookie, CSRF va xavfsizlik header’lari yordamchilari.
:::

## Mashqlar

:::: ex oson | Xato xabarini o‘qing
Ilova ishga tushmayapti: `Nest can't resolve dependencies of the TasksService (?, ConfigService). Please make sure that the argument "TASKS_REPO" at index [0] is available in the TasksModule context.` Bu nimani anglatadi va uchta ehtimoliy sababni ayting.
::: ans
`TasksService` ning birinchi konstruktor argumenti (`@Inject(TASKS_REPO)`) uchun provider topilmadi. Sabablar: 1) `TasksModule.providers` da `{ provide: TASKS_REPO, useClass: … }` yo‘q; 2) repository boshqa modulda e’lon qilingan, lekin u modul `exports` qilmagan yoki `TasksModule` uni `imports` qilmagan; 3) token ikki joyda har xil qiymat (masalan, ikki marta `Symbol('TASKS_REPO')` yaratilgan yoki satr yozuvi farq qiladi).
:::
::::

:::: ex o‘rta | Modullarni ulang
`AuthModule` dagi `AuthService` `UsersService` ni ishlatadi; `UsersService` `UsersModule` da. `TasksModule` dagi `TasksService` ham `UsersService` ni ishlatadi. `ConfigService` hamma joyda kerak. Har modulning `imports`, `providers`, `exports` ini yozing.
::: ans
`ConfigModule.forRoot({ isGlobal: true })` — `AppModule` da (global). `UsersModule`: `providers: [UsersService, UsersRepository]`, `exports: [UsersService]`. `AuthModule`: `imports: [UsersModule]`, `providers: [AuthService]`. `TasksModule`: `imports: [UsersModule]`, `providers: [TasksService, { provide: TASKS_REPO, useClass: … }]`, `controllers: [TasksController]`. `AppModule`: `imports: [ConfigModule.forRoot(...), UsersModule, AuthModule, TasksModule]`. `UsersRepository` eksport qilinmaydi — boshqalar faqat servis orqali ishlaydi.
:::
::::

:::: ex qiyin | Mini DI konteyner
Nest DI qanday ishlashini tushunish uchun `createContainer()` yozing: `register(token, provider)` — provider `{ useValue }`, `{ useClass, inject: [...] }` yoki `{ useFactory, inject: [...] }`; `resolve(token)` — bog‘liqliklarni rekursiv yaratsin, har token uchun **bitta** nusxa (singleton) qaytarsin, ro‘yxatda yo‘q token uchun `Cannot resolve: <token>` xatosi, aylana bog‘liqlikda `Circular dependency: A -> B -> A` xatosi bersin.
::: ans
```js
export function createContainer() {
  const providers = new Map(), instances = new Map()
  const name = t => (typeof t === 'function' ? t.name : String(t))
  function resolve(token, path = []) {
    if (instances.has(token)) return instances.get(token)
    if (path.includes(token)) throw new Error(`Circular dependency: ${[...path, token].map(name).join(' -> ')}`)
    const p = providers.get(token)
    if (!p) throw new Error(`Cannot resolve: ${name(token)}`)
    const deps = (p.inject ?? []).map(d => resolve(d, [...path, token]))
    const value = 'useValue' in p ? p.useValue : p.useFactory ? p.useFactory(...deps) : new p.useClass(...deps)
    instances.set(token, value)
    return value
  }
  return { register: (token, provider) => providers.set(token, provider), resolve: t => resolve(t) }
}
```
Nest ham shunday ishlaydi, faqat `inject` ro‘yxatini TypeScript metadata’sidan (konstruktor parametr tiplari) va `@Inject()` dan o‘zi oladi.
:::
::::

:::: ex oson | Provider turini tanlang
Qaysi shakl (`useClass`, `useValue`, `useFactory`, `useExisting`): 1) testda repository o‘rniga tayyor obyekt; 2) `PARTNER_URL` ga qarab HTTP klient yaratish; 3) `TasksRepository` interfeysi uchun xotiradagi implementatsiya; 4) `LegacyMailer` nomi bilan yangi `MailService` ni berish; 5) Redis ulanishini asinxron ochish.
::: ans
1) `useValue`. 2) `useFactory` + `inject: [ConfigService]`. 3) `useClass`. 4) `useExisting: MailService`. 5) `async useFactory` (Nest Promise’ni kutadi).
:::
::::

:::: ex o‘rta | Muhitni Zod bilan tekshiring
`validateEnv(raw)` yozing (`ConfigModule.forRoot({ validate })` uchun): `NODE_ENV` (`development | test | production`, standart `development`), `PORT` (son, standart 3000), `JWT_SECRET` (kamida 32 belgi, majburiy), `CORS_ORIGINS` (vergulli satr → massiv, standart bo‘sh). Xatoda barcha muammolar ro‘yxati bilan `Error` tashlansin, xabarda **sirning qiymati bo‘lmasin**.
::: ans
```js
import { z } from 'zod'
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  JWT_SECRET: z.string().min(32, 'kamida 32 belgi'),
  CORS_ORIGINS: z.string().default('').transform(s => s.split(',').map(x => x.trim()).filter(Boolean)),
})
export function validateEnv(raw) {
  const r = EnvSchema.safeParse(raw)
  if (!r.success) throw new Error('Muhit xato:\n' + r.error.issues.map(i => `- ${i.path.join('.')}: ${i.message}`).join('\n'))
  return r.data
}
```
Xabarda faqat maydon nomi va qoida — qiymat yo‘q, shuning uchun sir loglarga tushmaydi.
:::
::::

:::: ex o‘rta | Singleton’dagi holat
Jamoadosh `TasksService` ga `private currentUser: User` maydoni qo‘shib, guard’dan keyin `tasksService.currentUser = req.user` qilmoqda. Yuklama ostida ba’zi foydalanuvchilar boshqalarning vazifalarini ko‘ra boshladi. Nega? Ikki to‘g‘ri yechim taklif qiling.
::: ans
`TasksService` — singleton: bitta nusxa barcha so‘rovlarga. Ikki so‘rov parallel ishlasa, `await` orasida `currentUser` boshqa so‘rov tomonidan almashtiriladi. Yechimlar: 1) foydalanuvchini metod argumenti sifatida uzatish (`list(user, query)`) — eng sodda va aniq; 2) `AsyncLocalStorage` (`nestjs-cls`) bilan so‘rov konteksti. `Scope.REQUEST` ham ishlaydi, lekin butun zanjirni har so‘rovda qayta yaratadi.
:::
::::

:::: ex o‘rta | Servis va soxta bog‘liqliklar
`TasksService` klassini yozing: konstruktor `(repo, clock)` oladi. `create(user, { title })` — sarlavhani tozalaydi, bo‘sh bo‘lsa `status: 422` xato, aks holda `repo.insert({ title, status: 'todo', createdBy: user.id, createdAt: clock.now() })` natijasini qaytaradi. `complete(user, id)` — vazifa yo‘q bo‘lsa `404`, boshqa foydalanuvchiniki bo‘lsa `403`, aks holda `status: 'done'` va `completedAt` bilan yangilaydi.
::: ans
```js
export class TasksService {
  constructor(repo, clock) { this.repo = repo; this.clock = clock }
  async create(user, { title }) {
    const t = String(title ?? '').trim()
    if (!t) throw Object.assign(new Error('Sarlavha bo‘sh'), { status: 422 })
    return this.repo.insert({ title: t, status: 'todo', createdBy: user.id, createdAt: this.clock.now() })
  }
  async complete(user, id) {
    const task = await this.repo.findById(id)
    if (!task) throw Object.assign(new Error('Topilmadi'), { status: 404 })
    if (task.createdBy !== user.id) throw Object.assign(new Error('Ruxsat yo‘q'), { status: 403 })
    return this.repo.update(id, { status: 'done', completedAt: this.clock.now() })
  }
}
```
Vaqt (`clock`) ham bog‘liqlik — testda aniq sana beriladi. Nest’da xatolar `NotFoundException` / `ForbiddenException` bo‘ladi.
:::
::::

:::: ex oson | Hook’ni tanlang
Qaysi lifecycle hook: 1) ishga tushishda Redis kesh’ini isitish; 2) har 5 soniyada outbox jadvalini tekshiradigan taymerni boshlash; 3) SIGTERM’da navbatdagi joriy ishni tugatish; 4) oxirida baza pool’ini yopish.
::: ans
1) `onModuleInit` (yoki ilova tayyor bo‘lgach — `onApplicationBootstrap`). 2) `onApplicationBootstrap`. 3) `beforeApplicationShutdown`. 4) `onApplicationShutdown`. 3 va 4 uchun `app.enableShutdownHooks()` majburiy.
:::
::::

:::: ex o‘rta | Controller’ni yozing
TaskFlow uchun `ProjectTasksController`: `GET /api/projects/:projectId/tasks` (query: `status`, `limit`), `POST /api/projects/:projectId/tasks`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id` (204). Dekoratorlar bilan skeletini yozing; mantiq servisda.
::: ans
```ts
@Controller()
export class ProjectTasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get('projects/:projectId/tasks')
  list(@Param('projectId') projectId: string, @Query({ schema: ListQuerySchema }) q: ListQuery) {
    return this.tasks.list(projectId, q)
  }

  @Post('projects/:projectId/tasks')
  create(@Param('projectId') projectId: string, @Body({ schema: CreateTaskSchema }) dto: CreateTask) {
    return this.tasks.create(projectId, dto)
  }

  @Patch('tasks/:id')
  update(@Param('id') id: string, @Body({ schema: UpdateTaskSchema }) dto: UpdateTask) {
    return this.tasks.update(id, dto)
  }

  @Delete('tasks/:id')
  @HttpCode(204)
  async remove(@Param('id') id: string) { await this.tasks.remove(id) }
}
```
Ikki xil prefiksli yo‘llar bitta controller’da bo‘lsa, `@Controller()` bo‘sh qoldiriladi yoki ikki controller’ga bo‘linadi.
:::
::::

:::: ex qiyin | Dinamik modul
`NotificationsModule.forRoot({ channel: 'telegram' | 'log', token?: string })` ni yozing: `channel` ga qarab `TelegramNotifier` yoki `LogNotifier` ni `NOTIFIER` token’i bilan bersin; `telegram` uchun `token` majburiy (yo‘q bo‘lsa modul yaratilayotganda xato). `forRootAsync` varianti `ConfigService` dan o‘qisin.
::: ans
```ts
@Module({})
export class NotificationsModule {
  static forRoot(opts: { channel: 'telegram' | 'log'; token?: string }): DynamicModule {
    if (opts.channel === 'telegram' && !opts.token) throw new Error('NotificationsModule: telegram uchun token majburiy')
    return {
      module: NotificationsModule,
      providers: [{ provide: NOTIFIER, useFactory: () => opts.channel === 'telegram' ? new TelegramNotifier(opts.token!) : new LogNotifier() }],
      exports: [NOTIFIER],
    }
  }
  static forRootAsync(): DynamicModule {
    return {
      module: NotificationsModule,
      providers: [{
        provide: NOTIFIER,
        inject: [ConfigService],
        useFactory: (c: ConfigService) => c.get('NOTIFY_CHANNEL') === 'telegram'
          ? new TelegramNotifier(c.getOrThrow('TELEGRAM_TOKEN')) : new LogNotifier(),
      }],
      exports: [NOTIFIER],
    }
  }
}
```
:::
::::

:::: ex o‘rta | @Res() tuzog‘i
Quyidagi handler’da interceptor qo‘shgan `requestId` maydoni javobga tushmayapti va ba’zan so‘rov osilib qolmoqda. Nega va qanday tuzatiladi?
```ts
@Get(':id')
async get(@Param('id') id: string, @Res() res: Response) {
  const task = await this.tasks.get(id)
  res.setHeader('ETag', `"v${task.version}"`)
  return task
}
```
::: ans
`@Res()` olingani uchun Nest javobni yubormaydi — qaytarilgan `task` e’tiborsiz qoladi, `res.json()` chaqirilmagani uchun so‘rov osiladi; interceptor’lar natijani o‘zgartira olmaydi. Tuzatish: `@Res({ passthrough: true }) res: Response` — header qo‘yiladi, javobni esa Nest beradi; yoki ETag’ni interceptor’da qo‘yish.
:::
::::

::: q
1. NestJS Express ustiga qanday arxitektura qo‘shadi va qachon ortiqcha?
2. `imports`, `providers`, `exports` qanday ishlaydi; provider nega boshqa modulda ko‘rinmay qolishi mumkin?
3. DI konteyneri bog‘liqliklarni qanday topadi va yaratadi? Nega `import type` muammo tug‘diradi?
4. `useClass`, `useValue`, `useFactory`, `useExisting` farqlari va interfeys uchun token nega kerak?
5. Provider scope’lari va request holatini saqlashning to‘g‘ri usullari.
6. Dinamik modul nima; `forRoot`, `forFeature`, `forRootAsync` konvensiyasi.
7. Lifecycle hook’lar va `enableShutdownHooks()` ning roli.
8. NestJS 12 dagi ESM o‘zgarishi mavjud loyihalarga qanday ta’sir qiladi?
:::

::: src
- [NestJS: Modules](https://docs.nestjs.com/modules)
- [NestJS: Controllers](https://docs.nestjs.com/controllers)
- [NestJS: Providers](https://docs.nestjs.com/providers)
- [NestJS: Custom providers](https://docs.nestjs.com/fundamentals/custom-providers)
- [NestJS: Injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes)
- [NestJS: Dynamic modules](https://docs.nestjs.com/fundamentals/dynamic-modules)
- [NestJS: Lifecycle events](https://docs.nestjs.com/fundamentals/lifecycle-events)
- [NestJS: Configuration](https://docs.nestjs.com/techniques/configuration)
- [NestJS: Validation (StandardSchemaValidationPipe)](https://docs.nestjs.com/techniques/validation)
- [InfoQ: NestJS 12 — ESM, Standard Schema, observability (2026-10)](https://www.infoq.com/news/2026/10/nestjs-12-observability/)
- [NestJS v12.0.0 release notes](https://github.com/nestjs/nest/releases)
:::
