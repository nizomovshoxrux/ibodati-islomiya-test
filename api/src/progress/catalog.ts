import data from './catalog.json' with { type: 'json' }
import type { Catalog } from './snapshot.js'

/** `export_app.py` markdown’dan yaratadi: mashqlar va ularning maksimal XP’i, boblar kalitlari. */
export const CATALOG: Catalog = data as Catalog
