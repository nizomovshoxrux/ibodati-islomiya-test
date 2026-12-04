---
num: 6
title: Embeddinglar va pgvector: ma’no bo‘yicha qidiruv
short: Embeddinglar
en: Text embeddings, chunking and vector search in PostgreSQL
zone: teal
zonename: Bilim va qidiruv
roadmap: 19-hafta
time: 8–10 soat
versions: Voyage 4 · voyageai 0.6 · pgvector 0.8.7 · PostgreSQL 19
lead: Foydalanuvchi “hisobimga kira olmayman” deb yozadi, yordam markazidagi maqola esa “Parolni tiklash” deb nomlangan — umumiy so‘z yo‘q, oddiy qidiruv hech narsa topmaydi. **Embedding** — matnni ma’nosini aks ettiruvchi sonlar vektoriga aylantirish: ma’nosi yaqin matnlarning vektorlari ham yaqin. Bob embedding modellarini (Voyage AI), o‘xshashlik o‘lchovlarini, hujjatlarni bo‘laklarga ajratishni, vektorlarni PostgreSQL’da `pgvector` bilan saqlash va indekslashni, filtrlar, narx va modelni almashtirishni beradi. Bu — 7-bobdagi RAG’ning poydevori.
---

## Embedding nima

**Vazifasi.** Embedding modeli matnni (so‘z, gap, sahifa) **qat’iy uzunlikdagi vektorga** aylantiradi — masalan, 1024 ta haqiqiy son. Model shunday o‘qitilganki, ma’nosi yaqin matnlar vektor fazosida yaqin joylashadi, uzoq mavzular — uzoqda.

::: fig Embedding fazosida ma’nosi yaqin matnlar bir-biriga yaqin: so‘rov eng yaqin qo‘shnilarni topadi
<!--dg:embedding_space-->
:::

| Vazifa | Qanday |
|---|---|
| **Semantik qidiruv** | So‘rov vektoriga eng yaqin hujjat vektorlari |
| **RAG** (7-bob) | Topilgan bo‘laklar modelga kontekst sifatida |
| **Dublikatlarni topish** | “Bu murojaat avvalgisi bilan bir xilmi?” — juda yaqin vektorlar |
| **Klasterlash** | Murojaatlarni mavzular bo‘yicha guruhlash |
| **Tavsiya** | “Shunga o‘xshash vazifalar” |
| **Tasniflash** | Belgilangan misollarga eng yaqin qo‘shnilar (kNN) |

**Qachon emas:** aniq qiymat bo‘yicha qidiruv (ID, email, buyurtma raqami, aniq nom) — embedding “o‘xshashini” topadi, aynanini emas; bu yerda SQL `WHERE` yoki to‘liq matnli qidiruv (3-tom) to‘g‘ri. Eng yaxshi natija ko‘pincha **ikkalasini birga** ishlatganda (gibrid qidiruv, 7-bob).

## O‘xshashlik o‘lchovlari

| O‘lchov | Formula | pgvector | Izoh |
|---|---|---|---|
| **Kosinus o‘xshashlik** | `a·b / (‖a‖·‖b‖)` | `1 - (a <=> b)` | Yo‘nalishni solishtiradi; −1…1 |
| **Skalyar ko‘paytma** | `a·b` | `(a <#> b) * -1` | Normallangan vektorlarda kosinus bilan bir xil, tezroq |
| **Evklid masofa (L2)** | `‖a − b‖` | `a <-> b` | Normallangan vektorlarda tartib kosinus bilan bir xil |

Voyage embeddinglari **uzunligi 1 ga normallangan** — kosinus va skalyar ko‘paytma bir xil, L2 bo‘yicha tartib ham bir xil. Amalda hamma joyda **kosinus masofa** (`<=>`) va unga mos indeks (`vector_cosine_ops`) ishlatiladi.

::: warn Diqqat
**O‘xshashlik soni — nisbiy, mutlaq emas.** Haqiqiy modellarda bir-biriga umuman aloqasiz matnlar ham 0.3–0.5 kosinus o‘xshashlik berishi mumkin, “juda yaqin” esa 0.8 dan yuqori — chegara modelga, tilga va matn uzunligiga bog‘liq. “0.75 dan yuqori — tegishli” degan chegarani **o‘z ma’lumotingizda** o‘lchab tanlang (7-, 10-boblar). Sandbox’dagi o‘quv model aloqasiz matnlarga ~0 beradi — bu uning soddaligi.
:::

## Embedding modellari: Voyage AI

Anthropic o‘zi embedding modeli bermaydi; hujjatlari **Voyage AI** (MongoDB tarkibida) ni tavsiya qiladi.

| Model | O‘lcham | Nima uchun |
|---|---|---|
| `voyage-4-large` | 1024 (256, 512, 2048) | Eng yuqori sifat, ko‘p tilli |
| `voyage-4` | 1024 (256, 512, 2048) | Sifat va narx muvozanati — standart tanlov |
| `voyage-4-lite` | 1024 (256, 512, 2048) | Eng arzon va tez |
| `voyage-code-4` | 1024 (…) | Kod qidiruvi |
| `voyage-context-4` | 1024 (…) | Bo‘lakni butun hujjat konteksti bilan embedding qilish |
| `voyage-multimodal-3.5` | 1024 (…) | Matn, rasm va video aralash |
| `voyage-4-nano` | 2048 (…) | Ochiq vaznli (Apache 2.0), o‘z serveringizda |

Hammasida kontekst — 32 000 token; reranker’lar — `rerank-3` va `rerank-3-lite` (7-bob).

::: api vo.embed({ input, model, inputType, outputDimension? }) ¦ voyageai
Matn yoki matnlar ro‘yxatini (1000 tagacha) vektorlarga aylantiradi. `inputType` — `'query'` (qidiruv so‘rovi) yoki `'document'` (indekslanadigan matn): model har biriga o‘z yo‘riqnomasini qo‘shadi — qidiruv uchun **tashlab ketmang**. `outputDimension` — qisqaroq vektor (Matryoshka: birinchi N son ham ma’noli).

**Qaytaradi:** `{ data: [{ embedding: number[], index }], model, usage: { totalTokens } }` — `index` kirishdagi o‘rin.

```ts
import { VoyageAIClient } from 'voyageai'
const vo = new VoyageAIClient({ apiKey: process.env.VOYAGE_API_KEY })
// MongoDB Atlas’dan olingan kalit bilan: new VoyageAIClient({ apiKey, environment: 'https://ai.mongodb.com/v1' })

const docs = await vo.embed({ input: chunks.map(c => c.text), model: 'voyage-4', inputType: 'document' })
const [query] = (await vo.embed({ input: ['hisobimga kira olmayman'], model: 'voyage-4', inputType: 'query' })).data
```

**Qachon:** indekslash (hujjatlar, partiyalarda) va har qidiruv so‘rovi (bitta matn). **Qachon emas:** bir xil matnni qayta-qayta — natijani keshlang (kontent xeshi bo‘yicha).

**Tipik xato:** so‘rovni ham `'document'` sifatida (yoki `inputType` siz) embedding qilish — qidiruv sifati pasayadi; yoki hujjatlarni bitta modelda, so‘rovni boshqasida — vektorlar solishtirib bo‘lmaydi.
:::

**Limitlar va partiyalar.** Bitta so‘rovda 1000 tagacha matn va jami tokenlar chegarasi (`voyage-4` — 320K, `voyage-4-large` — 120K, `voyage-4-lite` — 1M). Minglab bo‘lakni indekslash — fon vazifasi (BullMQ, 3-tom 8-bob): partiyalarga bo‘lish, rate limit’da qayta urinish, natijani `index` bo‘yicha joyiga qo‘yish.

**Kvantlash va o‘lcham.** `outputDtype: 'int8'` — 4 baravar, `'binary'` — 32 baravar kam joy; `outputDimension: 256` — 4 baravar qisqa vektor. Saqlangan 1024 o‘lchamli vektorni qisqartirsangiz — birinchi N sonni olib, **qayta normallang**.

## Bo‘laklash (chunking)

Uzun hujjatni bitta vektorga aylantirsangiz, u **hamma mavzularning o‘rtachasi** bo‘lib qoladi — aniq savolga mos kelmaydi. Shuning uchun hujjat **bo‘laklarga** (chunk) bo‘linadi va har biri alohida embedding qilinadi.

| Strategiya | Qanday | Qachon |
|---|---|---|
| **Belgilangan o‘lcham** | Har N token/so‘z, ustma-ust (overlap) bilan | Tuzilmasiz matn |
| **Tuzilma bo‘yicha** | Sarlavhalar, xatboshilar, ro‘yxatlar chegarasida | Hujjatlar, maqolalar — **standart tanlov** |
| **Semantik** | Ma’no o‘zgargan joyda (qo‘shni gaplar embeddingi farqi) | Uzun, sarlavhasiz matnlar |
| **Kontekstli** | Bo‘lak oldiga hujjat va bo‘lim nomi yoki qisqa izoh | Bo‘lak o‘zi alohida tushunarsiz (“Buni sozlamalarda o‘zgartiring”) |

Amaliy qoidalar:

- **O‘lcham**: 200–800 token oralig‘ida boshlang; kichik bo‘lak — aniq, lekin kontekst kam; katta — kontekst ko‘p, lekin “shovqin” ham. O‘z eval’ingiz bilan tanlang (7-bob).
- **Overlap** 10–20% — chegarada kesilgan fikr ikkala bo‘lakda ham qoladi.
- **Metama’lumot** har bo‘lakda: hujjat ID, sarlavhalar yo‘li (`Billing › Pulni qaytarish`), URL, `updated_at`, tashkilot (`org_id`), til. Bu — filtr, manba havolasi va yangilash uchun.
- **Kontekstli retrieval**: bo‘lak matni oldiga “Hujjat: Pulni qaytarish siyosati. Bo‘lim: Muddatlar.” qo‘shib embedding qilish qidiruv xatolarini sezilarli kamaytiradi; `voyage-context-4` buni model darajasida qiladi.

```ts
function chunkMarkdown(doc: Doc, maxWords = 250): Chunk[] {
  const out: Chunk[] = []
  let path: string[] = [], buf: string[] = [], words = 0
  const flush = () => { if (buf.length) out.push({ docId: doc.id, heading: path.join(' › '), text: buf.join('\n\n') }); buf = []; words = 0 }
  for (const block of doc.body.split(/\n{2,}/)) {
    const h = block.match(/^(#{1,3})\s+(.*)/)
    if (h) { flush(); path = [...path.slice(0, h[1].length - 1), h[2]]; continue }
    const n = block.split(/\s+/).length
    if (words + n > maxWords) flush()
    buf.push(block); words += n
  }
  flush()
  return out
}
```

## pgvector: vektorlar PostgreSQL’da

`pgvector` — PostgreSQL kengaytmasi: `vector(n)` turi, masofa operatorlari va taxminiy yaqin qo‘shni (ANN) indekslari. Alohida vektor bazasi (Pinecone, Qdrant, Weaviate…) shart emas: vektorlar odatdagi jadvalda, tranzaksiyalar, `JOIN`, `WHERE org_id = …`, zaxira nusxa va ruxsatlar bilan birga.

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE doc_chunks (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      uuid    NOT NULL REFERENCES organizations (id),
  doc_id      uuid    NOT NULL REFERENCES help_docs (id) ON DELETE CASCADE,
  chunk_index int     NOT NULL,
  heading     text    NOT NULL,
  content     text    NOT NULL,
  content_sha text    NOT NULL,              -- o‘zgarmagan bo‘lakni qayta embedding qilmaslik uchun
  model       text    NOT NULL,              -- 'voyage-4'
  embedding   vector(1024) NOT NULL,
  UNIQUE (doc_id, chunk_index)
);
```

::: api ORDER BY embedding <=> $1 LIMIT k ¦ pgvector
Eng yaqin `k` ta qatorni qaytaradi. `<=>` — kosinus masofa (0 — bir xil yo‘nalish, 2 — qarama-qarshi); o‘xshashlik `1 - masofa`. Vektor parametr sifatida matn ko‘rinishida beriladi: `'[0.12,-0.03,…]'`.

```sql
SELECT id, heading, content, 1 - (embedding <=> $1) AS similarity
FROM doc_chunks
WHERE org_id = $2                             -- tenant filtri — majburiy
ORDER BY embedding <=> $1
LIMIT 5;
```

```ts
const { rows } = await db.query(sql, [JSON.stringify(queryEmbedding), orgId])   // pgvector '[…]' formatini qabul qiladi
```

**Qachon:** semantik qidiruv, RAG retrieval. **Qachon emas:** juda katta (yuz millionlab) vektorlar va millisekund talabi — maxsus vektor bazasi yoki sharding kerak bo‘lishi mumkin.

**Tipik xato:** `ORDER BY 1 - (embedding <=> $1) DESC` — natija to‘g‘ri, lekin **indeks ishlatilmaydi** (indeks faqat `ORDER BY operator ASC` ni taniydi). Tartiblashni masofa bo‘yicha qiling, o‘xshashlikni faqat `SELECT` da hisoblang.
:::

### Indekslar: HNSW va IVFFlat

Indeksiz qidiruv — har qatorni solishtirish (aniq, lekin `O(n)`). ANN indekslari **taxminiy**: juda tez, lekin ba’zan eng yaqinlardan birini o‘tkazib yuborishi mumkin (recall < 100%).

| | **HNSW** | **IVFFlat** |
|---|---|---|
| Tuzilma | Ko‘p qatlamli graf | Klasterlar (`lists`) |
| Qurish | Sekinroq, ko‘p xotira; bo‘sh jadvalda ham quriladi | Tez; **ma’lumot yuklangandan keyin** qurish kerak |
| Qidiruv | Tez, recall yuqori | `probes` ga bog‘liq |
| Sozlamalar | `m` (16), `ef_construction` (64); so‘rovda `hnsw.ef_search` (40) | `lists` (qatorlar/1000 dan boshlab), `ivfflat.probes` |
| Tavsiya | **Standart tanlov** | Juda katta jadval va qurish vaqti muhim bo‘lsa |

::: api CREATE INDEX … USING hnsw (embedding vector_cosine_ops) ¦ pgvector
Kosinus masofa uchun HNSW indeksi. Operator sinfi so‘rovdagi operatorga mos bo‘lishi shart: `<=>` → `vector_cosine_ops`, `<->` → `vector_l2_ops`, `<#>` → `vector_ip_ops`.

```sql
CREATE INDEX CONCURRENTLY doc_chunks_embedding_idx
  ON doc_chunks USING hnsw (embedding vector_cosine_ops);

-- so‘rov darajasida aniqlikni oshirish (sekinroq):
BEGIN; SET LOCAL hnsw.ef_search = 100; SELECT …; COMMIT;
```

**Qachon:** bir necha o‘n ming bo‘lakdan ko‘p bo‘lsa. **Qachon emas:** bir necha ming qator — to‘liq skan millisekundlarda va aniq.

**Tipik xato:** indeks `vector_l2_ops` bilan, so‘rov `<=>` bilan — indeks ishlatilmaydi (`EXPLAIN` da `Seq Scan`). `vector` indeksi **2000 o‘lchamgacha**; kattaroq vektor uchun `halfvec` (4000 gacha) yoki `outputDimension` bilan qisqaroq vektor.
:::

### Filtrlar va iterativ skan

ANN indeksi **avval** eng yaqinlarni topadi, `WHERE` filtri **keyin** qo‘llanadi. Standart `ef_search = 40` da indeks ~40 nomzod beradi; filtr ulardan 10% ini qoldirsa — 5 ta natija o‘rniga 4 ta qaytadi. pgvector 0.8 dan beri **iterativ skan** buni tuzatadi:

```sql
SET hnsw.iterative_scan = relaxed_order;   -- yetarli natija topilguncha indeksni davom ettiradi
SET hnsw.max_scan_tuples = 20000;          -- chegara (standart)
```

Tenant bo‘yicha qattiq ajratish kerak bo‘lsa — har tashkilot uchun alohida **partial index** yoki partitsiyalash (katta tashkilotlar uchun), kichiklar uchun to‘liq skan ham yetadi.

### Joy va tezlik

- `vector(1024)` — har qator ~4 KB (`4 × o‘lcham + 8` bayt); 1 million bo‘lak — ~4 GB faqat vektorlar, indeks ham shuncha atrofida.
- `halfvec` — ikki baravar kam joy, sifat deyarli o‘zgarmaydi: `embedding::halfvec(1024)` ustida indeks.
- **Binary quantization** — `binary_quantize(embedding)::bit(1024)` ustida Hamming (`<~>`) bo‘yicha tez saralash, keyin top-N ni to‘liq vektor bilan qayta tartiblash.

## ORM’lar bilan

- **Prisma 7**: `embedding Unsupported("vector(1024)")` — maydon sxemada bor, lekin o‘qish va qidiruv `$queryRaw` orqali; migratsiyada `CREATE EXTENSION` va indeks qo‘lda.
- **Drizzle**: `vector('embedding', { dimensions: 1024 })` ustun turi va `cosineDistance()` yordamchisi — qidiruv tipli query builder bilan.
- **Node `pg`**: `pgvector` paketi (`pgvector.toSql(arr)`) yoki oddiy `JSON.stringify(arr)`.

## Modelni almashtirish va versiyalash

Turli modellarning vektorlari **solishtirib bo‘lmaydi** — hatto o‘lchami bir xil bo‘lsa ham. Shuning uchun har bo‘lakda `model` ustuni va modelni almashtirish rejasi:

1. Yangi ustun (`embedding_v2`) yoki alohida jadval, yangi indeks.
2. Fon vazifasi hamma bo‘laklarni yangi model bilan qayta embedding qiladi (partiyalar, rate limit, davom ettirish mumkin bo‘lgan tartibda).
3. Eval bilan sifatni solishtirish (7-, 10-boblar), keyin qidiruvni yangi ustunga o‘tkazish.
4. Eski ustun va indeksni o‘chirish.

Hujjat o‘zgarsa — faqat o‘zgargan bo‘laklar (`content_sha` boshqa) qayta embedding qilinadi; o‘chirilgan hujjat bo‘laklari `ON DELETE CASCADE` bilan ketadi.

::: rare
- **`sparsevec`** — siyrak vektorlar (masalan, SPLADE kabi “o‘rganilgan kalit so‘z” modellari) — gibrid qidiruv uchun.
- **Subvector indekslash** — `subvector(embedding, 1, 256)` ustida indeks, keyin to‘liq vektor bilan qayta tartiblash (Matryoshka modellari uchun).
- **`voyage-context-4`** — `contextualized_embed()`: bir hujjat bo‘laklari birga, har biri butun hujjat kontekstini “biladi”.
- **Multimodal embeddinglar** — skrinshot va rasm bo‘yicha qidiruv (`voyage-multimodal-3.5`).
- **Redis vektor to‘plamlari / Redis Query Engine** — Redis 8 da vektor qidiruv (3-tom 7-bob).
- **pgvectorscale** (StreamingDiskANN) — juda katta jadvallar uchun disk asosidagi indeks.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **To‘liq matnli qidiruv** (`tsvector`, `pg_trgm`) | Aniq so‘zlar, nomlar, xatoli yozuv; embedding bilan gibrid (7-bob) |
| **Maxsus vektor bazasi** (Qdrant, Weaviate, Pinecone, Milvus) | Yuz millionlab vektor, murakkab filtrlar, alohida masshtablash |
| **Elasticsearch / OpenSearch** | Allaqachon qidiruv klasteri bor; BM25 + vektor bir joyda |
| **Boshqa embedding provayderlari** (OpenAI, Google, Cohere, ochiq modellar) | Mavjud infratuzilma, til yoki narx talabi; o‘zingizning eval’ingizda solishtiring |

## Tipik xatolar

1. **Hujjatni bo‘laklamasdan** butunligicha embedding qilish.
2. **`inputType` yo‘q** yoki so‘rov `'document'` sifatida.
3. **Turli modellar vektorlarini aralashtirish** (`model` ustuni yo‘q).
4. **`ORDER BY similarity DESC`** — indeks ishlatilmaydi.
5. **Operator sinfi va operator mos emas** (`l2_ops` + `<=>`).
6. **Tenant filtri yo‘q** — boshqa tashkilot hujjatlari qidiruvda.
7. **Filtr bilan kam natija** — iterativ skan yoqilmagan.
8. **O‘xshashlik chegarasini “ko‘zda” tanlash** — eval’siz.
9. **O‘zgarmagan bo‘laklarni qayta embedding qilish** — keraksiz xarajat.
10. **Indekslashni HTTP so‘rov ichida** — fon vazifasi o‘rniga.

## Xavfsizlik

- **Tenant izolyatsiyasi** — har qidiruvda `org_id` filtri yoki RLS (3-tom 5-bob); ANN indeksi ruxsatlarni bilmaydi.
- **Embedding’dan matnni qisman tiklash mumkin** — vektorlarni ham shaxsiy ma’lumot kabi himoyalang (kirish huquqlari, zaxira nusxalar, o‘chirish so‘rovlari).
- **Tashqi provayderga matn ketadi** — embedding API’ga yuboriladigan matnlarda maxfiy ma’lumot bo‘lmasligi yoki shartnoma/ma’lumot saqlash siyosati tekshirilgan bo‘lishi kerak.
- **Indeksga “zaharli” hujjat** — foydalanuvchilar yuklagan kontent qidiruvga tushsa, u keyin promptga ham tushadi (7-, 11-boblar: indirect prompt injection).

::: new Embeddinglar 2026
- **Voyage 4 seriyasi** (2026-yanvar): `voyage-4-large`, `voyage-4`, `voyage-4-lite` va ochiq vaznli `voyage-4-nano`; `voyage-multimodal-3.5` (video bilan).
- **`voyage-context-4`** (iyun) va **`voyage-code-4`** (avgust); reranker’lar **`rerank-3`**, **`rerank-3-lite`** (sentabr).
- **Voyage — MongoDB Atlas’da**: kalitlar Atlas’da, endpoint `ai.mongodb.com`.
- **pgvector 0.8.x**: iterativ indeks skanlari, filtrlangan so‘rovlar uchun yaxshiroq baholash; 0.8.3–0.8.7 — HNSW vakuum va IVFFlat tuzatishlari; PostgreSQL 18–19 qo‘llab-quvvatlanadi.
:::

## Mashqlar

Sandbox’da `import { VoyageAIClient } from 'voyageai'` — **o‘quv embedding modeli**: haqiqiy neyron tarmoq emas, so‘z o‘zaklari va sinonim guruhlaridan deterministik vektorlar (uzunligi 1). Ma’nosi yaqin matnlar (“parolni unutdim” — “password reset”) yaqin chiqadi, model nomlari, o‘lchamlar, `inputType` va limitlar API’dagidek tekshiriladi. SQL mashqlari — brauzerdagi PostgreSQL 19 va haqiqiy pgvector 0.8.7.

:::: ex oson | Kosinus va top-k
`cosine(a, b)` — kosinus o‘xshashlik (normallanmagan vektorlar uchun ham to‘g‘ri; nol vektor bilan — 0). `topK(query, items, k)` — `items: [{ id, vector }]` dan `query` ga eng yaqin `k` tasini `[{ id, score }]` ko‘rinishida, `score` kamayish tartibida.
::: ans
```js
function cosine(a, b) {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}
function topK(query, items, k) {
  return items.map(it => ({ id: it.id, score: cosine(query, it.vector) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, k)
}
```
Bu — “to‘liq skan” (aniq kNN). Bir necha ming element uchun yetarli; undan ko‘pida — ANN indeksi.
:::
::::

:::: ex o‘rta | Xatboshilar bo‘yicha bo‘laklash
`chunkText(text, maxWords)`: matnni xatboshilarga (`\n\n` va undan ko‘p bo‘sh qator) ajrating va ketma-ket xatboshilarni bitta bo‘lakka **so‘zlar soni `maxWords` dan oshmaguncha** yig‘ing. Bitta xatboshining o‘zi `maxWords` dan uzun bo‘lsa — uni so‘zlar bo‘yicha `maxWords` lik qismlarga bo‘ling. Bo‘lak ichida xatboshilar `\n\n` bilan qo‘shiladi; bo‘sh bo‘laklar bo‘lmasin.
::: ans
```js
function chunkText(text, maxWords) {
  const paras = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  const out = []
  let buf = [], n = 0
  const flush = () => { if (buf.length) out.push(buf.join('\n\n')); buf = []; n = 0 }
  for (const p of paras) {
    const words = p.split(/\s+/)
    if (words.length > maxWords) {
      flush()
      for (let i = 0; i < words.length; i += maxWords) out.push(words.slice(i, i + maxWords).join(' '))
      continue
    }
    if (n + words.length > maxWords) flush()
    buf.push(p); n += words.length
  }
  flush()
  return out
}
```
Haqiqiy loyihada so‘z emas, **token** bo‘yicha o‘lchanadi va uzun xatbosh gap chegarasida bo‘linadi; overlap ham qo‘shiladi.
:::
::::

:::: ex o‘rta | Partiyalab embedding
`embedAll(texts, batchSize)`: `voyage-4`, `inputType: 'document'`, har so‘rovda ko‘pi bilan `batchSize` ta matn. Natija — vektorlar massivi, **kirish tartibida** (javobdagi `index` bo‘yicha joylang).
::: ans
```js
const vo = new VoyageAIClient()
async function embedAll(texts, batchSize) {
  const out = new Array(texts.length)
  for (let start = 0; start < texts.length; start += batchSize) {
    const batch = texts.slice(start, start + batchSize)
    const r = await vo.embed({ input: batch, model: 'voyage-4', inputType: 'document' })
    for (const d of r.data) out[start + d.index] = d.embedding
  }
  return out
}
```
Production’da partiyalar navbat orqali, xatoda qayta urinish bilan; tayyor partiyalar natijasi darhol bazaga yoziladi — jarayon uzilsa, boshidan emas, to‘xtagan joyidan davom etadi.
:::
::::

:::: ex o‘rta | Semantik qidiruv
`search(query, docs, k)`: hujjatlarni (`'document'`) va so‘rovni (`'query'`) `voyage-4` bilan embedding qiling; skalyar ko‘paytma bo‘yicha (vektorlar normallangan) eng yaqin `k` tasini `[{ text, score }]` ko‘rinishida qaytaring.
::: ans
```js
const vo = new VoyageAIClient()
async function search(query, docs, k) {
  const d = await vo.embed({ input: docs, model: 'voyage-4', inputType: 'document' })
  const q = (await vo.embed({ input: [query], model: 'voyage-4', inputType: 'query' })).data[0].embedding
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
  return d.data.map(x => ({ text: docs[x.index], score: dot(q, x.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}
```
Real tizimda hujjat vektorlari oldindan hisoblanib bazada turadi; har so‘rovda faqat so‘rov embedding qilinadi.
:::
::::

:::: ex o‘rta | pgvector: tenant ichida qidiruv
`chunks` jadvalida (tayyor) `org_id = 1` bo‘laklaridan `'[1,0,0]'` vektoriga eng yaqin **2 tasini** qaytaring: `id`, `content`, `similarity` (`1 - kosinus masofa`, 3 xonagacha yaxlitlangan `numeric`). Tartiblash — masofa bo‘yicha (indeks ishlata oladigan shaklda).
::: ans
```sql
SELECT id, content, round((1 - (embedding <=> '[1,0,0]'))::numeric, 3) AS similarity
FROM chunks
WHERE org_id = 1
ORDER BY embedding <=> '[1,0,0]'
LIMIT 2;
```
:::
::::

:::: ex qiyin | HNSW indeksi
`chunks` jadvaliga kosinus masofa uchun HNSW indeksini `chunks_embedding_idx` nomi bilan yarating va `ORDER BY embedding <=> '[1,0,0]' LIMIT 5` so‘rovi uchun `EXPLAIN` ni ko‘ring. Test `enable_seqscan` ni o‘chirib, rejada aynan shu indeks ishlatilganini tekshiradi.
::: ans
```sql
CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
SET enable_seqscan = off;
EXPLAIN SELECT id FROM chunks ORDER BY embedding <=> '[1,0,0]' LIMIT 5;
```
Kichik jadvalda planner o‘zi to‘liq skanni tanlaydi (u arzonroq) — `enable_seqscan = off` faqat tekshirish uchun. Operator sinfi `vector_l2_ops` bo‘lsa, `<=>` so‘rovi bu indeksdan foydalana olmaydi.
:::
::::

:::: ex o‘rta | Bo‘lak sxemasini loyihalang
TaskFlow yordam markazida 300 ta maqola (o‘zbek va rus tillarida), har biri o‘rtacha 1200 so‘z, haftasiga 10–20 tasi tahrirlanadi; har tashkilot o‘z ichki “wiki” maqolalarini ham qo‘sha oladi. `doc_chunks` jadvali, bo‘laklash strategiyasi, indekslar va yangilash jarayonini taklif qiling.
::: ans
**Jadval:** `doc_chunks (id, org_id NULL — umumiy yordam markazi uchun, doc_id, chunk_index, heading_path, lang, content, content_sha, model, embedding vector(1024), updated_at)`; umumiy maqolalar `org_id IS NULL`, tashkilot wiki’si — o‘z `org_id` si bilan; qidiruvda `WHERE org_id IS NULL OR org_id = $org`. **Bo‘laklash:** sarlavhalar bo‘yicha (H2/H3), ~300–400 so‘z, 15% overlap; bo‘lak matni oldiga “Maqola: … › Bo‘lim: …” (kontekstli retrieval); `lang` ustuni — foydalanuvchi tiliga mos bo‘laklarni ustun qo‘yish uchun (ko‘p tilli model ikkala tilni ham bitta fazoda joylaydi). **Hajm:** 300 × ~4 bo‘lak ≈ 1200 bo‘lak + wiki’lar — bir necha ming; boshida indekssiz ham tez, o‘sish uchun HNSW `vector_cosine_ops` va `(org_id)` B-tree; `hnsw.iterative_scan = relaxed_order`. **Yangilash:** maqola saqlanganda navbatga vazifa → qayta bo‘laklash → `content_sha` o‘zgargan bo‘laklarni embedding qilish → bitta tranzaksiyada eski bo‘laklarni almashtirish; o‘chirilgan maqola — `ON DELETE CASCADE`. Har kecha nazorat: `model` ustuni joriy modelga mos kelmaydigan bo‘laklar soni (0 bo‘lishi kerak).
:::
::::

::: q
1. Embedding nima va qaysi vazifalarda kalit so‘z qidiruvidan yaxshi?
2. Kosinus, skalyar ko‘paytma va L2 farqi; normallangan vektorlarda-chi?
3. `inputType` nima uchun kerak?
4. Nima uchun hujjatlar bo‘laklanadi; bo‘lak o‘lchami va overlap qanday tanlanadi?
5. pgvector’da eng yaqin qo‘shnilar so‘rovi qanday yoziladi va indeks qachon ishlatilmaydi?
6. HNSW va IVFFlat farqi; `ef_search` nimaga ta’sir qiladi?
7. Filtrli ANN so‘rovida nega natija kam bo‘lishi mumkin va qanday tuzatiladi?
8. Embedding modelini qanday almashtirasiz?
:::

::: src
- [Claude Platform: Embeddings (Voyage AI)](https://platform.claude.com/docs/en/build-with-claude/embeddings)
- [pgvector](https://github.com/pgvector/pgvector)
- [pgvector CHANGELOG (PGXN)](https://pgxn.org/dist/vector/CHANGELOG.html)
- [Anthropic: Introducing Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [MongoDB: Voyage AI models](https://www.mongodb.com/docs/voyageai/models/)
:::
