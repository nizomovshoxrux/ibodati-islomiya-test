"""2-tom diagrammalari: NestJS, auth, arxitektura."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def nest_modules():
    o = [B(230, 0, 220, 56, "bB", "AppModule", ["imports: Config, Tasks, Users, Auth"], ts=13, ss=10.4, a="middle")]
    mods = [("ConfigModule", ["global: true", "exports: ConfigService"], "bw"),
            ("TasksModule", ["imports: UsersModule", "controllers: TasksController", "providers: TasksService"], "bw"),
            ("UsersModule", ["providers: UsersService,", "  UsersRepository", "exports: UsersService"], "bt"),
            ("AuthModule", ["imports: UsersModule", "providers: AuthService,", "  JwtStrategy"], "bw")]
    for i, (t, s, k) in enumerate(mods):
        x = i * 172
        o.append(B(x, 104, 160, 86, k, t, s, ts=12.5, ss=9.8))
        o.append(P(f"M340,58 C 340,80 {x + 80},80 {x + 80},102", "b"))
    o.append(P("M252,191 C 252,218 404,218 404,193", "t", dash=True))
    o.append(P("M596,191 C 596,218 444,218 444,193", "t", dash=True))
    o.append(T(424, 234, "imports → UsersModule eksport qilgan UsersService ko‘rinadi", "d-tt", 10.4, 600, "middle"))
    o.append(R(0, 248, 680, 62, "z"))
    o.append(T(12, 270, "Qoida: provider faqat o‘z moduli ichida ko‘rinadi. Boshqa modulga kerak bo‘lsa — u yerda exports,", "d-t", 11, 600))
    o.append(T(12, 290, "ishlatadigan modulda imports. Aks holda: “Nest can't resolve dependencies of AuthService (?)”.", "d-t", 11, 600))
    return svg(680, 314, "".join(o), "NestJS modullari: imports, providers, exports")


@dg
def nest_di():
    o = [T(0, 14, "Nest ishga tushganda (bir marta)", "d-h", 12, 700)]
    steps = [("1. Skanerlash", ["@Module metadata,", "@Injectable klasslar"]), ("2. Graf", ["konstruktor parametrlari", "→ bog‘liqliklar"]),
             ("3. Yaratish", ["barglardan: Repo →", "Service → Controller"]), ("4. Kesh", ["singleton: bitta nusxa", "butun ilovaga"])]
    for i, (t, sub) in enumerate(steps):
        o.append(B(i * 172, 26, 160, 62, "bw" if i < 3 else "bt", t, sub, ts=12, ss=9.8))
        if i < 3:
            o.append(A(i * 172 + 161, 57, i * 172 + 171, 57, "b"))
    o.append(B(0, 112, 200, 50, "bB", "TasksController", ["constructor(tasks: TasksService)"], ts=12, ss=9.8))
    o.append(A(202, 137, 238, 137, "b"))
    o.append(B(240, 112, 200, 50, "bT", "TasksService", ["constructor(repo, config, events)"], ts=12, ss=9.8))
    for yy in (117, 147, 177):
        o.append(P(f"M442,137 C 460,137 460,{yy} 478,{yy}", "t"))
    o.append(B(480, 104, 200, 26, "bw", "TASKS_REPO → MemoryTasksRepo", [], ts=10.4, tw=600))
    o.append(B(480, 134, 200, 26, "bw", "ConfigService (global)", [], ts=10.4, tw=600))
    o.append(B(480, 164, 200, 26, "bw", "EventEmitter2", [], ts=10.4, tw=600))
    o.append(T(0, 214, "Siz “new” yozmaysiz: kim kimga kerakligini konstruktorda e’lon qilasiz, Nest yaratib uzatadi.", "d-t", 11, 600))
    o.append(T(0, 232, "Testda esa xuddi shu token’ga soxta implementatsiya beriladi (overrideProvider) — kod o‘zgarmaydi.", "d-t", 11, 600))
    return svg(680, 240, "".join(o), "NestJS dependency injection: graf va singleton’lar")


@dg
def nest_pipeline():
    o = [T(0, 14, "So‘rov → javob: har bosqich nimaga javob beradi", "d-h", 12, 700)]
    st = [("Middleware", "req/res, log, CORS"), ("Guard", "ruxsat bormi? true/false"), ("Interceptor", "oldin: vaqt, kesh"), ("Pipe", "validatsiya, transform"), ("Handler", "controller metodi")]
    for i, (t, s) in enumerate(st):
        x = i * 137
        k = "bT" if t == "Handler" else "bw"
        o.append(B(x, 28, 126, 58, k, t, [s], ts=12.2, ss=9.6))
        if i < len(st) - 1:
            o.append(A(x + 127, 57, x + 136, 57, "b"))
    o.append(B(411, 112, 126, 46, "bt", "Interceptor", ["keyin: map, serializatsiya"], ts=12, ss=9.4))
    o.append(P("M610,88 C 610,120 560,135 539,135", "t"))
    o.append(B(240, 112, 150, 46, "bw", "Javob", ["status + JSON"], ts=12, ss=9.6))
    o.append(A(410, 135, 392, 135, "t"))
    o.append(B(0, 188, 300, 50, "bC", "Exception filter", ["istalgan bosqichdagi xato → HTTP javob"], ts=12, ss=9.8))
    o.append(P("M150,88 V186", "c", dash=True))
    o.append(P("M300,213 H 390 V160", "c", dash=True, arrow=True))
    o.append(T(320, 206, "throw HttpException", "d-tc", 10.2, 600))
    o.append(T(0, 262, "Bog‘lash darajasi: global → controller → metod (tartib shu); filter’lar teskari: eng yaqini birinchi.", "d-t", 10.8, 600))
    return svg(680, 270, "".join(o), "NestJS so‘rov hayot sikli")


@dg
def nest_rx():
    o = [T(0, 14, "intercept(ctx, next): oldin — oddiy kod, keyin — Observable operatorlari", "d-h", 12, 700)]
    st = [("Oldin", ["t0 = performance.now()"], "bw"), ("next.handle()", ["handler ishga tushadi"], "bT"), ("map", ["data => ({ data })"], "bw"),
          ("tap", ["() => log(ms)"], "bw"), ("Javob", ["{ data: {...} }"], "bB")]
    for i, (t, s, k) in enumerate(st):
        x = i * 137
        o.append(B(x, 28, 126, 56, k, t, s, ts=12.2, ss=9.6))
        if i < len(st) - 1:
            o.append(A(x + 127, 56, x + 136, 56, "b"))
    o.append(B(137, 116, 126, 50, "bw", "timeout(5000)", ["oshsa → 408"], ts=12, ss=9.6))
    o.append(B(274, 116, 160, 50, "bC", "catchError", ["xatoni boshqasiga"], ts=12, ss=9.8))
    o.append(B(466, 116, 214, 50, "bw", "Exception filter", ["xato oxiri shu yerga yetadi"], ts=12, ss=9.8))
    o.append(P("M200,86 V114", "c", dash=True))
    o.append(A(264, 141, 272, 141, "c"))
    o.append(A(435, 141, 464, 141, "c"))
    o.append(T(0, 196, "Interceptor qiymatni ham, xatoni ham ko‘radi: natijani o‘rash, vaqt o‘lchash, keshdan qaytarish (next.handle()", "d-t", 10.8, 600))
    o.append(T(0, 214, "chaqirilmaydi), timeout va xatoni tarjima qilish — hammasi bitta joyda, handler o‘zgarmaydi.", "d-t", 10.8, 600))
    return svg(680, 222, "".join(o), "NestJS interceptor: oldin, next.handle() va RxJS operatorlari")
