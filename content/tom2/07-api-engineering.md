---
num: 7
title: API muhandisligi: kontrakt, OpenAPI, versiyalash va loglar
short: API muhandisligi
en: Contracts, OpenAPI, versioning, logging
zone: navy
zonename: Muhandislik
roadmap: 7–8-haftalar
time: 10–12 soat
versions: OpenAPI 3.1 / 3.2 · @nestjs/swagger 12 · Zod 4 · pino 10 · @nestjs/terminus 11
lead: Ishlaydigan endpoint hali yaxshi API emas. Mijozlar unga yillab tayanadi, shuning uchun kontrakt aniq bo‘lishi (sxema va hujjat), u buzilmasligi (versiyalash va CI tekshiruvi), muammo bo‘lganda nima bo‘lganini ko‘rish mumkinligi (tuzilmali log, request id, health check) kerak. Bu bob TaskFlow API’ni “ishlaydi”dan “boshqalar ishonch bilan ishlatadi” darajasiga olib chiqadi.
---

## Kontrakt — bitta manbadan

API kontrakti — mijoz va server o‘rtasidagi kelishuv: qaysi yo‘llar, qanday kiritma, qanday javob, qanday xatolar. Eng katta xavf — kontraktning bir necha joyda (validatsiya kodi, TS tiplari, hujjat, frontend) **alohida** yashashi: ular vaqt o‘tib bir-biridan uzoqlashadi.

::: fig Bitta Zod sxema: validatsiya, tiplar, OpenAPI va mijozlar — hammasi shundan
<!--dg:api_contract-->
:::

| Yondashuv | Qanday | Qachon |
|---|---|---|
| **Code-first** (sxema kodda) | Zod sxema / DTO → OpenAPI avtomatik | Bitta jamoa backend va frontendni yozadi — TaskFlow |
| **Contract-first** (avval OpenAPI) | `openapi.yaml` (yoki TypeSpec) → server stub va mijoz kodi | Ko‘p jamoa, tashqi hamkorlar, API — mahsulot |
| **Aralash** | Kod — manba, lekin OpenAPI repoda saqlanadi va PR’da diff qilinadi | Ko‘p jamoalar uchun amaliy o‘rta yo‘l |

Qaysini tanlamang, **OpenAPI fayli CI’da yaratiladi, repoda turadi va har PR’da oldingisi bilan solishtiriladi** — kontrakt o‘zgarishi ko‘rinadigan qaror bo‘ladi.

## DTO’lar va sxemalar

Bitta resurs uchun odatda bir nechta sxema bo‘ladi — ularni aralashtirish xavfsizlik va qulaylik muammosiga olib keladi.

| Sxema | Kim yuboradi | Nima bor | Nima yo‘q |
|---|---|---|---|
| `CreateTask` | Mijoz | `title`, `priority`, `dueDate`, `assigneeId` | `id`, `status`, `createdBy`, `version` — server qo‘yadi |
| `UpdateTask` | Mijoz | `CreateTask` ning qisman nusxasi + `status` | `id`, `createdBy` |
| `TaskResponse` | Server | Mijozga ko‘rsatiladigan maydonlar | Ichki maydonlar (`deletedAt`, `internalNotes`) |
| `ListTasksQuery` | Mijoz | `limit`, `cursor`, `status`, `sort` | — |

::: api Sxema kompozitsiyasi: .pick() / .omit() / .partial() / .extend() ¦ zod
Mavjud obyekt sxemasidan yangisini yasash — maydonlar bir joyda e’lon qilinadi.

```ts
export const TaskFields = z.object({
  title: z.string().trim().min(1).max(200),
  priority: z.coerce.number().int().min(1).max(3),
  dueDate: z.iso.date().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
})
export const CreateTaskSchema = TaskFields
  .extend({ priority: TaskFields.shape.priority.default(2) })            // standart qiymat faqat yaratishda
  .strict()                                                                // noma’lum maydon — 400
export const UpdateTaskSchema = TaskFields
  .extend({ status: z.enum(['todo', 'doing', 'done']) })
  .partial()
  .strict()
  .refine(v => Object.keys(v).length > 0, 'Hech bo‘lmasa bitta maydon kerak')
export const TaskResponseSchema = TaskFields.extend({
  id: z.string(), status: z.enum(['todo', 'doing', 'done']), version: z.number().int(),
  createdAt: z.date().transform(d => d.toISOString()),
})
export type CreateTask = z.infer<typeof CreateTaskSchema>
```

**Tuzoq:** `.default()` li maydonni `.partial()` qilsangiz ham Zod 4 standart qiymatni qo‘yadi: `PATCH { "status": "done" }` → `{ priority: 2, status: 'done' }` bo‘lib, mavjud `priority` ustidan yoziladi. Shuning uchun standart qiymatlar faqat Create sxemasida.

**class-validator dunyosida** xuddi shu ish `PartialType`, `PickType`, `OmitType`, `IntersectionType` (`@nestjs/swagger` yoki `@nestjs/mapped-types`) bilan qilinadi: `export class UpdateTaskDto extends PartialType(CreateTaskDto) {}`.
:::

::: api io: 'input' va io: 'output' ¦ zod
Bitta sxemaning **kirish** va **chiqish** ko‘rinishi farq qiladi: `priority: … .default(2)` kirishda ixtiyoriy, chiqishda doim bor; `z.coerce.number()` kirishda satrni ham qabul qiladi. OpenAPI’da request body — `input`, javob — `output` ko‘rinishi bilan tasvirlanadi.

```ts
z.toJSONSchema(CreateTaskSchema, { io: 'input' }).required    // ['title']
z.toJSONSchema(CreateTaskSchema, { io: 'output' }).required   // ['title', 'priority']
```
:::

### Javob sxemasi: ortiqcha ma’lumotni chiqarmaslik

OWASP API3 (Broken Object Property Level Authorization) ning yarmi — **ortiqcha ma’lumot oshkor qilish**: entity butunligicha `return` qilinadi, ichidagi `passwordHash`, `resetToken`, boshqa foydalanuvchining e-pochtasi javobga tushadi. Himoya: har endpoint uchun **javob sxemasi**, va u faqat ro‘yxatdagi maydonlarni o‘tkazadi.

::: api Javob sxemasi interceptor’i ¦ o‘z kodingiz / nestjs-zod
Handler natijasini javob sxemasidan o‘tkazadi; sxemada yo‘q maydonlar tashlanadi, turlar (sana → ISO satr) bir xil bo‘ladi.

```ts
export const ResponseSchema = Reflector.createDecorator<z.ZodType>()

@Injectable()
export class ResponseSchemaInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const schema = this.reflector.get(ResponseSchema, ctx.getHandler())
    return schema ? next.handle().pipe(map(data => schema.parse(data))) : next.handle()
  }
}

@ResponseSchema(TaskResponseSchema)
@Get(':id') get(@Param('id') id: string) { return this.tasks.get(id) }
```

**Qachon:** har javob qaytaradigan endpoint’da, ayniqsa foydalanuvchi, to‘lov, tashkilot ma’lumotlarida. **Muqobil:** `ClassSerializerInterceptor` + `@Exclude()` (class-transformer). Sxema `parse` xato bersa — bu **server xatosi** (500): kod kontraktni buzgan, mijoz emas.
:::

## OpenAPI hujjati

OpenAPI — HTTP API’ni mashina o‘qiydigan formatda tasvirlash standarti. Undan hujjat sahifasi, mijoz SDK’lari, mock server, kontrakt testlari va buzuvchi o‘zgarish tekshiruvi yasaladi.

| Versiya | Asosiy farq |
|---|---|
| **3.0** | Eng keng qo‘llab-quvvatlanadi; o‘z sxema dialekti (`nullable: true`) |
| **3.1** (2021) | Sxemalar to‘liq JSON Schema 2020-12 (`type: ['string', 'null']`), webhooks |
| **3.2** (2025-09) | Ierarxik teglar, oqimli javoblar (SSE, JSON Lines) uchun `itemSchema`, `QUERY` metodi; vositalar asta-sekin qo‘shilmoqda |

::: api DocumentBuilder va SwaggerModule ¦ @nestjs/swagger
Controller’lar, dekoratorlar va DTO’lardan OpenAPI hujjatini yig‘adi va UI’ni ulaydi.

```ts
const config = new DocumentBuilder()
  .setTitle('TaskFlow API')
  .setVersion('1.4.0')
  .addBearerAuth()
  .addServer('https://api.taskflow.uz')
  .build()
const document = SwaggerModule.createDocument(app, config, { standardSchemaConverter })   // pastda
SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: 'openapi.json' })            // /docs va /openapi.json
```

**CLI plagini** (`nest-cli.json` → `"plugins": ["@nestjs/swagger"]`) DTO klasslari va metod qaytarish tiplaridan `@ApiProperty` va javob sxemalarini avtomatik qo‘shadi, `introspectComments` bilan JSDoc izohlarini tavsifga aylantiradi.

**Qachon:** har ommaviy yoki jamoalararo API. **Xavfsizlik:** production’da `/docs` ni ochiq qoldirish — qaror; ichki API bo‘lsa autentifikatsiya ortiga yoki faqat staging’da (OWASP API9 — inventarizatsiya).
:::

::: api OpenAPI dekoratorlari ¦ @nestjs/swagger
Plagin chiqara olmagan ma’lumotni qo‘shadi: guruh, tavsif, xato javoblari, xavfsizlik.

| Dekorator | Nima |
|---|---|
| `@ApiTags('tasks')` | Hujjatdagi guruh |
| `@ApiOperation({ summary, description, deprecated })` | Operatsiya tavsifi |
| `@ApiOkResponse` / `@ApiCreatedResponse({ type })` | Muvaffaqiyatli javob sxemasi |
| `@ApiNotFoundResponse()`, `@ApiConflictResponse()` … | Xato javoblari |
| `@ApiBearerAuth()` | Bearer token talab qilinadi |
| `@ApiProperty({ example, description })` | DTO maydoni (plagin bo‘lmasa qo‘lda) |
| `@ApiQuery`, `@ApiParam`, `@ApiHeader` | Qo‘shimcha parametrlar |

```ts
@ApiTags('tasks')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  @Patch(':id')
  @ApiOperation({ summary: 'Vazifani qisman yangilash', description: '`If-Match` bilan optimistic locking (3-bob).' })
  @ApiOkResponse({ description: 'Yangilangan vazifa' })
  @ApiNotFoundResponse() @ApiPreconditionFailedResponse()
  update(@Param('id') id: string, @Body({ schema: UpdateTaskSchema }) dto: UpdateTask) {}
}
```
:::

::: api standardSchemaConverter + zod-openapi ¦ @nestjs/swagger 12
`@Body({ schema })` dagi Standard Schema sxemalarini OpenAPI’ga o‘tkazadi. Konverter o‘zingiz tanlagan kutubxonadan olinadi (Zod uchun — `zod-openapi` ning `createSchema`); `schemaType` — `'input'` yoki `'output'`.

```ts
import { createSchema } from 'zod-openapi'

const standardSchemaConverter: StandardSchemaConverter = (schema, { schemaType }) => {
  if ((schema as any)['~standard']?.vendor !== 'zod') return undefined      // DTO’dan olingan sxemaga qaytish
  const { schema: converted, components } = createSchema(schema as z.ZodType, { io: schemaType, openapiVersion: '3.1.0' })
  return { schema: converted, components }
}
```

Sxemaga hujjat ma’lumoti `.meta()` bilan qo‘shiladi: `z.string().meta({ description: 'Sarlavha', example: 'Hisobot' })`, qayta ishlatiladigan komponent — `.meta({ id: 'Task' })`.
:::

### Hujjatdan foydalanish

| Vosita | Nima qiladi |
|---|---|
| **Scalar** (`@scalar/nestjs-api-reference`) | Zamonaviy hujjat sahifasi va so‘rov yuborish: `app.use('/reference', apiReference({ url: '/openapi.json' }))` |
| **Swagger UI** | `SwaggerModule.setup` bilan keladigan klassik sahifa |
| **openapi-typescript** + `openapi-fetch` | Frontend uchun tiplar: `npx openapi-typescript openapi.json -o src/api/schema.d.ts` — 1-tomdagi Vue ilova API’ni tiplangan chaqiradi |
| **oasdiff** | Ikki versiyani solishtiradi: `oasdiff breaking main.json pr.json --fail-on ERR` — CI’da buzuvchi o‘zgarishni to‘xtatadi |
| **Spectral** | OpenAPI linter: nomlash, xato javoblari, xavfsizlik qoidalari |
| **Prism** | OpenAPI’dan mock server — frontend backend tayyor bo‘lmasdan ishlaydi |

## Versiyalash va eskirish

**Qoida:** versiyani faqat **buzuvchi** o‘zgarish uchun oshiring. Ko‘p o‘zgarishlar buzmaydi:

| Buzmaydi (additive) | Buzadi |
|---|---|
| Javobga yangi maydon | Javobdan maydonni olib tashlash yoki nomini o‘zgartirish |
| Yangi ixtiyoriy kiritma maydoni | Yangi **majburiy** kiritma maydoni |
| Yangi endpoint | Maydon turini o‘zgartirish (`priority: 1` → `"high"`) |
| Yangi enum qiymati — *agar mijozlar noma’lumini to‘g‘ri boshqarsa* | Status kodini, xato formatini, auth sxemasini o‘zgartirish |
| Cheklovni yumshatish (`max 100` → `200`) | Cheklovni qattiqlashtirish (`max 200` → `100`) |

::: api app.enableVersioning() va @Version() ¦ @nestjs/common
Nest’da versiyalash turi: `URI` (`/v1/tasks`), `HEADER` (`X-API-Version: 2`), `MEDIA_TYPE` (`Accept: application/json;v=2`) yoki `CUSTOM`.

```ts
app.setGlobalPrefix('api')
app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })   // /api/v1/...

@Controller({ path: 'tasks', version: '2' })
export class TasksV2Controller {}

@Controller('tasks')
export class TasksController {
  @Get(':id') getV1() {}                        // defaultVersion — 1
  @Version('2') @Get(':id') getV2() {}          // /api/v2/tasks/:id
  @Version(VERSION_NEUTRAL) @Get('health') h() {}
}
```

**Qachon qaysi tur:** URI — eng oddiy, kesh va log’larda ko‘rinadi (ko‘pchilik shuni tanlaydi); header — URL toza, lekin brauzerda sinash qiyinroq. **Tipik xato:** butun API’ni har kichik o‘zgarishda `v2`, `v3` qilish — mijozlar ko‘chib ulgurmaydi, server bir nechta nusxani saqlaydi.
:::

::: fig Eski versiya qanday “o‘ladi”: Deprecation, Sunset va 410
<!--dg:api_lifecycle-->
:::

Eskirish jarayoni: 1) yangi versiya chiqadi; 2) eski versiya javoblariga `Deprecation` (RFC 9745) va `Link: <…>; rel="successor-version"` qo‘shiladi, hujjatda `deprecated: true`; 3) muddat (`Sunset`, RFC 8594) e’lon qilinadi, loglardan kim hali eski versiyani chaqirayotgani kuzatiladi; 4) muddatdan keyin — `410 Gone` va hujjat havolasi.

## Loglar: tuzilmali, bog‘langan, xavfsiz

Production’da log — muammoni tushunishning birinchi manbai. Yaxshi log **tuzilmali** (JSON: mashina filtrlaydi va guruhlaydi), **bog‘langan** (har yozuvda `requestId`, `userId`, `orgId`), **xavfsiz** (sir va shaxsiy ma’lumotsiz) va **o‘lchovli** (darajalar to‘g‘ri).

```json
{"level":"info","time":"2026-12-01T09:14:03.120Z","msg":"request completed","reqId":"0b6c…","userId":"u_42","orgId":"o_7","method":"PATCH","url":"/api/v1/tasks/t_9","statusCode":412,"responseTime":18}
```

| Daraja | Qachon | Misol |
|---|---|---|
| `fatal` | Jarayon ishlay olmaydi | Konfiguratsiya xato, port band |
| `error` | Kutilmagan xato, kimdir tekshirishi kerak | 500, tashqi servis ishlamayapti |
| `warn` | G‘alati, lekin boshqarildi | Qayta urinish, eskirgan API chaqirildi, sekin so‘rov |
| `info` | Muhim biznes/hayot sikli hodisalari | So‘rov tugadi, server ishga tushdi, eksport tayyor |
| `debug` / `trace` | Tafsilot — odatda production’da o‘chiq | SQL, oraliq qiymatlar |

::: api LoggerModule.forRoot({ pinoHttp }) ¦ nestjs-pino
Pino — Node.js’ning eng tez JSON loggeri; `nestjs-pino` uni Nest’ga ulaydi: har HTTP so‘rov uchun avtomatik yozuv (`request completed`), `reqId` va servislardagi barcha log’larga so‘rov kontekstini qo‘shadi (AsyncLocalStorage orqali).

```ts
LoggerModule.forRoot({
  pinoHttp: {
    level: process.env.LOG_LEVEL ?? 'info',
    genReqId: (req, res) => { const id = req.headers['x-request-id'] ?? crypto.randomUUID(); res.setHeader('X-Request-Id', id); return id },
    customProps: req => ({ userId: req.user?.id, orgId: req.user?.orgId }),
    redact: { paths: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token'], censor: '[REDACTED]' },
    transport: process.env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
  },
})

// main.ts
const app = await NestFactory.create(AppModule, { bufferLogs: true })
app.useLogger(app.get(Logger))

// servisda
private readonly logger = new Logger(TasksService.name)        // @nestjs/common — pino’ga yo‘naltiriladi
this.logger.log({ taskId, from: old.status, to: 'done' }, 'Vazifa holati o‘zgardi')
```

**Qachon:** har production API. Oddiyroq variant — Nest’ning o‘zi: `new ConsoleLogger({ json: true })` (Nest 11+). **Tipik xato:** `pino-pretty` ni production’da yoqish — sekin va JSON yo‘qoladi; log’ni faylga yozish — konteynerda stdout’ga yoziladi, yig‘ish infratuzilmaning ishi (3-tom).
:::

::: warn Logga nima tushmasligi kerak
Parollar, token’lar, `Authorization` va `Cookie` header’lari, karta raqamlari, pasport ma’lumotlari, to‘liq so‘rov tanasi. Shaxsiy ma’lumotlar (e-pochta, telefon) — faqat kerak bo‘lsa va qonun talablariga mos (O‘zbekistonning “Shaxsga doir ma’lumotlar to‘g‘risida”gi qonuni, GDPR). Redaksiya — **ro‘yxat bo‘yicha va avtomatik**, qo‘lda “unutmaslik”ka tayanmang.
:::

## Health check’lar

Orkestrator (Docker, Kubernetes, load balancer) ilovaning holatini so‘raydi. Ikki xil savol bor:

| Endpoint | Savol | Nima tekshiriladi | Yiqilsa |
|---|---|---|---|
| **Liveness** `/health/live` | Jarayon tirikmi? | Faqat jarayonning o‘zi (deyarli doim 200) | Konteyner qayta ishga tushiriladi |
| **Readiness** `/health/ready` | Trafik qabul qila oladimi? | Baza, Redis, majburiy bog‘liqliklar | Trafik yuborilmaydi (qayta ishga tushirilmaydi) |

::: api HealthCheckService va @HealthCheck() ¦ @nestjs/terminus
Bir nechta tekshiruvni parallel bajaradi va standart javob qaytaradi: `{ status: 'ok' | 'error', info, error, details }`; biror tekshiruv yiqilsa — `503`.

```ts
@Public()
@Controller('health')
export class HealthController {
  constructor(private health: HealthCheckService, private db: PrismaHealthIndicator, private prisma: PrismaService, private memory: MemoryHealthIndicator) {}

  @Get('live') live() { return { status: 'ok' } }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.db.pingCheck('database', this.prisma, { timeout: 1_000 }),
      () => this.memory.checkHeap('heap', 512 * 1024 * 1024),
    ])
  }
}
```

**Tipik xato:** liveness’da bazani tekshirish — baza bir daqiqa ishlamasa, barcha konteynerlar qayta ishga tushadi va muammo kattalashadi. Tashqi (uchinchi tomon) servislarni readiness’ga qo‘shish ham xuddi shunday xavfli.
:::

## Fayl yuklash

::: api FileInterceptor + @UploadedFile(ParseFilePipe) ¦ @nestjs/platform-express
`multipart/form-data` dan faylni oladi (ostida multer) va tekshiradi.

```ts
@Post(':id/attachments')
@UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
upload(
  @Param('id') id: string,
  @UploadedFile(new ParseFilePipe({
    validators: [
      new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
      new FileTypeValidator({ fileType: /^(image\/(png|jpeg|webp)|application\/pdf)$/ }),
    ],
  })) file: Express.Multer.File,
) { return this.attachments.save(id, file) }
```

**Xavfsizlik:** hajm chegarasi multer darajasida (xotiraga to‘liq o‘qilmasdan to‘xtaydi); tur — fayl boshidagi baytlar (magic number) bo‘yicha, mijoz yuborgan `Content-Type` ga emas (Nest 11+ `FileTypeValidator` shunday qiladi); fayl nomini saqlashda ishlatmang (path traversal — 2-bob); katta fayllar xotiraga emas, oqim bilan obyekt omboriga (3-tom, S3 presigned URL).
:::

::: rare
- **`compression()`** — javobni siqish; odatda reverse proxy (Nginx, CDN) qiladi, Node’da CPU sarflanadi. [Hujjat](https://docs.nestjs.com/techniques/compression)
- **TypeSpec** — Microsoft’ning API tavsiflash tili, OpenAPI’ga kompilyatsiya qilinadi; contract-first uchun. [typespec.io](https://typespec.io/)
- **Arazzo** — OpenAPI ustidan ko‘p qadamli ish oqimlarini tasvirlash (OpenAPI Initiative). [Spec](https://spec.openapis.org/arazzo/latest.html)
- **`@nestjs/event-emitter`** — modullar orasida hodisalar (`task.completed`), 11-bobda. [Hujjat](https://docs.nestjs.com/techniques/events)
- **`HttpModule`** (axios) — tashqi API’larga so‘rov; Node 26 da `fetch` + `AbortSignal.timeout()` ko‘pincha yetadi. [Hujjat](https://docs.nestjs.com/techniques/http-module)
- **JSON:API, HAL** — javob formatlari standartlari; kam loyihada kerak. [jsonapi.org](https://jsonapi.org/)
:::

## Muqobillar

| Yondashuv | Kontrakt | Qachon |
|---|---|---|
| **REST + OpenAPI** (shu bob) | OpenAPI hujjat | Ommaviy va jamoalararo API, keng vositalar |
| **GraphQL** (`@nestjs/graphql`) | SDL sxema | Ko‘p turli mijozlar, ma’lumot grafini erkin so‘rash |
| **tRPC / oRPC** | TypeScript tiplari (oRPC — OpenAPI ham) | Monorepo, bitta jamoa, faqat TS mijozlar |
| **gRPC** | Protobuf | Servislar orasida, yuqori unumdorlik, oqimlar |

## Tipik xatolar

1. **Entity’ni to‘g‘ridan-to‘g‘ri qaytarish** — ichki maydonlar sizadi (API3).
2. **Bitta DTO hammasi uchun** — mijoz `id`, `status`, `createdBy` ni yuborib qo‘ya oladi.
3. **Hujjat qo‘lda yoziladi** — bir oyda koddan ajraladi.
4. **OpenAPI CI’da tekshirilmaydi** — buzuvchi o‘zgarish mijozlardan bilinadi.
5. **Har o‘zgarishda yangi versiya** yoki aksincha — buzuvchi o‘zgarish versiyasiz.
6. **`console.log` bilan log** — darajasiz, kontekstsiz, tuzilmasiz.
7. **Token va parollarni loglash**; to‘liq body’ni loglash.
8. **Liveness’da bazani tekshirish.**
9. **Fayl turini kengaytma yoki `Content-Type` bo‘yicha tekshirish.**

## Xavfsizlik

- **API3:** kiritma — `strict` sxema (mass assignment), chiqish — javob sxemasi (ortiqcha ma’lumot).
- **API9 (inventarizatsiya):** OpenAPI — barcha endpoint’lar ro‘yxati; eski versiyalar va “unutilgan” debug yo‘llar hujjatda ko‘rinadi va muddat bilan o‘chiriladi.
- **API4:** body, fayl, `limit` uchun yuqori chegara; sxemada `max`.
- **Loglar:** redaksiya ro‘yxati, `requestId` bilan xato javobini logga bog‘lash; log’ga kirish huquqi ham cheklangan.
- **Hujjat sahifasi** production’da ochiq bo‘lsa, unda maxfiy ichki endpoint yoki misol token’lar bo‘lmasin.

::: new 2025–2026
- **OpenAPI 3.2** (2025-09) — ierarxik teglar, oqimli javoblar uchun `itemSchema`, `QUERY` metodi; vositalar qo‘shilmoqda, ko‘p loyihalar hozircha 3.1 da.
- **@nestjs/swagger 12** — ESM, `standardSchemaConverter` (Zod/Valibot sxemalari hujjatga), 3.0/3.1 uchun `nullable` yozilishi o‘zgardi — saqlangan OpenAPI snapshot’larni qayta tekshiring.
- **RFC 9745** (2025) — `Deprecation` header’i standart bo‘ldi.
- **Zod 4** — o‘rnatilgan `z.toJSONSchema()` (`draft-2020-12`, `openapi-3.0` nishonlari, `io: input/output`), `.meta()` bilan hujjat ma’lumotlari.
- **Nest 11+** — `ConsoleLogger({ json: true })`, `FileTypeValidator` magic number bo‘yicha.
:::

## Mashqlar

:::: ex oson | Yondashuvni tanlang
Code-first, contract-first yoki aralash: 1) TaskFlow — bitta jamoa, Vue frontend va Nest backend bitta monorepo’da; 2) bank hamkorlarga to‘lov API’si beradi, hamkorlar integratsiyani backend tayyor bo‘lishidan oldin boshlashi kerak; 3) 6 ta mikroservis, har biri boshqa jamoada, bir-birini chaqiradi.
::: ans
1) Code-first (Zod sxema → OpenAPI), OpenAPI repoda va CI’da diff. 2) Contract-first: OpenAPI (yoki TypeSpec) avval kelishiladi, Prism bilan mock beriladi. 3) Aralash yoki contract-first: har servis OpenAPI’ni nashr qiladi, iste’molchilar oasdiff/kontrakt testlari bilan himoyalanadi (yoki ichki aloqa uchun gRPC + protobuf).
:::
::::

:::: ex oson | DTO’larni ajrating
`Project` resursi: `id`, `orgId`, `name`, `description`, `ownerId`, `archived`, `createdAt`, `internalBillingCode`. `CreateProject`, `UpdateProject` va `ProjectResponse` sxemalarida qaysi maydonlar bo‘ladi? Nega?
::: ans
`CreateProject`: `name`, `description` (`orgId` — URL yoki token’dagi joriy tashkilotdan, `ownerId` — joriy foydalanuvchi, mijozdan olinmaydi). `UpdateProject`: `name`, `description`, `archived` — barchasi ixtiyoriy, `strict`. `ProjectResponse`: `id`, `orgId`, `name`, `description`, `ownerId`, `archived`, `createdAt` (ISO satr). `internalBillingCode` hech qayerda — ichki maydon. Server qo‘yadigan maydonlarni mijozdan qabul qilish — mass assignment.
:::
::::

:::: ex o‘rta | Javob sxemasi
`UserResponse` Zod sxemasini va `toResponse(entity)`, `toListResponse(items, meta)` funksiyalarini yozing: faqat `id`, `email`, `name`, `role`, `createdAt` (ISO satr); `passwordHash`, `resetToken` va boshqa noma’lum maydonlar chiqmasin; ro‘yxat — `{ data: [...], meta }`.
::: ans
```js
const UserResponse = z.object({
  id: z.string(), email: z.string(), name: z.string(), role: z.enum(['member', 'admin']),
  createdAt: z.date().transform(d => d.toISOString()),
})
const toResponse = entity => UserResponse.parse(entity)
const toListResponse = (items, meta) => ({ data: items.map(toResponse), meta })
```
`z.object` noma’lum maydonlarni tashlaydi — javob uchun aynan shu kerak (kirishda esa `strict`). Entity’ga yangi maxfiy maydon qo‘shilsa ham u javobga tushmaydi.
:::
::::

:::: ex o‘rta | Saralash va filtr query’si
`parseListQuery(query)` yozing: `limit` (1–100, standart 20), `sort` — vergulli ro‘yxat, `-` kamayish (`-createdAt,priority` → `[{ field: 'createdAt', dir: 'desc' }, { field: 'priority', dir: 'asc' }]`), faqat `createdAt`, `priority`, `dueDate` ruxsat; `status` — vergulli, faqat `todo | doing | done`. Xatoda `status: 400` va maydonlar ro‘yxati.
::: ans
```js
const SORTABLE = ['createdAt', 'priority', 'dueDate']
const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional().transform((s, ctx) => {
    if (!s) return [{ field: 'createdAt', dir: 'desc' }]
    return s.split(',').map(part => {
      const dir = part.startsWith('-') ? 'desc' : 'asc'
      const field = part.replace(/^[-+]/, '')
      if (!SORTABLE.includes(field)) ctx.addIssue({ code: 'custom', message: `Saralab bo‘lmaydi: ${field}` })
      return { field, dir }
    })
  }),
  status: z.string().optional().transform(s => s?.split(',').filter(Boolean)).pipe(z.array(z.enum(['todo', 'doing', 'done'])).optional()),
})
function parseListQuery(query) {
  const r = ListQuery.safeParse(query)
  if (!r.success) throw Object.assign(new Error('Query xato'), { status: 400, errors: r.error.issues.map(i => i.path.join('.') || 'query') })
  return r.data
}
```
Ruxsat ro‘yxati muhim: aks holda `sort=passwordHash` kabi so‘rovlar ichki ustunlar haqida ma’lumot beradi yoki indekssiz saralash bilan bazani yuklaydi.
:::
::::

:::: ex o‘rta | OpenAPI operatsiyasi
`buildOperation({ summary, body, responses })` yozing: Zod sxemalardan OpenAPI 3.1 operatsiya obyektini yasasin — `requestBody` uchun `io: 'input'`, javoblar uchun `io: 'output'` (`z.toJSONSchema`), `$schema` kaliti olib tashlansin, har javobda `description` (status matni).
::: ans
```js
const TEXT = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 404: 'Not Found', 422: 'Unprocessable Entity' }
const toSchema = (s, io) => { const { $schema, ...rest } = z.toJSONSchema(s, { io }); return rest }
function buildOperation({ summary, body, responses = {} }) {
  const op = { summary, responses: {} }
  if (body) op.requestBody = { required: true, content: { 'application/json': { schema: toSchema(body, 'input') } } }
  for (const [code, schema] of Object.entries(responses)) {
    op.responses[code] = { description: TEXT[code] ?? 'Response', ...(schema && { content: { 'application/json': { schema: toSchema(schema, 'output') } } }) }
  }
  return op
}
```
:::
::::

:::: ex o‘rta | Log redaksiyasi
`redact(obj, paths)` yozing: nuqtali yo‘llar (`req.headers.authorization`), `*` — bir darajadagi istalgan kalit yoki massiv indeksi (`*.password`, `items.*.token`). Topilgan qiymat `'[REDACTED]'` ga almashsin, yo‘q yo‘l — e’tiborsiz; asl obyekt **o‘zgarmasin**.
::: ans
```js
function redact(obj, paths) {
  const clone = structuredClone(obj)
  const walk = (node, parts) => {
    if (node === null || typeof node !== 'object') return
    const [head, ...rest] = parts
    const keys = head === '*' ? Object.keys(node) : (Object.hasOwn(node, head) ? [head] : [])
    for (const k of keys) {
      if (rest.length === 0) node[k] = '[REDACTED]'
      else walk(node[k], rest)
    }
  }
  for (const p of paths) walk(clone, p.split('.'))
  return clone
}
```
Pino’ning `redact` opsiyasi xuddi shunday ishlaydi (tezroq — yo‘llarni oldindan kompilyatsiya qiladi).
:::
::::

:::: ex o‘rta | Deprecation middleware
Express uchun `deprecate({ deprecatedAt, sunsetAt, successor, docs })` yozing: `sunsetAt < deprecatedAt` — yaratishda xato; Sunset’gacha — `Deprecation: @<unix soniya>`, `Sunset: <HTTP-date>`, `Link: <successor>; rel="successor-version", <docs>; rel="deprecation"; type="text/html"` va `next()`; Sunset’dan keyin — `410` problem javobi (`Link` bilan).
::: ans
```js
function deprecate({ deprecatedAt, sunsetAt, successor, docs }) {
  if (sunsetAt < deprecatedAt) throw new Error('Sunset Deprecation’dan oldin bo‘lishi mumkin emas')
  const link = `<${successor}>; rel="successor-version", <${docs}>; rel="deprecation"; type="text/html"`
  return (req, res, next) => {
    res.set('Link', link)
    if (Date.now() >= sunsetAt.getTime()) {
      return res.status(410).type('application/problem+json').json({ type: 'about:blank', title: 'Gone', status: 410, detail: `Bu versiya o‘chirildi. Yangisi: ${successor}` })
    }
    res.set('Deprecation', '@' + Math.floor(deprecatedAt.getTime() / 1000))
    res.set('Sunset', sunsetAt.toUTCString())
    next()
  }
}
```
:::
::::

:::: ex qiyin | Buzuvchi o‘zgarish detektori
`diffSchemas(oldS, newS, direction)` yozing (oasdiff’ning kichik nusxasi): JSON Schema obyektlari (`type`, `properties`, `required`, ichma-ich obyektlar — nuqtali yo‘l). `direction: 'request'` — buzadi: maydon olib tashlandi, tur o‘zgardi, yangi majburiy maydon yoki maydon majburiy bo‘ldi; xavfsiz: yangi ixtiyoriy maydon, majburiy → ixtiyoriy. `'response'` — buzadi: olib tashlandi, tur o‘zgardi, majburiy → ixtiyoriy; xavfsiz: yangi maydon, ixtiyoriy → majburiy. Natija: `{ breaking: [...], safe: [...] }` — xabarlar `removed: a.b`, `type: a (integer→string)`, `required: a`, `optional: a`, `added: a`.
::: ans
```js
function diffSchemas(oldS, newS, direction) {
  const out = { breaking: [], safe: [] }
  const add = (isBreaking, msg) => out[isBreaking ? 'breaking' : 'safe'].push(msg)
  const req = direction === 'request'
  const walk = (o, n, prefix) => {
    const op = o.properties ?? {}, np = n.properties ?? {}
    const oReq = new Set(o.required ?? []), nReq = new Set(n.required ?? [])
    for (const k of Object.keys(op)) {
      const path = prefix + k
      if (!(k in np)) { add(true, `removed: ${path}`); continue }
      if (op[k].type !== np[k].type) { add(true, `type: ${path} (${op[k].type}→${np[k].type})`); continue }
      if (!oReq.has(k) && nReq.has(k)) add(req, `required: ${path}`)
      if (oReq.has(k) && !nReq.has(k)) add(!req, `optional: ${path}`)
      if (op[k].type === 'object') walk(op[k], np[k], path + '.')
    }
    for (const k of Object.keys(np)) {
      if (k in op) continue
      add(req && nReq.has(k), `added: ${prefix + k}`)
    }
  }
  walk(oldS, newS, '')
  return out
}
```
Haqiqiy oasdiff 300 dan ortiq qoidani tekshiradi (enum, format, chegaralar, parametrlar, status kodlar) — CI’da shuni ishlating, lekin mantiq shu.
:::
::::

:::: ex o‘rta | Readiness agregatori
`checkHealth(checks, { timeoutMs })` yozing: `checks` — `{ nomi: async () => {...} }`; hammasi **parallel**; har biri `timeoutMs` dan oshsa — `down` (`message: 'timeout'`); natija `{ status: 'ok' | 'error', info: { nomi: { status: 'up' } }, error: { nomi: { status: 'down', message } }, httpStatus: 200 | 503 }`.
::: ans
```js
async function checkHealth(checks, { timeoutMs = 1000 } = {}) {
  const withTimeout = fn => {
    let t
    return Promise.race([
      Promise.resolve().then(fn),
      new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), timeoutMs) }),
    ]).finally(() => clearTimeout(t))
  }
  const names = Object.keys(checks)
  const results = await Promise.allSettled(names.map(n => withTimeout(checks[n])))
  const info = {}, error = {}
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') info[names[i]] = { status: 'up' }
    else error[names[i]] = { status: 'down', message: r.reason?.message ?? String(r.reason) }
  })
  const ok = Object.keys(error).length === 0
  return { status: ok ? 'ok' : 'error', info, error, httpStatus: ok ? 200 : 503 }
}
```
:::
::::

:::: ex oson | Log darajasini tanlang
Qaysi daraja: 1) server 3000-portda ishga tushdi; 2) Telegram API’ga so‘rov 2-urinishda muvaffaqiyatli bo‘ldi; 3) baza ulanishi yo‘qoldi, 500 qaytdi; 4) `JWT_SECRET` yo‘q, ilova to‘xtadi; 5) SQL so‘rov matni va parametrlari; 6) mijoz eskirgan `/v1` ni chaqirdi; 7) foydalanuvchi parolini xato kiritdi.
::: ans
1) `info`. 2) `warn` (qayta urinish — kuzatish kerak, lekin boshqarildi). 3) `error`. 4) `fatal`. 5) `debug` (production’da o‘chiq; parametrlarda shaxsiy ma’lumot bo‘lishi mumkin). 6) `warn` (yoki `info` + metrika) — kim ko‘chmaganini bilish uchun. 7) `info` yoki xavfsizlik audit logi (parolning o‘zisiz!) — ketma-ket ko‘p urinish bo‘lsa `warn` va rate limit (10-bob).
:::
::::

:::: ex o‘rta | Endpoint’ni to‘liq hujjatlang
`POST /api/v1/projects/:projectId/tasks` uchun: tag, qisqa tavsif, Bearer auth, body sxemasi, `201` javob sxemasi, `400`, `401`, `403`, `404` javoblari va `Location` header’i. Nest dekoratorlari bilan yozing.
::: ans
```ts
@ApiTags('tasks')
@ApiBearerAuth()
@Controller('projects/:projectId/tasks')
export class ProjectTasksController {
  @Post()
  @ApiOperation({ summary: 'Loyihada vazifa yaratish' })
  @ApiParam({ name: 'projectId', example: 'p_8f2k' })
  @ApiCreatedResponse({
    description: 'Yaratildi',
    headers: { Location: { description: 'Yangi vazifa manzili', schema: { type: 'string' } } },
  })
  @ApiBadRequestResponse({ description: 'Validatsiya xatosi (problem+json)' })
  @ApiUnauthorizedResponse() @ApiForbiddenResponse() @ApiNotFoundResponse({ description: 'Loyiha topilmadi' })
  create(@Param('projectId') projectId: string, @Body({ schema: CreateTaskSchema }) dto: CreateTask) {}
}
```
Body va javob sxemalari `standardSchemaConverter` orqali Zod’dan keladi; `@ResponseSchema(TaskResponseSchema)` ham qo‘shilsa, hujjat va haqiqiy javob bir xil bo‘ladi.
:::
::::

::: q
1. Kontrakt nega bitta manbadan bo‘lishi kerak; code-first va contract-first qachon tanlanadi?
2. Create, Update va Response sxemalari nega alohida; mass assignment va ortiqcha ma’lumot oshkor qilish qanday oldi olinadi?
3. `io: 'input'` va `io: 'output'` farqi OpenAPI’da qanday ko‘rinadi?
4. Qaysi o‘zgarishlar buzuvchi? So‘rov va javob uchun “majburiy ↔ ixtiyoriy” nega teskari?
5. Versiyalash turlari va eskirish jarayoni; `Deprecation` va `Sunset` header’lari.
6. Yaxshi log qanday bo‘ladi; nimalar loglanmaydi?
7. Liveness va readiness farqi; nega liveness’da baza tekshirilmaydi?
8. Fayl yuklashda qaysi tekshiruvlar majburiy?
:::

::: src
- [OpenAPI Specification 3.2.0](https://spec.openapis.org/oas/v3.2.0.html)
- [NestJS: OpenAPI (Swagger)](https://docs.nestjs.com/openapi/introduction)
- [@nestjs/swagger 12.0.0 release](https://newreleases.io/project/github/nestjs/swagger/release/12.0.0)
- [Zod: JSON Schema](https://zod.dev/json-schema)
- [zod-openapi](https://github.com/samchungy/zod-openapi)
- [Scalar: NestJS integratsiyasi](https://scalar.com/products/api-references/integrations/nestjs)
- [openapi-typescript](https://openapi-ts.dev/)
- [oasdiff](https://github.com/oasdiff/oasdiff)
- [NestJS: Versioning](https://docs.nestjs.com/techniques/versioning)
- [RFC 9745: The Deprecation HTTP Response Header Field](https://www.rfc-editor.org/rfc/rfc9745.html)
- [RFC 8594: The Sunset HTTP Header Field](https://www.rfc-editor.org/rfc/rfc8594.html)
- [nestjs-pino](https://github.com/iamolegga/nestjs-pino)
- [Pino: redaction](https://getpino.io/#/docs/redaction)
- [NestJS: Health checks (Terminus)](https://docs.nestjs.com/recipes/terminus)
- [NestJS: File upload](https://docs.nestjs.com/techniques/file-upload)
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
:::
