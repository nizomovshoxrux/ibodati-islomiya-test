# 5-tom diagrammalari: AI bilan dasturlash
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def aidev_map():
    o = [T(0, 14, "AI bilan dasturlash: qatlamlar va boblar", "d-h", 12, 700)]
    # chap: siz → topshiriq
    o.append(B(0, 34, 120, 58, "bn", "Siz", ["maqsad, doira,", "“tayyor” mezoni"], ts=12, ss=10, a="middle"))
    o.append(A(120, 63, 150, 63, "m"))
    # o‘rta: harness qatlamlari
    o.append(R(152, 26, 368, 290, "zb", 8))
    o.append(T(164, 44, "Claude Code (harness)", "d-tb", 11, 700))
    rows = [
        ("Topshiriq", "prompt, SPEC.md, reja rejimi", "3", "b"),
        ("Kontekst", "CLAUDE.md, .claude/rules, xotira", "4", "b"),
        ("Bilim va tartib", "Agent Skills — SKILL.md", "5–6", "bt"),
        ("Ijrochilar", "subagentlar, parallel sessiyalar", "7", "bt"),
        ("Majburiy qoidalar", "hook’lar, deny, sandbox", "8, 10", "bc"),
        ("Tashqi tizimlar", "MCP: GitHub, baza, brauzer", "9", "ba"),
        ("Tarqatish", "plugin, marketplace", "11", "bw"),
    ]
    y = 54
    for title, sub, ch, k in rows:
        o.append(B(164, y, 272, 32, k, title, [sub], ts=10.6, ss=9.4))
        o.append(T(510, y + 20, ch + "-bob", "d-m", 9.4, 600, a="end"))
        y += 37
    # o‘ng: tekshiruv va CI
    o.append(A(520, 120, 548, 120, "t"))
    o.append(B(550, 34, 130, 82, "bT", "Tekshiruv", ["testlar, /verify,", "/code-review", "12-bob"], ts=11.5, ss=9.6, a="middle"))
    o.append(A(615, 116, 615, 142, "t"))
    o.append(B(550, 144, 130, 72, "bB", "CI va SDK", ["GitHub Actions,", "claude -p, Agent SDK", "13-bob"], ts=11.5, ss=9.6, a="middle"))
    o.append(A(615, 216, 615, 242, "t"))
    o.append(B(550, 244, 130, 60, "bw", "PR → odam", ["merge’ni odam", "tasdiqlaydi"], ts=11.5, ss=9.6, a="middle"))
    o.append(T(0, 132, "1–2-boblar:", "d-m", 10, 700))
    o.append(T(0, 148, "sikl, asboblar,", "d-m", 10))
    o.append(T(0, 163, "kontekst, ruxsat", "d-m", 10))
    o.append(T(0, 178, "rejimlari", "d-m", 10))
    return svg(680, 320, "".join(o), "Tom xaritasi")


@dg
def agent_harness():
    o = [T(0, 14, "Kod agenti = model + harness: siklning har qadami", "d-h", 12, 700)]
    o.append(R(0, 26, 680, 262, "z", 8))
    o.append(T(12, 44, "Harness (Claude Code)", "d-t", 10.5, 700))
    # model
    o.append(B(270, 54, 140, 56, "bT", "Model", ["o‘ylaydi, qaror qiladi"], ts=12.5, ss=10, a="middle"))
    # context in
    o.append(B(14, 56, 196, 92, "bw", "Kontekst yig‘iladi", ["system prompt, asboblar", "CLAUDE.md, xotira", "skill tavsiflari", "suhbat + natijalar"], ts=11, ss=9.6))
    o.append(A(210, 82, 268, 82, "b"))
    # tool call
    o.append(A(410, 82, 468, 82, "t"))
    o.append(T(416, 74, "tool_use", "d-tt", 9.4, 600, mono=True))
    o.append(B(470, 56, 196, 60, "bc", "Ruxsat tekshiruvi", ["deny → ask → allow → rejim", "PreToolUse hook"], ts=11, ss=9.6))
    o.append(A(568, 116, 568, 142, "m"))
    o.append(B(470, 144, 196, 70, "bw", "Asbob bajariladi", ["Read · Edit · Bash", "WebFetch · MCP · Agent", "checkpoint saqlanadi"], ts=11, ss=9.6))
    o.append(P("M 470 196 L 340 196 L 340 112", "t"))
    o.append(T(348, 188, "tool_result → tarixga", "d-tt", 9.4, 600))
    # verify / end
    o.append(P("M 290 110 L 290 187 L 214 187", "m", dash=True))
    o.append(B(14, 160, 196, 54, "bB", "end_turn", ["natija sizga; Stop hook", "tekshiruvi (8-bob)"], ts=11, ss=9.6))
    o.append(T(220, 180, "asbob chaqirmasa", "d-m", 9, 400))
    o.append(R(14, 226, 652, 52, "zt", 6))
    o.append(T(26, 245, "Siz siklning ichidasiz: Esc — to‘xtatish, yangi xabar — navbatga, Esc Esc — orqaga qaytish.", "d-tc", 10, 700))
    o.append(T(26, 264, "Kontekst to‘lsa — avtomatik ixchamlash; doimiy qoidalar CLAUDE.md da, majburiylari — hook va deny’da.", "d-m", 9.8))
    return svg(680, 292, "".join(o), "Agent sikli va harness")


@dg
def perm_modes():
    o = [T(0, 14, "Ruxsat rejimlari: chapdan o‘ngga — kamroq so‘rov, ko‘proq ishonch", "d-h", 12, 700)]
    modes = [
        ("default", "Manual", "o‘qish", "bw"),
        ("acceptEdits", "Tahrirlar", "o‘qish + tahrir +", "b"),
        ("plan", "Reja", "o‘qish, tahrir yo‘q", "bt"),
        ("auto", "Auto", "hammasi +", "bB"),
        ("dontAsk", "Skript", "faqat allow", "ba"),
        ("bypassPermissions", "Bypass", "hammasi", "bC"),
    ]
    subs = [["fayllarni o‘qish"], ["fayl tahrirlari,", "mkdir, mv, cp"], ["o‘qiydi va", "reja yozadi"], ["klassifikator", "xavflini to‘xtatadi"], ["qolgani rad", "(so‘ramaydi)"], ["deny’dan tashqari", "hammasi"]]
    w, gap = 106, 8
    for i, ((ident, name, _, k), sub) in enumerate(zip(modes, subs)):
        x = i * (w + gap)
        o.append(B(x, 30, w, 84, k, name, sub, ts=12, ss=9.6, a="middle"))
        o.append(T(x + w / 2, 132, ident, "d-m", 9.2, 600, a="middle", mono=True))
    o.append(A(0, 152, 676, 152, "m"))
    o.append(T(0, 170, "nazorat ko‘p, tezlik kam", "d-m", 9.8))
    o.append(T(680, 170, "tezlik ko‘p, faqat izolyatsiyada", "d-m", 9.8, a="end"))
    o.append(R(0, 184, 680, 64, "zc", 6))
    o.append(T(12, 203, "Hamma rejimda: deny qoidalari ishlaydi; himoyalangan yo‘llar (.git, .claude, .bashrc, .mcp.json …)", "d-tc", 10, 700))
    o.append(T(12, 220, "default/acceptEdits’da so‘raladi, auto’da klassifikatorga boradi, dontAsk’da rad etiladi.", "d-m", 9.8))
    o.append(T(12, 237, "Shift+Tab: default → acceptEdits → plan → (bypass) → (auto) → default; dontAsk — faqat bayroq bilan.", "d-m", 9.8))
    return svg(680, 254, "".join(o), "Ruxsat rejimlari")


@dg
def task_flow():
    o = [T(0, 14, "Katta vazifa: o‘rganish → reja → kod → tekshiruv → PR", "d-h", 12, 700)]
    steps = [
        ("O‘rganish", ["plan rejimi,", "kod o‘qiladi"], "bw"),
        ("Reja", ["Ctrl+G bilan", "tahrirlang"], "bt"),
        ("Kod", ["rejaga qarab,", "kichik qadamlar"], "b"),
        ("Tekshiruv", ["test, typecheck,", "/verify, review"], "bT"),
        ("PR", ["commit’lar,", "tavsif, odam"], "bB"),
    ]
    w, gap = 120, 20
    for i, (t, sub, k) in enumerate(steps):
        x = i * (w + gap)
        o.append(B(x, 32, w, 64, k, t, sub, ts=12.5, ss=9.8, a="middle"))
        if i < len(steps) - 1:
            o.append(A(x + w, 64, x + w + gap - 2, 64, "m"))
    # checkpoints
    checks = [(1, "siz rejani ko‘rasiz —", "eng arzon tuzatish"), (3, "dalil: buyruq", "va chiqishi"), (4, "merge — faqat", "odam tasdig‘i")]
    for i, a1, a2 in checks:
        x = i * (w + gap) + w / 2
        o.append(L(x, 96, x, 118, "c", dash=True))
        o.append(C(x, 124, 6, "bC"))
        o.append(T(x, 146, a1, "d-tc", 9.6, 700, a="middle"))
        o.append(T(x, 160, a2, "d-m", 9.4, a="middle"))
    # loop back
    o.append(P("M 480 96 Q 480 110 410 110 Q 350 110 350 96", "t", dash=True))
    o.append(T(392, 106, "yiqildi", "d-tt", 9, 600, a="middle"))
    o.append(R(0, 176, 680, 44, "zb", 6))
    o.append(T(12, 194, "Kichik o‘zgarish (diff’ni bir gap bilan ayta olsangiz) — reja bosqichini o‘tkazib yuboring.", "d-tb", 10, 700))
    o.append(T(12, 211, "Noaniq vazifa — avval intervyu va SPEC.md, keyin yangi sessiyada shu tartib.", "d-m", 9.8))
    return svg(680, 226, "".join(o), "Vazifa tartibi")


@dg
def memory_layers():
    o = [T(0, 14, "CLAUDE.md qatlamlari: ildizdan joriy papkagacha qo‘shiladi, almashtirmaydi", "d-h", 12, 700)]
    # chap ustun: ishga tushganda
    o.append(T(0, 38, "Ishga tushganda (har so‘rovda kontekstda)", "d-tb", 10.4, 700))
    layers = [
        ("Tashkilot", "/etc/claude-code/CLAUDE.md", "bn"),
        ("Foydalanuvchi", "~/.claude/CLAUDE.md · ~/.claude/rules/", "bB"),
        ("Ota papkalar", "…/CLAUDE.md (ildizdan pastga)", "b"),
        ("Loyiha", "./CLAUDE.md · .claude/rules/ (paths siz)", "bT"),
        ("Lokal", "./CLAUDE.local.md (gitignore)", "bw"),
        ("Avtomatik xotira", "MEMORY.md: 200 qator / 25 KB", "ba"),
    ]
    y = 46
    for t, s, k in layers:
        o.append(B(0, y, 330, 34, k, t, [s], ts=11, ss=9.4))
        y += 39
    o.append(A(345, 52, 345, y - 10, "m"))
    o.append(T(352, 120, "kontekstda", "d-m", 9.4, 600))
    o.append(T(352, 134, "keyinroq =", "d-m", 9.4, 600))
    o.append(T(352, 148, "yaqinroq", "d-m", 9.4, 600))
    # o‘ng ustun: kerak bo‘lganda
    o.append(T(430, 38, "Kerak bo‘lganda", "d-tt", 10.4, 700))
    o.append(B(430, 46, 250, 52, "bt", "Ichki papka CLAUDE.md", ["agent o‘sha papkadagi faylni", "o‘qiganda yoki tahrirlaganda"], ts=11, ss=9.4))
    o.append(B(430, 106, 250, 52, "bt", "Qoida + paths", ["src/api/**/*.ts mos fayl", "ochilganda"], ts=11, ss=9.4))
    o.append(B(430, 166, 250, 52, "bw", "Skill (5-bob)", ["tavsifi doim, matni —", "ishlatilganda"], ts=11, ss=9.4))
    o.append(B(430, 226, 250, 46, "bc", "Hook, deny (8, 10)", ["kontekstga kirmaydi — majburlaydi"], ts=11, ss=9.4))
    o.append(R(0, 290, 680, 40, "zb", 6))
    o.append(T(12, 308, "Ixchamlashdan keyin ildizdagi CLAUDE.md diskdan qayta o‘qiladi; faqat suhbatda aytilgan qoida yo‘qolishi mumkin.", "d-tb", 9.8, 700))
    o.append(T(12, 323, "Import (@fayl) ham ishga tushganda yuklanadi — tejamaydi, faqat tartiblaydi.", "d-m", 9.6))
    return svg(680, 336, "".join(o), "CLAUDE.md qatlamlari")


@dg
def skill_disclosure():
    o = [T(0, 14, "Skill bosqichma-bosqich yuklanadi: kontekstga faqat kerakli qism", "d-h", 12, 700)]
    # chap: papka
    o.append(R(0, 28, 220, 196, "z", 8))
    o.append(T(12, 46, ".claude/skills/db-migration/", "d-t", 10, 700, mono=True))
    tree = [("SKILL.md", "frontmatter + tana", 70, "b"), ("references/naming.md", "ma’lumotnoma", 112, "bw"),
            ("scripts/check.sh", "bajariladi", 154, "bw"), ("assets/template.sql", "shablon", 196, "bw")]
    for name, sub, y, k in tree:
        o.append(B(14, y - 16, 192, 34, k, name, [sub], ts=10, ss=9, mono=False))
    # o‘ng: bosqichlar
    lv = [
        ("1 · Metama’lumot", "name + description — har sessiya boshida", "~100 token, doim", "bT", 30),
        ("2 · Ko‘rsatmalar", "SKILL.md tanasi — skill chaqirilganda", "< 5 000 token, ≤ 500 qator", "bB", 104),
        ("3 · Resurslar", "references/ o‘qiladi, scripts/ bajariladi", "kerak bo‘lganda; skript matni — nol", "bn", 178),
    ]
    for t, s1, s2, k, y in lv:
        o.append(B(300, y, 380, 62, k, t, [s1, s2], ts=12, ss=9.8))
    o.append(A(206, 70, 296, 61, "t"))
    o.append(A(206, 70, 296, 135, "b"))
    o.append(A(206, 112, 296, 200, "m", dash=True))
    o.append(A(206, 154, 296, 212, "m", dash=True))
    o.append(R(0, 252, 680, 44, "zt", 6))
    o.append(T(12, 270, "O‘nlab skill o‘rnatilsa ham, doim faqat tavsiflar ro‘yxati turadi (~1% kontekst byudjeti).", "d-tc", 10, 700))
    o.append(T(12, 287, "Ixchamlashdan keyin har skill’ning boshi qaytadi: 5 000 token / jami 25 000 — muhim qoidalar tepada.", "d-m", 9.8))
    return svg(680, 300, "".join(o), "Skill yuklanishi")


@dg
def skill_eval():
    o = [T(0, 14, "Skill’ni baholash: avval holatlar, keyin matn — har o‘zgarishdan so‘ng solishtirish", "d-h", 12, 700)]
    st = [
        (0, "Holatlar", ["3+ realistik vazifa;", "“ishga tushsin/tushmasin”"], "bw"),
        (140, "Bazaviy", ["skill’siz, yangi", "sessiyada"], "bw"),
        (280, "Skill bilan", ["minimal SKILL.md,", "yangi sessiya"], "bT"),
        (420, "Baholash", ["o‘tish ulushi, tokenlar,", "vaqt, regressiyalar"], "bB"),
        (560, "Tuzatish", ["tavsif yoki tana;", "faqat kerakligi"], "bt"),
    ]
    for x, t, s, k in st:
        o.append(B(x, 32, 120, 66, k, t, s, ts=12, ss=9.4, a="middle"))
    for x in (120, 260, 400, 540):
        o.append(A(x, 65, x + 18, 65, "m"))
    o.append(P("M 620 98 L 620 122 L 340 122 L 340 100", "t", dash=True))
    o.append(T(480, 117, "keyingi versiya — yana o‘lchash", "d-tt", 9.4, 600, a="middle"))
    o.append(R(0, 138, 330, 92, "z", 6))
    o.append(T(12, 156, "Ikki o‘lchov", "d-t", 10.6, 700))
    o.append(T(12, 174, "1) to‘g‘ri so‘rovda yuklanadimi, noto‘g‘risida jimmi?", "d-m", 9.6))
    o.append(T(12, 190, "2) yuklanganda natija to‘g‘rimi?", "d-m", 9.6))
    o.append(T(12, 208, "Turli modellarda: Haiku, Sonnet, Opus.", "d-m", 9.6))
    o.append(T(12, 222, "“Ikki Claude”: A loyihalaydi, B sinaydi.", "d-m", 9.6))
    o.append(R(350, 138, 330, 92, "zt", 6))
    o.append(T(362, 156, "Vositalar", "d-tc", 10.6, 700))
    o.append(T(362, 174, "skill-creator: evals.json, benchmark.json", "d-m", 9.6))
    o.append(T(362, 190, "claude plugin eval: CI’da darvoza", "d-m", 9.6))
    o.append(T(362, 208, "/skill-doctor: narx va ishlatilish", "d-m", 9.6))
    o.append(T(362, 222, "skillOverrides: \"off\" — skill’siz bazaviy", "d-m", 9.6))
    return svg(680, 236, "".join(o), "Skill baholash sikli")


@dg
def subagent_ctx():
    o = [T(0, 14, "Subagent: alohida kontekst, asosiy suhbatga faqat xulosa", "d-h", 12, 700)]
    o.append(R(0, 28, 300, 230, "zb", 8))
    o.append(T(12, 46, "Asosiy suhbat", "d-tb", 11, 700))
    rows = [("system prompt + CLAUDE.md", "b"), ("suhbat tarixi", "b"), ("o‘qilgan fayllar, chiqishlar", "b"), ("← xulosa (qisqa)", "bT")]
    y = 56
    for t, k in rows:
        o.append(B(12, y, 276, 30, k, t, [], ts=10.4))
        y += 36
    o.append(T(12, 218, "Asosiy kontekst faqat xulosani ko‘radi:", "d-m", 9.6))
    o.append(T(12, 233, "qidiruv va loglar bu yerga tushmaydi.", "d-m", 9.6))
    # subagent
    o.append(R(380, 28, 300, 140, "zt", 8))
    o.append(T(392, 46, "Subagent (toza kontekst)", "d-tt", 11, 700))
    o.append(B(392, 56, 276, 30, "bw", "o‘z system prompt’i + topshiriq", [], ts=10.4))
    o.append(B(392, 92, 276, 30, "bw", "CLAUDE.md, git holati, skill’lar", [], ts=10.4))
    o.append(B(392, 128, 276, 30, "bw", "o‘z asboblari: Read, Grep, Glob …", [], ts=10.4))
    o.append(A(300, 80, 376, 80, "b"))
    o.append(T(306, 74, "topshiriq", "d-tb", 9.4, 600))
    o.append(A(380, 150, 300, 176, "t"))
    o.append(T(346, 150, "xulosa", "d-tt", 9.4, 600))
    # fork
    o.append(R(380, 180, 300, 78, "za", 8))
    o.append(T(392, 198, "Fork (/subtask)", "d-ta", 11, 700))
    o.append(T(392, 216, "asosiy suhbat nusxasi + o‘sha asboblar;", "d-m", 9.6))
    o.append(T(392, 232, "kontekst kerak bo‘lgan yon vazifa uchun.", "d-m", 9.6))
    o.append(T(392, 248, "Natija baribir xulosa bo‘lib qaytadi.", "d-m", 9.6))
    o.append(R(0, 268, 680, 40, "zc", 6))
    o.append(T(12, 286, "Narx: har subagent o‘z so‘rovlarini yuboradi. Foyda — parallellik va mustaqil ko‘z,", "d-tc", 9.8, 700))
    o.append(T(12, 301, "“aqlliroq javob” emas. Oddiy ish — model: haiku; reviewer — faqat o‘qish asboblari.", "d-m", 9.6))
    return svg(680, 312, "".join(o), "Subagent konteksti")


@dg
def hook_events():
    o = [T(0, 14, "Hook hodisalari agent siklida: qizil — bloklay oladi", "d-h", 12, 700)]
    steps = [
        (0, "SessionStart", "kontekst qo‘shadi", "bw"),
        (112, "UserPromptSubmit", "bloklash, kontekst", "bc"),
        (224, "PreToolUse", "deny / ask / allow", "bc"),
        (336, "asbob", "Read · Edit · Bash · MCP", "bT"),
        (448, "PostToolUse", "formatlash, fikr", "bw"),
        (560, "Stop", "“hali tugatma”", "bc"),
    ]
    for x, t, s, k in steps:
        o.append(B(x, 34, 104, 58, k, t, [s], ts=9.8, ss=8.8, a="middle"))
    for x in (104, 216, 328, 440, 552):
        o.append(A(x, 63, x + 7, 63, "m"))
    o.append(P("M 500 92 L 500 112 L 276 112 L 276 94", "t", dash=True))
    o.append(T(292, 106, "keyingi asbob chaqiruvi", "d-tt", 9, 600))
    o.append(P("M 612 92 L 612 126 L 430 126 L 430 94", "c", dash=True))
    o.append(T(560, 140, "exit 2 → agent davom etadi", "d-tc", 9, 600, a="middle"))
    o.append(R(0, 152, 330, 108, "z", 6))
    o.append(T(12, 170, "Kirish (stdin JSON)", "d-t", 10.6, 700))
    for i, line in enumerate(["hook_event_name, session_id, cwd", "tool_name, tool_input", "tool_response (Post…), prompt (UserPrompt…)", "stop_hook_active (Stop)"]):
        o.append(T(12, 188 + i * 16, line, "d-m", 9.6, mono=True))
    o.append(R(350, 152, 330, 108, "zc", 6))
    o.append(T(362, 170, "Chiqish", "d-tc", 10.6, 700))
    for i, line in enumerate(["0 — e’tiroz yo‘q (ruxsat emas!)", "2 — bloklash, sabab stderr’da", "JSON: permissionDecision,", "additionalContext, decision: block"]):
        o.append(T(362, 188 + i * 16, line, "d-m", 9.6))
    return svg(680, 266, "".join(o), "Hook hodisalari")


@dg
def mcp_cc():
    o = [T(0, 14, "Claude Code — MCP klienti: qayerdan ulanadi, qanday yuklanadi, qancha qaytadi", "d-h", 12, 700)]
    scopes = [("managed", "tashkilot", "bn"), ("local", "~/.claude.json", "bB"), ("project", ".mcp.json (git)", "bT"),
              ("user", "~/.claude.json", "b"), ("plugin / claude.ai", "konnektorlar", "bw")]
    o.append(T(0, 38, "Ko‘lamlar (yuqoridagi yutadi)", "d-t", 10.4, 700))
    y = 46
    for t, s, k in scopes:
        o.append(B(0, y, 200, 32, k, t, [s], ts=10.4, ss=9))
        y += 37
    o.append(A(200, 140, 246, 140, "m"))
    o.append(B(248, 60, 190, 160, "bT", "Claude Code", ["asbob nomlari doim;", "sxemalar — tool search", "bilan kerak bo‘lganda;", "ruxsat qoidalari,", "hook’lar, /mcp"], ts=12, ss=9.6, a="middle"))
    o.append(A(438, 104, 486, 80, "b"))
    o.append(A(438, 140, 486, 140, "b"))
    o.append(A(438, 176, 486, 200, "b"))
    o.append(B(488, 54, 192, 46, "bw", "taskflow · http", ["OAuth, 4-tom serveri"], ts=10.4, ss=9))
    o.append(B(488, 116, 192, 46, "bw", "db · stdio", ["faqat o‘qish ulanishi"], ts=10.4, ss=9))
    o.append(B(488, 178, 192, 46, "bw", "sentry · http", ["xatolar, stack trace"], ts=10.4, ss=9))
    o.append(R(0, 236, 680, 56, "zc", 6))
    o.append(T(12, 254, "Natija: >10 000 token — ogohlantirish; >25 000 token yoki >50 000 belgi — faylga.", "d-tc", 9.8, 700))
    o.append(T(12, 271, "Server matni — ishonchsiz kontent: minimal huquq, xavfli asboblar — ask/deny.", "d-m", 9.6))
    o.append(T(12, 286, "Asbob nomi: mcp__<server>__<asbob> — qoidalar, matcher’lar va subagent tools’da.", "d-m", 9.6, mono=False))
    return svg(680, 298, "".join(o), "MCP klienti")


@dg
def sec_layers():
    o = [T(0, 14, "Himoya qatlamlari va “halokatli uchlik”", "d-h", 12, 700)]
    layers = [
        ("CLAUDE.md, ko‘rsatma", "agent nimaga intiladi — majburiy emas", "bw"),
        ("Ruxsat qoidalari", "deny → ask → allow; buyruq matni bo‘yicha", "bc"),
        ("PreToolUse hook", "o‘z tekshiruvingiz; exit 2 — blok", "ba"),
        ("Auto klassifikatori", "kontekstli baho; model — kafolat emas", "bt"),
        ("Sandbox (OS)", "fayl va tarmoq: Seatbelt / bubblewrap", "bT"),
        ("Konteyner / VM", "butun jarayon izolyatsiyasi", "bn"),
        ("Odam review + CI", "PR, branch protection, testlar", "bB"),
    ]
    y = 30
    for i, (t, s, k) in enumerate(layers):
        o.append(B(0, y, 400, 31, k, t, [], ts=10.6, a="start"))
        dark = k in ("bn", "bB", "bT")
        o.append(T(392, y + 20, s, "d-wm" if dark else "d-m", 9.4, 400, a="end"))
        y += 35
    o.append(T(0, y + 12, "Yuqoridan pastga: kuchliroq, lekin qimmatroq. Bitta qatlamga ishonmang.", "d-m", 9.6))
    # trifecta
    cx, cy = 548, 136
    o.append(R(430, 28, 250, 262, "zc", 8))
    o.append(T(555, 48, "Halokatli uchlik", "d-tc", 11, 700, a="middle"))
    o.append(L(cx, cy - 46, cx - 62, cy + 52, "c", w=1.6))
    o.append(L(cx, cy - 46, cx + 62, cy + 52, "c", w=1.6))
    o.append(L(cx - 62, cy + 52, cx + 62, cy + 52, "c", dash=True, w=1.6))
    o.append(C(cx, cy - 46, 26, "bC", "1"))
    o.append(C(cx - 62, cy + 52, 26, "bC", "2"))
    o.append(C(cx + 62, cy + 52, 26, "bC", "3"))
    o.append(T(cx + 32, cy - 42, "maxfiy ma’lumot", "d-h", 9.4, 700))
    o.append(T(cx - 62, cy + 94, "ishonchsiz kontent", "d-h", 9.4, 700, a="middle"))
    o.append(T(cx + 62, cy + 94, "tashqariga aloqa", "d-h", 9.4, 700, a="middle"))
    o.append(T(555, 254, "Uchtasi birga — ma’lumot sizishi.", "d-m", 9.4, a="middle"))
    o.append(T(555, 270, "Bitta oyoqni kesing: tarmoqni yoping", "d-tc", 9.4, 700, a="middle"))
    o.append(T(555, 284, "yoki sirlarni ko‘rinmas qiling.", "d-tc", 9.4, 700, a="middle"))
    return svg(680, 300, "".join(o), "Himoya qatlamlari")


@dg
def perm_eval():
    o = [T(0, 14, "Asbob chaqiruvi qanday hal qilinadi", "d-h", 12, 700)]
    steps = [
        ("Chaqiruv", ["tool_use:", "Bash, Edit, MCP"], "bw"),
        ("PreToolUse", ["hook: exit 2", "yoki deny"], "ba"),
        ("deny?", ["biror qism", "mos kelsa"], "bc"),
        ("ask?", ["biror qism", "mos kelsa"], "bc"),
        ("allow?", ["har qism allow", "yoki faqat o‘qish"], "b"),
        ("Rejim", ["Manual — so‘rash", "auto — klassifikator", "dontAsk — rad"], "bt"),
    ]
    w, gap = 100, 16
    for i, (t, sub, k) in enumerate(steps):
        x = i * (w + gap)
        o.append(B(x, 34, w, 70, k, t, sub, ts=11, ss=9, a="middle"))
        if i < len(steps) - 1:
            o.append(A(x + w, 69, x + w + gap - 2, 69, "m"))
    # outcomes
    o.append(B(116, 150, 216, 40, "bC", "Blok", ["sabab agentga qaytadi"], ts=11, ss=9, a="middle"))
    o.append(B(348, 150, 100, 40, "ba", "So‘rash", ["siz hal qilasiz"], ts=11, ss=9, a="middle"))
    o.append(B(464, 150, 216, 40, "bT", "Bajarish", ["Bash — sandbox ichida"], ts=11, ss=9, a="middle"))
    o.append(P("M 166 104 L 166 148", "c"))
    o.append(P("M 282 104 L 282 148", "c"))
    o.append(P("M 398 104 L 398 148", "m"))
    o.append(P("M 514 104 L 514 148", "t"))
    o.append(P("M 630 104 L 630 148", "t"))
    o.append(T(172, 124, "ha", "d-tc", 9, 600))
    o.append(T(288, 124, "ha", "d-tc", 9, 600))
    o.append(T(404, 124, "ha", "d-m", 9, 600))
    o.append(T(520, 124, "ha", "d-tt", 9, 600))
    o.append(R(0, 206, 680, 58, "zb", 6))
    o.append(T(12, 224, "Hook’ning “allow”i deny/ask qoidalarini chetlab o‘tmaydi; hook bloki esa allow’dan ustun.", "d-tb", 9.8, 700))
    o.append(T(12, 241, "Murakkab buyruq: cheklov — biror qismga, ruxsat — har qismga. Himoyalangan yo‘llar va xavfli rm —", "d-m", 9.6))
    o.append(T(12, 256, "hech qaysi allow bilan avtomatik o‘tmaydi. Sandbox buyruq matniga emas, OS chaqiruvlariga qaraydi.", "d-m", 9.6))
    return svg(680, 270, "".join(o), "Ruxsat qarori")


@dg
def plugin_anatomy():
    o = [T(0, 14, "Plugin: bitta papka — nomlar fazosidagi komponentlar", "d-h", 12, 700)]
    o.append(R(0, 32, 190, 196, "bw", 6))
    o.append(T(12, 52, "taskflow-dev/", "d-h", 11.5, 700, mono=True))
    files = [".claude-plugin/plugin.json", "skills/<nom>/SKILL.md", "agents/reviewer.md", "hooks/hooks.json", "scripts/protect-files.sh", ".mcp.json · .lsp.json", "bin/ · evals/"]
    for i, f in enumerate(files):
        o.append(T(12, 76 + i * 21, f, "d-m", 9.4, 400, mono=True))
    comps = [
        ("Skill’lar", "/taskflow-dev:prisma-migrate", "b"),
        ("Subagentlar", "taskflow-dev:reviewer", "bt"),
        ("Hook’lar", "settings hook’lari bilan birlashadi", "ba"),
        ("MCP / LSP", "mcp__plugin_taskflow-dev_taskflow__*", "bB"),
        ("userConfig", "token → OS xavfsiz ombori", "bc"),
    ]
    y = 32
    for t, s, k in comps:
        o.append(B(214, y, 314, 34, k, t, [], ts=10.6))
        dark = k in ("bB",)
        o.append(T(520, y + 21, s, "d-wm" if dark else "d-m", 8.8, 400, a="end", mono=True))
        y += 40
    o.append(A(190, 130, 210, 130, "m"))
    o.append(A(528, 130, 548, 130, "t"))
    o.append(B(550, 32, 130, 196, "bT", "Claude Code", ["o‘rnatilgan nusxa:", "~/.claude/plugins/", "", "PLUGIN_ROOT —", "skriptlar", "PLUGIN_DATA —", "kesh, holat"], ts=11.5, ss=9, a="middle"))
    o.append(R(0, 244, 680, 40, "za", 6))
    o.append(T(12, 262, "Faqat plugin.json .claude-plugin/ ichida; qolgani ildizda. Yo‘llar ./ bilan, .. taqiqlangan.", "d-ta", 9.8, 700))
    o.append(T(12, 277, "Ildizdagi CLAUDE.md yuklanmaydi — ko‘rsatmalar skill’da.", "d-m", 9.6))
    return svg(680, 290, "".join(o), "Plugin anatomiyasi")


@dg
def plugin_flow():
    o = [T(0, 14, "Muallifdan foydalanuvchigacha", "d-h", 12, 700)]
    steps = [
        ("Plugin repo", ["plugin.json, skill’lar,", "validate --strict, eval"], "bw"),
        ("Marketplace", ["marketplace.json:", "nom, manba, sha"], "b"),
        ("Qo‘shish", ["/plugin marketplace", "add egasi/repo"], "bt"),
        ("O‘rnatish", ["/plugin install", "nom@marketplace"], "bT"),
        ("Sessiya", ["/reload-plugins,", "/nom:skill"], "bB"),
    ]
    w, gap = 120, 20
    for i, (t, sub, k) in enumerate(steps):
        x = i * (w + gap)
        o.append(B(x, 32, w, 60, k, t, sub, ts=11.5, ss=9.2, a="middle"))
        if i < len(steps) - 1:
            o.append(A(x + w, 62, x + w + gap - 2, 62, "m"))
    o.append(T(0, 118, "Ko‘lam (enabledPlugins qayerga yoziladi):", "d-t", 10.2, 700))
    scopes = [("user", "~/.claude/settings.json", "bw"), ("project", ".claude/settings.json (git)", "bT"),
              ("local", ".claude/settings.local.json", "bw"), ("managed", "tashkilot — o‘chirib bo‘lmaydi", "bn")]
    for i, (t, s, k) in enumerate(scopes):
        x = i * 172
        o.append(B(x, 128, 164, 44, k, t, [s], ts=10.6, ss=8.8))
    o.append(T(0, 192, "Ustuvorlik: managed > local > project > user.  Commit qilingan enabledPlugins yoqadi, lekin yuklamaydi.", "d-m", 9.6))
    o.append(R(0, 204, 680, 44, "zt", 6))
    o.append(T(12, 222, "Yangilanish: rasmiy marketplace’lar — avtomatik; jamoa va uchinchi tomon — standart o‘chiq.", "d-tt", 9.8, 700))
    o.append(T(12, 238, "version o‘zgarmasa, foydalanuvchi eski versiyada qoladi; sha — ko‘rib chiqilgan commit’ga mahkamlash.", "d-m", 9.6))
    return svg(680, 254, "".join(o), "Plugin tarqatish")


@dg
def review_layers():
    o = [T(0, 14, "AI kodini tekshirish qatlamlari", "d-h", 12, 700)]
    st = [
        ("Agent o‘zi", ["test, tsc, lint", "Stop hook, /verify", "dalil: buyruq + chiqish"], "bw"),
        ("Mustaqil review", ["/code-review", "reviewer subagent", "yangi kontekst"], "bt"),
        ("Xavfsizlik", ["/security-review", "SAST, bog‘liqliklar", "sirlar skaneri"], "bc"),
        ("CI va Code Review", ["majburiy testlar", "Claude Code Review", "check run"], "bT"),
        ("Odam", ["diff’ni tushunish", "merge qarori", "javobgarlik"], "bB"),
    ]
    w, gap = 120, 20
    for i, (t, sub, k) in enumerate(st):
        x = i * (w + gap)
        o.append(B(x, 32, w, 86, k, t, sub, ts=11.4, ss=9.2, a="middle"))
        if i < len(st) - 1:
            o.append(A(x + w, 75, x + w + gap - 2, 75, "m"))
    o.append(A(0, 138, 676, 138, "m"))
    o.append(T(0, 156, "arzon, tez, har o‘zgarishda", "d-m", 9.6))
    o.append(T(680, 156, "qimmat, sekin, har PR’da", "d-m", 9.6, a="end"))
    o.append(R(0, 168, 680, 56, "zb", 6))
    o.append(T(12, 186, "Har qatlam boshqasi o‘tkazib yuborganini ushlaydi; topilmasiz review — “xatosiz” degani emas.", "d-tb", 9.8, 700))
    o.append(T(12, 203, "Reviewer har doim nimadir topadi: to‘g‘rilik va xavfsizlikni tuzating, uslubni linter’ga qoldiring.", "d-m", 9.6))
    o.append(T(12, 218, "Merge — odamning qarori: tushunmagan kodni qabul qilmang.", "d-m", 9.6))
    return svg(680, 230, "".join(o), "Tekshirish qatlamlari")


@dg
def tdd_cycle():
    o = [T(0, 14, "Agent bilan TDD: nishon qotiriladi, kod unga yetadi", "d-h", 12, 700)]
    st = [
        ("1 · Qizil", ["spec → testlar,", "yiqilishi shart"], "bc"),
        ("2 · Commit", ["testlar alohida", "commit’da"], "bw"),
        ("3 · Yashil", ["agent faqat kod;", "testlar qulflangan"], "bT"),
        ("4 · Refaktor", ["/simplify,", "testlar yashil"], "bt"),
        ("5 · Review", ["spec bo‘yicha,", "/code-review"], "bB"),
    ]
    w, gap = 120, 20
    for i, (t, sub, k) in enumerate(st):
        x = i * (w + gap)
        o.append(B(x, 32, w, 62, k, t, sub, ts=11.4, ss=9.4, a="middle"))
        if i < len(st) - 1:
            o.append(A(x + w, 63, x + w + gap - 2, 63, "m"))
    o.append(P("M 620 94 L 620 116 L 60 116 L 60 98", "m", dash=True))
    o.append(T(340, 132, "keyingi talab", "d-m", 9.4, 600, a="middle"))
    o.append(R(280, 144, 400, 62, "za", 6))
    o.append(T(292, 162, "PreToolUse hook (3-bosqich):", "d-ta", 9.8, 700))
    o.append(T(292, 178, "*.test.ts, tests/ ga Edit/Write → exit 2", "d-m", 9.6, mono=True))
    o.append(T(292, 196, "Agent nishonga qarab takrorlaydi, siljita olmaydi.", "d-m", 9.6))
    o.append(R(0, 144, 268, 62, "zc", 6))
    o.append(T(12, 162, "Testsiz “tuzat” topshirig‘ida", "d-tc", 9.8, 700))
    o.append(T(12, 178, "eng oson yo‘l — testni o‘zgartirish:", "d-m", 9.6))
    o.append(T(12, 196, ".skip, yumshoq expect, snapshot -u", "d-m", 9.6, mono=True))
    return svg(680, 214, "".join(o), "TDD sikli")


@dg
def ci_flow():
    o = [T(0, 14, "GitHub hodisasidan PR’gacha", "d-h", 12, 700)]
    st = [
        ("Hodisa", ["@claude izohi,", "PR ochildi, cron"], "bw"),
        ("Workflow", ["runner, permissions,", "secrets / OIDC"], "b"),
        ("claude-code-action", ["yozish huquqi, bot", "tekshiruvi; rejim"], "bt"),
        ("Claude Code", ["checkout, asboblar,", "--max-turns"], "bT"),
        ("Natija", ["izoh, commit, PR;", "merge — odam"], "bB"),
    ]
    w, gap = 120, 20
    for i, (t, sub, k) in enumerate(st):
        x = i * (w + gap)
        o.append(B(x, 32, w, 62, k, t, sub, ts=11, ss=9.2, a="middle"))
        if i < len(st) - 1:
            o.append(A(x + w, 63, x + w + gap - 2, 63, "m"))
    o.append(T(0, 120, "Interaktiv: prompt yo‘q → @claude kutiladi, javob izohda.", "d-m", 9.8))
    o.append(T(0, 137, "Avtomatlashtirish: prompt bor → hodisada darhol, natija log’da yoki PR’da.", "d-m", 9.8))
    o.append(R(0, 150, 680, 58, "zc", 6))
    o.append(T(12, 168, "Issue va PR matni — ishonchsiz kontent:", "d-tc", 9.8, 700))
    o.append(T(12, 185, "minimal permissions, aniq --allowedTools, --max-turns va timeout-minutes, sirlar faqat secrets’da,", "d-m", 9.6))
    o.append(T(12, 200, "fork PR’lariga sir berilmaydi, agent o‘z PR’ini merge qilmaydi.", "d-m", 9.6))
    return svg(680, 214, "".join(o), "GitHub Actions oqimi")


@dg
def sdk_arch():
    o = [T(0, 14, "Agent SDK: sizning kodingiz siklni boshqaradi", "d-h", 12, 700)]
    o.append(R(0, 30, 226, 196, "zb", 8))
    o.append(T(12, 50, "Sizning ilovangiz", "d-tb", 11, 700))
    lines = ["query({ prompt, options })", "allowedTools / disallowed", "canUseTool(name, input)", "hooks: PreToolUse …", "tool() + createSdkMcpServer", "for await (msg of q)"]
    for i, l in enumerate(lines):
        o.append(B(12, 62 + i * 26, 202, 22, "bw", None, [l], ss=9.2, mono=True))
    o.append(B(272, 42, 196, 172, "bT", "Claude Code sikli", ["kontekst va ixchamlash", "Read · Edit · Bash", "Grep · Glob · MCP", "subagentlar, skill’lar", "ruxsatlar, hook’lar", "sessiya, checkpoint"], ts=11.5, ss=9.6, a="middle"))
    o.append(B(514, 92, 166, 70, "bB", "Claude API", ["model: Opus / Sonnet /", "Haiku 5.5"], ts=11.5, ss=9.4, a="middle"))
    o.append(A(226, 80, 268, 80, "b"))
    o.append(T(232, 72, "prompt", "d-tb", 9, 600))
    o.append(P("M 272 186 L 230 186", "t"))
    o.append(T(232, 202, "xabar", "d-tt", 9, 600))
    o.append(P("M 272 128 L 230 128", "c", dash=True))
    o.append(T(232, 120, "so‘rov", "d-tc", 9, 600))
    o.append(A(468, 118, 510, 118, "m"))
    o.append(A(512, 138, 470, 138, "m"))
    o.append(R(0, 238, 680, 42, "zt", 6))
    o.append(T(12, 256, "Xabarlar: system/init → assistant (tool_use) → user (tool_result) → … → result (subtype, cost, turns).", "d-tt", 9.6, 700))
    o.append(T(12, 272, "canUseTool va hook’lar — siklning ichiga sizning kodingiz qo‘ng‘iroqlari (callback).", "d-m", 9.6))
    return svg(680, 286, "".join(o), "Agent SDK arxitekturasi")


@dg
def cc_timeline():
    X0, MW = 96, 25.4
    def x(m, d=15):  # m: 0 = 2025-fevral
        return X0 + (m + (d - 1) / 30) * MW
    o = [T(0, 14, "Claude Code: 2025-fevral → 2026-dekabr", "d-h", 12, 700)]
    months = ["f", "m", "a", "m", "i", "i", "a", "s", "o", "n", "d", "y", "f", "m", "a", "m", "i", "i", "a", "s", "o", "n", "d"]
    for i, mo in enumerate(months):
        o.append(T(x(i), 32, mo, "d-m", 8.6, 600, a="middle"))
        o.append(L(x(i, 1), 36, x(i, 1), 330, "g", dash=True))
    o.append(T(x(0, 1) + 2, 46, "2025", "d-m", 8.6, 700))
    o.append(T(x(11, 1) + 2, 46, "2026", "d-m", 8.6, 700))
    lanes = [("Modellar", "zb", 52, 54), ("Claude Code", "zt", 112, 54), ("Kengaytmalar", "za", 172, 54), ("Xavfsizlik", "zc", 232, 46), ("CI · review", "z", 284, 46)]
    for name, k, y, h in lanes:
        o.append(R(0, y, 680, h, k, 6))
        o.append(T(8, y + h / 2 + 4, name, "d-t", 10, 700))
    def ev(m, y, k, label, pos, d=15):
        cx = x(m, d)
        o.append(C(cx, y, 4, k))
        o.append(T(cx, {-1: y - 8, 1: y + 15, 2: y + 26}[pos], label, "d-t", 8.4, 600, a="middle"))
    for m, lab, pos in [(0, "3.7 Sonnet", -1), (3, "Claude 4", 1), (7, "Sonnet 4.5", -1), (9, "Opus 4.5", 1),
                        (12, "Opus 4.6", -1), (16, "Fable 5", 1), (17, "Opus 5", -1), (19, "5.5 oilasi", 1), (21, "Fable 5.2", -1)]:
        ev(m, 80, "bB", lab, pos)
    for m, lab, pos in [(0, "preview", -1), (3, "GA", 1), (7, "2.0", -1), (8, "bulut", 1), (10, "Slack", -1),
                        (14, "routines", 1), (15, "agent view", -1), (21, "2.1.336", 1)]:
        ev(m, 140, "bT", lab, pos)
    for m, lab, pos in [(4, "hook’lar", -1), (5, "subagent", 1), (8, "plugin+skill", -1), (10, "standart", 1),
                        (12, "xotira", -1), (19, "AGENTS.md", -1), (19, "plugin eval", 1)]:
        ev(m, 200, "bn", lab, pos)
    for m, lab, pos in [(8, "sandbox", -1), (13, "auto preview", 1), (17, "auto GA", -1), (19, "auto standart", 1), (20, "-p Manual", -1)]:
        ev(m, 257, "bC", lab, pos)
    for m, lab, pos in [(3, "GitHub Actions", 1), (7, "Agent SDK", -1), (20, "Code Review GA", 1)]:
        ev(m, 309, "bT", lab, pos)
    o.append(T(0, 350, "Manba: rasmiy changelog va hujjatlar; oylar taxminiy o‘rta nuqtada.", "d-m", 9.2))
    return svg(680, 356, "".join(o), "Claude Code xronologiyasi")
