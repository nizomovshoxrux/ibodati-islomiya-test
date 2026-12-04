---
num: 8
title: Autentifikatsiya: parollar, sessiyalar, JWT, refresh token’lar va passkey’lar
short: Autentifikatsiya
en: Authentication
zone: coral
zonename: Xavfsizlik
roadmap: 12-hafta
time: 12–14 soat
versions: NIST SP 800-63B-4 · RFC 8725 · RFC 9700 · Argon2id · jose 6 · @nestjs/jwt · SimpleWebAuthn 13
lead: Autentifikatsiya — “bu so‘rovni kim yubordi?” savoliga ishonchli javob. Xatosi qimmat: OWASP API Top 10 da u 2-o‘rinda (API2:2023 Broken Authentication). Bu bobda TaskFlow uchun to‘liq tizim quriladi — parolni to‘g‘ri saqlash, foydalanuvchi borligini oshkor qilmaydigan login, qisqa umrli access token va rotatsiya qilinadigan refresh token, xavfsiz cookie’lar, CSRF himoyasi, parolni tiklash, ikki bosqichli kirish (TOTP), passkey’lar va “Google bilan kirish”.
---

## Atamalar

| Atama | Savol | TaskFlow’da |
|---|---|---|
| **Identifikatsiya** | Kim ekanini aytyapti? | E-pochta kiritildi |
| **Autentifikatsiya** (authN) | Haqiqatan o‘shami? | Parol, TOTP kodi yoki passkey tekshirildi |
| **Avtorizatsiya** (authZ) | Bunga ruxsati bormi? | 9-bob: rol, tashkilot, egalik |
| **Sessiya** | Har so‘rovda qayta isbotlamaslik | Cookie’dagi sessiya ID yoki token |
| **Omil** (factor) | Nima bilan isbotlaydi? | Bilim (parol), egalik (telefon, kalit), xususiyat (barmoq izi) |

## Parollarni saqlash

Parol **hech qachon** ochiq yoki shifrlangan holda saqlanmaydi — faqat **sekin, tuzli xesh** sifatida. Shifrlangan bo‘lsa kalit bilan ochiladi; oddiy SHA-256 esa juda tez — bitta GPU sekundiga milliardlab variantni sinaydi. Parol xesh funksiyalari ataylab sekin va xotira talab qiladi.

| Algoritm | OWASP minimal sozlamasi | Izoh |
|---|---|---|
| **Argon2id** | `m=19 MiB, t=2, p=1` (yoki `m=46 MiB, t=1, p=1`) | Birinchi tanlov; xotiraga qattiq — GPU hujumiga chidamli |
| **scrypt** | `N=2^17, r=8, p=1` | Argon2 bo‘lmasa |
| **bcrypt** | cost ≥ 10 | Eski tizimlar; parolning faqat birinchi **72 bayti** hisobga olinadi |
| **PBKDF2-HMAC-SHA256** | 600 000 iteratsiya | FIPS talab qilinsa; WebCrypto’da mavjud |

::: api argon2.hash() / verify() / needsRehash() ¦ argon2 (npm)
Argon2id xeshini **PHC formatida** qaytaradi — algoritm, sozlamalar, tuz va xesh bitta satrda; tekshirishda sozlamalar shu satrdan o‘qiladi.

```ts
import argon2 from 'argon2'

const OPTS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 }
const hash = await argon2.hash(password.normalize('NFC'), OPTS)
// $argon2id$v=19$m=19456,t=2,p=1$Q2xhdWRlU2FsdA$7n8…

const ok = await argon2.verify(user.passwordHash, password.normalize('NFC'))
if (ok && argon2.needsRehash(user.passwordHash, OPTS)) {
  await users.update(user.id, { passwordHash: await argon2.hash(password.normalize('NFC'), OPTS) })   // login paytida jim yangilash
}
```

**Qachon:** har parol saqlanadigan joyda. **`needsRehash`** — sozlamalarni oshirganingizda eski xeshlar foydalanuvchi keyingi kirganda yangilanadi. **Tipik xato:** `argon2.hash` ni sinxron variant bilan yoki juda katta xotira bilan chaqirish — event loop yoki server xotirasi to‘ladi; login endpoint’i rate limit ostida bo‘lsin (10-bob).
:::

::: note Node.js’ning o‘zida ham bor
Node 24.7+ da `crypto.argon2()` va `argon2Sync()` qo‘shildi (hozircha *release candidate*). U xom kalit (`Buffer`) qaytaradi — PHC satrini, tuzni va tekshirishni o‘zingiz yozasiz. Production’da hozircha `argon2` (yoki `@node-rs/argon2`) paketi qulayroq.
:::

### Parol siyosati: NIST SP 800-63B-4 (2025)

| Qoida | NIST talabi |
|---|---|
| Minimal uzunlik | Yagona omil bo‘lsa **15**, MFA bilan **8** belgi |
| Maksimal uzunlik | Kamida **64** belgiga ruxsat; kesib tashlamaslik |
| Tarkib qoidalari (“katta harf, raqam, belgi”) | **Taqiqlanadi** |
| Davriy almashtirish (“har 90 kunda”) | **Taqiqlanadi** — faqat buzilganlik belgisi bo‘lsa |
| Qora ro‘yxat | **Majburiy**: sizib chiqqan, lug‘at, servis nomi (`taskflow2026`) |
| Paste va parol menejerlari | Ruxsat berilishi kerak |
| Maslahat (hint), maxfiy savollar | **Taqiqlanadi** |
| Unicode | Har code point — bitta belgi; NFC normalizatsiya tavsiya |

Sizib chiqqan parollarni tekshirish uchun **Have I Been Pwned** ning k-anonimlik API’si: parolning SHA-1 xeshining faqat birinchi 5 belgisi yuboriladi (`GET https://api.pwnedpasswords.com/range/5BAA6`), javobdagi qolgan qismlar mahalliy solishtiriladi — parol hech qayerga ketmaydi.

## Login: foydalanuvchini oshkor qilmasdan

Login javobi hujumchiga “bu e-pochta ro‘yxatdan o‘tganmi?” degan savolga javob bermasligi kerak (**user enumeration**). Bu uch joyda sizadi:

1. **Xabar:** “Foydalanuvchi topilmadi” va “Parol xato” — ikki xil matn. To‘g‘risi: bitta xabar — “E-pochta yoki parol noto‘g‘ri”.
2. **Vaqt:** foydalanuvchi yo‘q bo‘lsa javob darhol, bor bo‘lsa — argon2 tufayli 50 ms keyin. To‘g‘risi: yo‘q foydalanuvchi uchun ham **soxta xesh** bilan `verify` chaqiriladi.
3. **Boshqa oqimlar:** ro‘yxatdan o‘tish (“bu e-pochta band”), parolni tiklash (“bunday foydalanuvchi yo‘q”). Tiklashda doim: “Agar bu manzil ro‘yxatdan o‘tgan bo‘lsa, xat yuborildi”.

Bundan tashqari: login’ga **rate limit** (IP va e-pochta bo‘yicha, 10-bob), muvaffaqiyatsiz urinishlar **audit log**’i, credential stuffing’ga qarshi MFA va sizib chiqqan parollar tekshiruvi. Hisobni to‘liq bloklash (lockout) ehtiyotkorlik bilan — hujumchi uni boshqalarni bloklash uchun ishlatishi mumkin; progressiv kechikish xavfsizroq.

## Sessiya yoki token?

Login muvaffaqiyatli bo‘lgach, server keyingi so‘rovlarda foydalanuvchini qanday taniydi?

| | Server sessiyasi (cookie’da ID) | Token (JWT) |
|---|---|---|
| Holat qayerda | Serverda (Redis/baza): `sid → { userId, … }` | Token ichida (imzolangan claims) |
| Har so‘rovda | Ombordan o‘qish | Faqat imzoni tekshirish |
| Bekor qilish | Darhol: yozuvni o‘chirish | Qiyin: muddat tugashini kutish yoki qora ro‘yxat |
| Bir nechta servis | Hammasi bitta omborga qaraydi | Har servis o‘zi tekshiradi (ochiq kalit, JWKS) |
| Mijoz | Brauzer (cookie avtomatik) | Brauzer, mobil, servis-servis |
| CSRF | Himoya kerak (SameSite, Fetch Metadata) | `Authorization` header’da bo‘lsa — yo‘q |
| Qachon | Bitta veb-ilova, monolit, “hammasini chiqarish” muhim | Mobil + veb, bir nechta servis, uchinchi tomon API |

**TaskFlow qarori:** qisqa umrli **access JWT** (15 daqiqa, `Authorization` header’da, SPA xotirasida) + **refresh token** (tasodifiy satr, bazada xeshi, HttpOnly cookie’da, rotatsiya bilan). Bu ikkala dunyoning yaxshi tomonlarini oladi: API so‘rovlari bazaga murojaat qilmaydi, sessiyani esa refresh token orqali darhol bekor qilish mumkin.

## JWT

::: fig JWT tuzilishi: uch qism, nuqta bilan ajratilgan
<!--dg:jwt_anatomy-->
:::

| Claim | Ma’nosi | Majburiymi |
|---|---|---|
| `sub` | Kim haqida (foydalanuvchi ID) | Ha |
| `exp` / `iat` / `nbf` | Tugash / berilgan / kuchga kirish vaqti (Unix soniya) | `exp` — ha |
| `iss` | Kim berdi (`taskflow`) | Tavsiya |
| `aud` | Kim uchun (`taskflow-api`) — boshqa servisga mo‘ljallangan token qabul qilinmaydi | Tavsiya |
| `jti` | Token ID — bekor qilish ro‘yxati uchun | Ixtiyoriy |
| Maxsus | `org`, `role`, `ver` (token versiyasi) | Minimal |

::: warn RFC 8725: JWT tuzoqlari
- **`alg: none`** — imzosiz token; tekshiruvchi `alg` ni **o‘zi belgilashi** kerak (ruxsat ro‘yxati), header’ga ishonmasligi.
- **Algoritm almashtirish** — RS256 ochiq kaliti HS256 sirlari sifatida ishlatiladi; har kalit faqat bitta algoritm bilan.
- **Zaif sir** — HS256 uchun kamida 32 bayt tasodifiy; `secret123` oflayn sindiriladi.
- **`exp` yo‘q yoki uzun** — o‘g‘irlangan token abadiy ishlaydi.
- **Payload’da sir** — u shifrlanmagan; parol, shaxsiy ma’lumot qo‘yilmaydi.
- **`kid` orqali injeksiya** — kalit ID’sini fayl yo‘li yoki SQL’ga qo‘ymang; faqat ma’lum kalitlar ro‘yxatidan tanlang.
:::

::: api SignJWT / jwtVerify ¦ jose
Zamonaviy, bog‘liqliksiz JWT kutubxonasi (Node, brauzer, Deno, Bun, edge — hammasida Web Crypto ustida).

```ts
import { SignJWT, jwtVerify } from 'jose'
const secret = new TextEncoder().encode(config.getOrThrow('JWT_SECRET'))   // ≥ 32 bayt

const access = await new SignJWT({ org: user.orgId, role: user.role, ver: user.tokenVersion })
  .setProtectedHeader({ alg: 'HS256', kid: '2026-11' })
  .setSubject(user.id)
  .setIssuer('taskflow').setAudience('taskflow-api')
  .setIssuedAt().setExpirationTime('15m')
  .sign(secret)

const { payload } = await jwtVerify(token, secret, {
  algorithms: ['HS256'],            // ruxsat ro‘yxati — majburiy
  issuer: 'taskflow', audience: 'taskflow-api',
  clockTolerance: 5,                // serverlar soati farqi, soniya
})
```

**Bir nechta servis bo‘lsa:** asimmetrik algoritm (`EdDSA` yoki `ES256`): auth servis yopiq kalit bilan imzolaydi, boshqalar ochiq kalitni JWKS’dan oladi (`createRemoteJWKSet(new URL('https://auth.taskflow.uz/.well-known/jwks.json'))`). Kalit almashtirish — `kid` bilan: yangi kalit qo‘shiladi, eski token’lar muddati tugaguncha eski kalit ham ro‘yxatda qoladi.
:::

::: api JwtModule / JwtService ¦ @nestjs/jwt
Nest uchun o‘ram (ostida `jsonwebtoken`): `signAsync(payload, options?)`, `verifyAsync(token, options?)`.

```ts
JwtModule.registerAsync({
  global: true,
  inject: [ConfigService],
  useFactory: (c: ConfigService) => ({
    secret: c.getOrThrow('JWT_SECRET'),
    signOptions: { algorithm: 'HS256', expiresIn: '15m', issuer: 'taskflow', audience: 'taskflow-api' },
    verifyOptions: { algorithms: ['HS256'], issuer: 'taskflow', audience: 'taskflow-api', clockTolerance: 5 },
  }),
})

const token = await this.jwt.signAsync({ sub: user.id, org: user.orgId, role: user.role, ver: user.tokenVersion })
const payload = await this.jwt.verifyAsync<AccessPayload>(token)     // xato → UnauthorizedException’ga aylantiring
```
:::

## Access va refresh token’lar

::: fig Refresh token rotatsiyasi: o‘g‘irlangan eski token ishlatilsa, butun sessiya oilasi yopiladi
<!--dg:auth_refresh-->
:::

| | Access token | Refresh token |
|---|---|---|
| Format | JWT | Tasodifiy 32 bayt (base64url) — JWT shart emas |
| Umri | 5–15 daqiqa | 7–30 kun (sirpanuvchi yoki mutlaq) |
| Qayerda (SPA) | JavaScript xotirasida (o‘zgaruvchi) | `HttpOnly; Secure; SameSite=Strict` cookie, `Path=/api/auth` |
| Serverda | Saqlanmaydi | Bazada **xeshi**: `userId, familyId, expiresAt, usedAt, revokedAt, userAgent` |
| Bekor qilish | `ver` claim (foydalanuvchi `tokenVersion` i oshiriladi) yoki kutish | Darhol: yozuv bekor |

**Rotatsiya:** har `/auth/refresh` da eski refresh “ishlatilgan” deb belgilanadi va yangisi beriladi. **Qayta ishlatishni aniqlash:** allaqachon ishlatilgan token kelsa — kimdir uni o‘g‘irlagan; butun oila (shu login’dan tarqalgan barcha token’lar) bekor qilinadi. **Chiqish:** joriy oila bekor + cookie tozalanadi; “hamma qurilmalardan chiqish” — foydalanuvchining barcha oilalari + `tokenVersion++`.

::: tip localStorage’da token saqlamang
XSS bo‘lsa (1-tom, 10-bob), `localStorage` dagi token bir qator kod bilan o‘g‘irlanadi va hujumchining serverida yillab ishlatiladi. Access token xotirada (sahifa yangilansa — refresh orqali qayta olinadi), refresh esa JavaScript o‘qiy olmaydigan `HttpOnly` cookie’da. XSS baribir xavfli, lekin zarar sessiya davomiyligi bilan cheklanadi.
:::

## Cookie’lar va CSRF

::: api res.cookie(name, value, options) ¦ express / NestJS
Cookie atributlari — xavfsizlikning asosiy qismi.

| Atribut | Ma’nosi | TaskFlow refresh cookie’si |
|---|---|---|
| `HttpOnly` | JavaScript o‘qiy olmaydi | ✓ |
| `Secure` | Faqat HTTPS | ✓ |
| `SameSite=Strict / Lax / None` | Boshqa saytdan kelgan so‘rovlarda yuborilsinmi | `Strict` (refresh faqat o‘z ilovamizdan) |
| `Path` | Qaysi yo‘llarga yuboriladi | `/api/auth` — boshqa endpoint’larga ketmaydi |
| `Max-Age` / `Expires` | Umri | 30 kun |
| `Domain` | Subdomenlarga ham | Qo‘ymang — faqat joriy host |
| `__Host-` prefiksi | Brauzer talab qiladi: `Secure`, `Path=/`, `Domain` yo‘q | Sessiya cookie’lari uchun ideal |
| `__Secure-` prefiksi | Brauzer talab qiladi: `Secure` | `Path` cheklangan cookie uchun |

```ts
res.cookie('__Secure-refresh', refreshToken, {
  httpOnly: true, secure: true, sameSite: 'strict', path: '/api/auth', maxAge: 30 * 24 * 3600 * 1000,
})
res.clearCookie('__Secure-refresh', { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/auth' })   // atributlar mos bo‘lsin
```

**Tipik xato:** `clearCookie` da `path` boshqacha — brauzer boshqa cookie deb hisoblaydi va eskisi qoladi.
:::

**CSRF** (Cross-Site Request Forgery) — boshqa sayt foydalanuvchi brauzeridan sizning API’ga so‘rov yuboradi, brauzer esa cookie’ni avtomatik qo‘shadi. Cookie orqali autentifikatsiya bo‘lsa, himoya kerak:

1. **`SameSite=Lax/Strict`** — boshqa saytdan kelgan POST’larda cookie yuborilmaydi (asosiy himoya).
2. **Fetch Metadata** — zamonaviy brauzerlar har so‘rovga `Sec-Fetch-Site: same-origin | same-site | cross-site | none` qo‘shadi; server cross-site holat o‘zgartiruvchi so‘rovlarni rad etadi.
3. **CSRF token** (double-submit, synchronizer) — eski brauzerlar yoki maxsus talablar uchun (`csrf-csrf` paketi).

::: api app.enableCsrfProtection({ trustedOrigins, exclude }) ¦ NestJS 12.1+
Nest’ning o‘rnatilgan CSRF himoyasi — token’siz, **Fetch Metadata** asosida (Go 1.25 `CrossOriginProtection` algoritmi):

1. `GET`, `HEAD`, `OPTIONS` — doim o‘tadi.
2. `Sec-Fetch-Site` bor: `same-origin` yoki `none` — o‘tadi, qolgani (shu jumladan `same-site`) — 403.
3. `Sec-Fetch-Site` ham, `Origin` ham yo‘q — brauzer emas (curl, server), o‘tadi.
4. Aks holda `Origin` host’i `Host` header’iga teng bo‘lishi kerak; `trustedOrigins` dagilar — ruxsat.

```ts
app.useSecurityHeaders()                 // HSTS va boshqa header’lar (10-bob)
app.enableCsrfProtection({
  trustedOrigins: ['https://app.taskflow.uz'],
  exclude: [{ path: 'webhooks/telegram', method: RequestMethod.POST }],   // tashqi webhook’lar o‘z imzosi bilan
})
```

**Qachon:** cookie orqali autentifikatsiya qilinadigan har ilova. `Authorization: Bearer` header’i bilan ishlaydigan API’da CSRF xavfi yo‘q (brauzer header’ni o‘zi qo‘shmaydi), lekin `/auth/refresh` cookie’dan foydalanadi — u himoyalanishi kerak.
:::

## NestJS’da autentifikatsiya moduli

```ts
// auth.module.ts
@Module({
  imports: [UsersModule, JwtModule.registerAsync({ ... })],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokenService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AuthModule {}

// auth.controller.ts
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() @Post('login') @HttpCode(200)
  async login(@Body({ schema: LoginSchema }) dto: Login, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { user, accessToken, refreshToken } = await this.auth.login(dto.email, dto.password, req.get('user-agent'))
    setRefreshCookie(res, refreshToken)
    return { accessToken, user }
  }

  @Public() @Post('refresh') @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken } = await this.auth.refresh(req.cookies['__Secure-refresh'])
    setRefreshCookie(res, refreshToken)
    return { accessToken }
  }

  @Post('logout') @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies['__Secure-refresh'])
    clearRefreshCookie(res)
  }

  @Get('me') me(@CurrentUser() user: AuthUser) { return user }
}
```

`JwtAuthGuard` — 6-bobdagi guard: `@Public()` bo‘lmasa `Authorization: Bearer` ni `verifyAsync` qiladi, `ver` ni foydalanuvchining joriy `tokenVersion` i bilan solishtiradi (keshlangan) va `req.user` ni qo‘yadi. **Passport** (`@nestjs/passport`, `passport-jwt`) ham mashhur yo‘l — strategiya klasslari bilan; kichik loyihada yuqoridagi o‘z guard’i soddaroq va shaffofroq.

## Parolni tiklash va e-pochta tasdiqlash

Ikkalasi bir xil naqsh: **bir martalik, qisqa umrli, tasodifiy token**.

1. `POST /auth/password/forgot { email }` → doim `202` va bir xil matn (enumeration yo‘q).
2. Foydalanuvchi bo‘lsa: 32 bayt tasodifiy token, bazada **SHA-256 xeshi** + `expiresAt` (15–60 daqiqa) + `usedAt`; xatda havola: `https://app.taskflow.uz/reset?token=…`.
3. `POST /auth/password/reset { token, newPassword }` → xesh bo‘yicha topiladi, muddati va ishlatilmaganligi tekshiriladi, yangi parol siyosatdan o‘tadi, saqlanadi, token `usedAt`.
4. **Barcha sessiyalar bekor** (`tokenVersion++`, refresh oilalari yopiladi) va foydalanuvchiga “parolingiz o‘zgartirildi” xati.

Havoladagi token **Referer** orqali sizmasligi uchun sahifada `Referrer-Policy: no-referrer`; token URL’dan o‘qilgach, `history.replaceState` bilan olib tashlanadi.

## Ikki bosqichli kirish: TOTP va passkey’lar

**TOTP** (RFC 6238) — autentifikator ilovalaridagi 6 xonali kod: umumiy sir + joriy vaqt (30 s qadam) → HMAC-SHA1 → 6 raqam. Server sirni (shifrlangan holda) saqlaydi, kodni ±1 qadam oynasida tekshiradi va **bir kod ikki marta qabul qilinmasligi** uchun oxirgi ishlatilgan qadamni yozadi. Ro‘yxatdan o‘tkazishda QR (`otpauth://totp/TaskFlow:ali@taskflow.uz?secret=…&issuer=TaskFlow`) va 10 ta **tiklash kodi** (bazada xeshlangan) beriladi.

**Passkey** (WebAuthn) — parolsiz, **fishingga chidamli** kirish: qurilmada kalit jufti yaratiladi, ochiq kalit serverda; kirishda server tasodifiy challenge beradi, qurilma (barmoq izi/PIN bilan) imzolaydi. Kalit domen bilan bog‘langan — soxta saytga ishlamaydi. 2025–2026 yillarda Apple, Google, Microsoft ekotizimlarida keng tarqalgan standart.

::: api generateRegistrationOptions / verifyRegistrationResponse / generateAuthenticationOptions / verifyAuthenticationResponse ¦ @simplewebauthn/server
WebAuthn’ning server tomoni: challenge yaratish va javobni tekshirish.

```ts
// 1. Ro‘yxatdan o‘tkazish
const options = await generateRegistrationOptions({
  rpName: 'TaskFlow', rpID: 'taskflow.uz', userName: user.email,
  attestationType: 'none', excludeCredentials: user.passkeys.map(p => ({ id: p.id })),
  authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
})
await challenges.save(user.id, options.challenge)            // qisqa muddatga, bir martalik

const { verified, registrationInfo } = await verifyRegistrationResponse({
  response: body, expectedChallenge: await challenges.take(user.id),
  expectedOrigin: 'https://app.taskflow.uz', expectedRPID: 'taskflow.uz',
})
if (verified) await passkeys.insert({ userId: user.id, ...registrationInfo.credential })   // id, publicKey, counter, transports

// 2. Kirish
const authOptions = await generateAuthenticationOptions({ rpID: 'taskflow.uz' })
const { verified: ok, authenticationInfo } = await verifyAuthenticationResponse({
  response: body, expectedChallenge, expectedOrigin: 'https://app.taskflow.uz', expectedRPID: 'taskflow.uz',
  credential: await passkeys.findById(body.id),
})
```

**Brauzer tomoni** — `@simplewebauthn/browser` (`startRegistration`, `startAuthentication`). **Qachon:** yangi loyihada parolga qo‘shimcha yoki o‘rnini bosuvchi asosiy usul; admin hisoblar uchun majburiy MFA sifatida.
:::

## “Google bilan kirish”: OAuth 2 va OpenID Connect

**OAuth 2** — ruxsat berish protokoli, **OIDC** — uning ustidagi autentifikatsiya qatlami (`id_token` — foydalanuvchi haqida JWT). Veb va mobil ilovalar uchun yagona tavsiya etilgan oqim — **Authorization Code + PKCE** (RFC 9700, OAuth 2.0 xavfsizlik BCP, 2025):

1. Ilova tasodifiy `code_verifier` yaratadi, `code_challenge = BASE64URL(SHA256(verifier))`, `state` va `nonce`.
2. Foydalanuvchi provayderga yo‘naltiriladi (`/authorize?response_type=code&client_id=…&redirect_uri=…&scope=openid email&code_challenge=…&code_challenge_method=S256&state=…`).
3. Provayder `redirect_uri` ga `code` va `state` bilan qaytaradi; ilova `state` ni tekshiradi.
4. Server `code` + `code_verifier` ni token endpoint’ga yuboradi, `id_token` oladi, imzo, `iss`, `aud`, `nonce`, `exp` ni tekshiradi.
5. `sub` (provayderdagi ID) bo‘yicha foydalanuvchi topiladi yoki yaratiladi; e-pochta bo‘yicha avtomatik bog‘lash — faqat `email_verified: true` bo‘lsa.

Bu qadamlarni qo‘lda emas, **`openid-client`** (v6: `discovery`, `buildAuthorizationUrl`, `authorizationCodeGrant`) kabi sertifikatlangan kutubxona bilan qiling.

::: rare
- **Telegram Login Widget** — O‘zbekistonda keng ishlatiladi: ma’lumotlar `data_check_string` (kalitlar alifbo tartibida, `\n` bilan) va `HMAC-SHA256(data_check_string, SHA256(bot_token))` bilan tekshiriladi, `auth_date` yangiligi ham. [Hujjat](https://core.telegram.org/widgets/login#checking-authorization)
- **OneID** — O‘zbekiston davlat yagona identifikatsiya tizimi (OAuth 2); davlat xizmatlari va ba’zi bank/telekom integratsiyalari uchun shartnoma asosida. [id.egov.uz](https://id.egov.uz/)
- **Magic link / e-pochta kodi** — parolsiz kirish; tiklash tokeni bilan bir xil naqsh. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- **DPoP** (RFC 9449) — token’ni mijoz kalitiga bog‘lash; o‘g‘irlangan token boshqa joyda ishlamaydi. [RFC 9449](https://www.rfc-editor.org/rfc/rfc9449)
- **Device-bound session credentials (DBSC)** — Chrome’da sessiya cookie’sini qurilma kalitiga bog‘lash (sinovda). [Chrome](https://developer.chrome.com/docs/web-platform/device-bound-session-credentials)
- **Servislararo autentifikatsiya** — mTLS yoki client credentials grant; 3-tomda.
:::

## Muqobillar: o‘zingiz yozasizmi yoki tayyor yechim?

| Variant | Misollar | Qachon |
|---|---|---|
| **O‘zingiz** (shu bob) | argon2 + jose + o‘z jadvallaringiz | O‘rganish, to‘liq nazorat, oddiy talablar |
| **Kutubxona-framework** | Better Auth, Passport | Tayyor oqimlar (OAuth, 2FA, passkey) o‘z bazangizda |
| **O‘z serveringizdagi IdP** | Keycloak, Zitadel, Authentik | Ko‘p ilova uchun yagona kirish (SSO), korporativ talablar |
| **Bulutli xizmat** | Auth0, Clerk, WorkOS, Supabase Auth | Tez boshlash, SSO/SAML, tayyor UI; narx va vendor lock-in |

**Qoida:** kriptografik primitivlarni (xesh, imzo, TOTP) **hech qachon o‘zingiz yozmang** — kutubxonadan foydalaning; bu bobdagi mashqlar tushunish uchun.

## Tipik xatolar

1. **SHA-256/MD5 bilan parol xeshlash** yoki tuzsiz xesh.
2. **Har xil xato xabarlari** va vaqt farqi — foydalanuvchi borligi oshkor.
3. **JWT’ni `alg` ruxsat ro‘yxatisiz tekshirish**; `jwt.decode` ni `verify` o‘rniga ishlatish.
4. **Uzoq umrli access token** (7 kun) va bekor qilish mexanizmi yo‘q.
5. **Token’ni `localStorage` da saqlash.**
6. **Refresh token’ni bazada ochiq saqlash** va rotatsiyasiz qayta ishlatish.
7. **Cookie’da `Secure`/`HttpOnly`/`SameSite` yo‘q**; `clearCookie` atributlari mos emas.
8. **Parol tiklangach eski sessiyalar ishlayveradi.**
9. **Login’da rate limit yo‘q** — credential stuffing.
10. **Kriptografiyani qo‘lda yozish** (`===` bilan imzo solishtirish — timing hujumi).

## Xavfsizlik: OWASP API2 tekshiruv ro‘yxati

- [ ] Parollar Argon2id bilan, `needsRehash` bilan yangilanadi; NIST siyosati, sizib chiqqan parollar tekshiruvi.
- [ ] Login, ro‘yxat, tiklash — bir xil javoblar, soxta xesh bilan vaqt tenglashtirilgan; rate limit.
- [ ] JWT: `algorithms` ro‘yxati, `iss`, `aud`, `exp` ≤ 15 daqiqa, kuchli sir yoki asimmetrik kalit, `kid` bilan almashtirish.
- [ ] Refresh: tasodifiy, xeshlangan, rotatsiya, qayta ishlatishni aniqlash, `HttpOnly; Secure; SameSite=Strict`.
- [ ] CSRF: `enableCsrfProtection()` yoki Fetch Metadata tekshiruvi; CORS faqat ruxsatli origin’lar (4-bob).
- [ ] Parol o‘zgarsa/tiklansa — barcha sessiyalar bekor, xabar yuboriladi.
- [ ] MFA (TOTP/passkey) — kamida admin’lar uchun majburiy.
- [ ] Autentifikatsiya hodisalari audit logida (parol va token’larsiz).

::: new 2025–2026
- **NIST SP 800-63B-4** (2025) — yagona omilli parol kamida 15 belgi, tarkib qoidalari va davriy almashtirish taqiqlangan, sizib chiqqan parollar tekshiruvi majburiy.
- **RFC 9700** (2025) — OAuth 2.0 xavfsizlik BCP: implicit oqim yo‘q, PKCE hamma mijozlarga, refresh token rotatsiyasi yoki bog‘lash.
- **Node 24.7+** — `crypto.argon2()` o‘rnatilgan (release candidate).
- **NestJS 12.1** — `app.enableCsrfProtection()` (Fetch Metadata) va `app.useSecurityHeaders()`.
- **Passkey’lar** — asosiy platformalarda sinxronlanadigan, ko‘plab servislar parolsiz kirishni standart qildi.
:::

## Mashqlar

:::: ex oson | Sessiya yoki token?
Qaysi yondashuv mosroq va nega: 1) bitta Nest monolit va Vue SPA, bitta domen; 2) TaskFlow mobil ilovasi + veb + Telegram bot; 3) bank internet-banki, “barcha qurilmalardan darhol chiqish” majburiy; 4) 5 ta mikroservis, har biri so‘rovni o‘zi tekshirishi kerak.
::: ans
1) Ikkalasi ham ishlaydi; eng sodda — server sessiyasi (`__Host-sid` cookie + Redis) yoki bu bobdagi access+refresh. 2) Token’lar (mobil va bot cookie bilan qulay ishlamaydi): qisqa access JWT + refresh. 3) Server sessiyasi yoki juda qisqa access (1–5 daqiqa) + bazadagi refresh — bekor qilish darhol bo‘lishi kerak. 4) Asimmetrik imzoli JWT (EdDSA/ES256) + JWKS: servislar auth servisga murojaat qilmasdan tekshiradi; qisqa umr.
:::
::::

:::: ex o‘rta | Parol xeshi (PBKDF2)
Brauzer WebCrypto’sida (Argon2 yo‘q) to‘g‘ri parol xeshlashni yozing: `hashPassword(pw, { iterations = 600_000 })` → `pbkdf2_sha256$<iter>$<salt>$<hash>` (tuz — 16 tasodifiy bayt, xesh — 32 bayt, base64url, parol NFC); `verifyPassword(pw, stored)` — doimiy vaqtli solishtirish, noto‘g‘ri format — `false`; `needsRehash(stored, { iterations })`.
::: ans
```js
async function derive(pw, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256))
}
async function hashPassword(pw, { iterations = 600_000 } = {}) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2_sha256$${iterations}$${b64url(salt)}$${b64url(await derive(pw, salt, iterations))}`
}
async function verifyPassword(pw, stored) {
  const [alg, iter, salt, hash] = String(stored).split('$')
  if (alg !== 'pbkdf2_sha256' || !/^\d+$/.test(iter) || !salt || !hash) return false
  const actual = await derive(pw, fromB64url(salt), Number(iter))
  return timingSafeEqual(actual, fromB64url(hash))
}
const needsRehash = (stored, { iterations = 600_000 } = {}) => Number(String(stored).split('$')[1]) < iterations
```
:::
::::

:::: ex o‘rta | Oshkor qilmaydigan login
`login(users, email, password)` yozing: e-pochta normallashtiriladi (bo‘shliqlar, kichik harf); foydalanuvchi yo‘q, parol xato yoki hisob o‘chirilgan — **bir xil** `401` va `'E-pochta yoki parol noto‘g‘ri'`; foydalanuvchi bo‘lmasa ham `verifyPassword(password, DUMMY_HASH)` chaqirilsin (vaqtni tenglashtirish); muvaffaqiyatda `{ id, email, name }`.
::: ans
```js
async function login(users, email, password) {
  const user = users.get(String(email ?? '').trim().toLowerCase())
  const ok = await verifyPassword(String(password ?? ''), user?.passwordHash ?? DUMMY_HASH)
  if (!user || !ok || user.disabled) throw Object.assign(new Error('E-pochta yoki parol noto‘g‘ri'), { status: 401 })
  return { id: user.id, email: user.email, name: user.name }
}
```
`disabled` tekshiruvi parol tekshiruvidan **keyin** — aks holda o‘chirilgan hisoblar tezroq javob beradi va farqlanadi. O‘chirilgan hisob haqida foydalanuvchiga xat orqali xabar berish mumkin, lekin API javobi bir xil.
:::
::::

:::: ex qiyin | JWT HS256 — o‘zingiz
Tushunish uchun HS256 JWT’ni WebCrypto bilan yozing: `signJwt(payload, secret, { expiresIn, issuer, audience, now })` va `verifyJwt(token, secret, { issuer, audience, clockTolerance = 5, now })`. Tekshiruv tartibi: format → `alg === 'HS256'` → imzo (`crypto.subtle.verify`, doimiy vaqt) → `exp`/`nbf` (tolerance bilan) → `iss` → `aud`. Xatolar `code` bilan: `malformed`, `alg`, `signature`, `expired`, `nbf`, `iss`, `aud`.
::: ans
```js
const hmacKey = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
const fail = code => Object.assign(new Error('JWT: ' + code), { code, status: 401 })

async function signJwt(payload, secret, { expiresIn, issuer, audience, now = Date.now() } = {}) {
  const iat = Math.floor(now / 1000)
  const body = { ...payload, iat, ...(expiresIn && { exp: iat + expiresIn }), ...(issuer && { iss: issuer }), ...(audience && { aud: audience }) }
  const data = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))) + '.' + b64url(enc.encode(JSON.stringify(body)))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(data)))
  return data + '.' + b64url(sig)
}

async function verifyJwt(token, secret, { issuer, audience, clockTolerance = 5, now = Date.now() } = {}) {
  const parts = String(token).split('.')
  if (parts.length !== 3) throw fail('malformed')
  let header, payload
  try { header = JSON.parse(dec.decode(fromB64url(parts[0]))); payload = JSON.parse(dec.decode(fromB64url(parts[1]))) } catch { throw fail('malformed') }
  if (header.alg !== 'HS256') throw fail('alg')
  let sig
  try { sig = fromB64url(parts[2]) } catch { throw fail('signature') }
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), sig, enc.encode(parts[0] + '.' + parts[1]))
  if (!ok) throw fail('signature')
  const t = Math.floor(now / 1000)
  if (payload.exp !== undefined && t > payload.exp + clockTolerance) throw fail('expired')
  if (payload.nbf !== undefined && t + clockTolerance < payload.nbf) throw fail('nbf')
  if (issuer && payload.iss !== issuer) throw fail('iss')
  if (audience && ![].concat(payload.aud).includes(audience)) throw fail('aud')
  return payload
}
```
Production’da — `jose`. Bu mashq `alg: none`, imzo, vaqt va auditoriya tekshiruvlari nega muhimligini ko‘rsatadi.
:::
::::

:::: ex qiyin | Refresh rotatsiyasi
`createRefreshStore({ ttlMs, now })` yozing: `issue(userId)` → yangi oila va xom token; `rotate(raw)` → `{ token, userId }` (eski “ishlatilgan”, yangisi shu oilada); noma’lum, muddati o‘tgan, bekor qilingan — `401`; **ishlatilganini qayta yuborish** — butun oila bekor va `401` (`code: 'reuse'`); `revokeUser(userId)`. Bazada (`store.records`) faqat `sha256hex(token)` kalitlari.
::: ans
```js
function createRefreshStore({ ttlMs = 30 * 864e5, now = () => Date.now() } = {}) {
  const records = new Map()
  const unauthorized = (code) => Object.assign(new Error('Sessiya yaroqsiz'), { status: 401, code })
  async function save(userId, familyId) {
    const raw = randomToken()
    records.set(await sha256hex(raw), { userId, familyId, expiresAt: now() + ttlMs, usedAt: null, revoked: false })
    return raw
  }
  const revokeWhere = pred => { for (const r of records.values()) if (pred(r)) r.revoked = true }
  return {
    records,
    issue: userId => save(userId, crypto.randomUUID()),
    async rotate(raw) {
      const rec = records.get(await sha256hex(String(raw ?? '')))
      if (!rec) throw unauthorized('unknown')
      if (rec.revoked) throw unauthorized('revoked')
      if (rec.usedAt !== null) { revokeWhere(r => r.familyId === rec.familyId); throw unauthorized('reuse') }
      if (now() >= rec.expiresAt) throw unauthorized('expired')
      rec.usedAt = now()
      return { token: await save(rec.userId, rec.familyId), userId: rec.userId }
    },
    async revokeUser(userId) { revokeWhere(r => r.userId === userId) },
  }
}
```
Haqiqiy loyihada ikki parallel so‘rov (ikki tab bir vaqtda refresh qiladi) noto‘g‘ri “reuse” bermasligi uchun qisqa imtiyoz oynasi (masalan, 10 soniya ichida o‘sha token uchun bir xil yangi token qaytarish) qo‘shiladi.
:::
::::

:::: ex o‘rta | Cross-origin himoya (Fetch Metadata)
Express uchun `crossOriginProtection({ trustedOrigins = [] })` yozing — NestJS 12.1 `enableCsrfProtection()` algoritmi: `GET/HEAD/OPTIONS` — o‘tadi; `Sec-Fetch-Site` bor: `same-origin`/`none` — o‘tadi, boshqasi — 403; `Sec-Fetch-Site` ham `Origin` ham yo‘q — o‘tadi; aks holda `Origin` ruxsat ro‘yxatida yoki uning host’i `Host` ga teng bo‘lsa — o‘tadi, yo‘qsa — 403.
::: ans
```js
function crossOriginProtection({ trustedOrigins = [] } = {}) {
  const safe = new Set(['GET', 'HEAD', 'OPTIONS'])
  const forbid = (res, why) => res.status(403).json({ statusCode: 403, error: 'Forbidden', message: why })
  return (req, res, next) => {
    if (safe.has(req.method)) return next()
    const origin = req.get('Origin')
    if (origin && trustedOrigins.includes(origin)) return next()
    const site = req.get('Sec-Fetch-Site')
    if (site) return site === 'same-origin' || site === 'none' ? next() : forbid(res, 'Cross-origin request detected from Sec-Fetch-Site header')
    if (!origin) return next()
    let host
    try { host = new URL(origin).host } catch { return forbid(res, 'Bad Origin') }
    return host === req.get('Host') ? next() : forbid(res, 'Cross-origin request detected from Origin header')
  }
}
```
:::
::::

:::: ex oson | Refresh cookie
`setRefreshCookie(res, token)` va `clearRefreshCookie(res)` yozing: nom `__Secure-refresh`, `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/auth`, 30 kun; tozalashda xuddi shu atributlar. Login javobi tanasida refresh token bo‘lmasin.
::: ans
```js
const REFRESH = { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/auth' }
function setRefreshCookie(res, token) { res.cookie('__Secure-refresh', token, { ...REFRESH, maxAge: 30 * 24 * 3600 * 1000 }) }
function clearRefreshCookie(res) { res.clearCookie('__Secure-refresh', REFRESH) }
```
:::
::::

:::: ex oson | PKCE
`createVerifier()` (32 tasodifiy bayt → base64url, 43 belgi) va `challengeFor(verifier)` (`BASE64URL(SHA-256(verifier))`) yozing. RFC 7636 misoli: `dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk` → `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`.
::: ans
```js
const createVerifier = () => b64url(crypto.getRandomValues(new Uint8Array(32)))
const challengeFor = async verifier => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier))))
```
PKCE nega kerak: `code` ushlab olinsa ham, `verifier` siz uni token’ga almashtirib bo‘lmaydi — u faqat login’ni boshlagan ilovada.
:::
::::

:::: ex qiyin | TOTP
RFC 4226/6238 bo‘yicha yozing: `hotp(key, counter, digits = 6)` — HMAC-SHA1, dinamik qirqish, oldidagi nollar saqlanadi; `totp(key, { time = Date.now(), step = 30, digits = 6 })`; `verifyTotp(code, key, { time, window = 1 })` — ±`window` qadam, faqat to‘g‘ri uzunlikdagi raqamli satr.
::: ans
```js
async function hotp(key, counter, digits = 6) {
  const msg = new Uint8Array(8)
  new DataView(msg.buffer).setBigUint64(0, BigInt(counter))
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg))
  const o = h[19] & 0x0f
  const bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]
  return String(bin % 10 ** digits).padStart(digits, '0')
}
const totp = (key, { time = Date.now(), step = 30, digits = 6 } = {}) => hotp(key, Math.floor(time / 1000 / step), digits)
async function verifyTotp(code, key, { time = Date.now(), step = 30, digits = 6, window = 1 } = {}) {
  if (typeof code !== 'string' || !new RegExp(`^\\d{${digits}}$`).test(code)) return false
  const c = Math.floor(time / 1000 / step)
  for (let i = -window; i <= window; i++) if (await hotp(key, c + i, digits) === code) return true
  return false
}
```
Serverda yana: qabul qilingan oxirgi qadam saqlanadi (bir kod ikki marta ishlamasin) va urinishlar soni cheklanadi (6 raqam — 1 000 000 variant).
:::
::::

:::: ex o‘rta | SPA’da token’lar qayerda?
Vue SPA (`app.taskflow.uz`) va API (`api.taskflow.uz`). 1) Access va refresh token qayerda saqlanadi? 2) Sahifa yangilanganda foydalanuvchi qanday “tizimda qoladi”? 3) Ikki tab bir vaqtda 401 olsa nima bo‘ladi va qanday hal qilinadi? 4) Cookie `api.taskflow.uz` uchun bo‘lsa, `SameSite=Strict` ishlaydimi?
::: ans
1) Access — JS xotirasida (Pinia store, persist qilinmaydi); refresh — `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` cookie (API domenida). 2) Ilova ishga tushganda `POST /api/auth/refresh` (`credentials: 'include'`) — cookie bo‘lsa yangi access keladi. 3) Ikkalasi refresh qiladi, ikkinchisi eski tokenni yuboradi → “reuse” → sessiya yopiladi. Yechim: frontendda bitta umumiy refresh Promise (bir vaqtda faqat bittasi), tab’lar orasida `BroadcastChannel`, serverda qisqa imtiyoz oynasi. 4) Ha: `app.taskflow.uz` va `api.taskflow.uz` — bir xil **site** (`taskflow.uz`), SameSite site bo‘yicha ishlaydi; CORS’da `credentials: true` va aniq origin kerak (4-bob).
:::
::::

:::: ex o‘rta | AuthModule’ni yig‘ing
Nest’da quyidagilarni qanday ulaysiz: `JwtModule` (sir `ConfigService` dan), global `JwtAuthGuard` va `@Public()`, `AuthController` (`login`, `refresh`, `logout`, `me`), `@CurrentUser()`, CSRF himoyasi. Qaysi endpoint’lar `@Public()`? Qaysilari CSRF tekshiruvidan o‘tadi?
::: ans
`AuthModule`: `imports: [UsersModule, JwtModule.registerAsync({ inject: [ConfigService], useFactory: … })]`, `providers: [AuthService, RefreshTokenService, { provide: APP_GUARD, useClass: JwtAuthGuard }]`, `controllers: [AuthController]`. `main.ts`: `app.use(cookieParser())`, `app.enableCsrfProtection({ trustedOrigins: ['https://app.taskflow.uz'] })`. `@Public()`: `login`, `refresh` (access token yo‘q, cookie bilan), `password/forgot`, `password/reset`, `health`. CSRF tekshiruvi barcha POST/PATCH/DELETE’larga qo‘llanadi — eng muhimi `refresh` va `logout` (cookie ishlatadi); `Bearer` bilan ishlaydigan endpoint’larga zarar qilmaydi (brauzer so‘rovlari same-origin yoki ruxsatli origin’dan).
:::
::::

::: q
1. Parol nega shifrlanmaydi, balki sekin xesh qilinadi? Argon2id sozlamalari nimani boshqaradi?
2. NIST 2025 parol siyosatining asosiy qoidalari va ularning sababi.
3. User enumeration qaysi uch yo‘l bilan sodir bo‘ladi va qanday oldi olinadi?
4. Server sessiyasi va JWT farqlari; TaskFlow nega gibrid tanladi?
5. JWT tekshiruvida qaysi tekshiruvlar majburiy va RFC 8725 tuzoqlari.
6. Refresh token rotatsiyasi va qayta ishlatishni aniqlash qanday ishlaydi?
7. Cookie atributlari va CSRF himoyasi; Fetch Metadata algoritmi.
8. TOTP va passkey farqi; nega passkey fishingga chidamli?
9. Authorization Code + PKCE oqimi qadamlari.
:::

::: src
- [OWASP: Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP: Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP API2:2023 Broken Authentication](https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/)
- [NIST SP 800-63B-4: Authenticators](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)
- [RFC 8725: JSON Web Token Best Current Practices](https://www.rfc-editor.org/rfc/rfc8725)
- [RFC 9700: OAuth 2.0 Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 7636: PKCE](https://www.rfc-editor.org/rfc/rfc7636)
- [RFC 6238: TOTP](https://www.rfc-editor.org/rfc/rfc6238)
- [jose](https://github.com/panva/jose)
- [openid-client](https://github.com/panva/openid-client)
- [NestJS: Authentication](https://docs.nestjs.com/security/authentication)
- [NestJS: CSRF protection](https://docs.nestjs.com/security/csrf)
- [SimpleWebAuthn](https://simplewebauthn.dev/)
- [Node.js: crypto.argon2](https://nodejs.org/api/crypto.html#cryptoargon2algorithm-parameters-callback)
- [Have I Been Pwned: Pwned Passwords API](https://haveibeenpwned.com/API/v3#PwnedPasswords)
- [MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
:::
