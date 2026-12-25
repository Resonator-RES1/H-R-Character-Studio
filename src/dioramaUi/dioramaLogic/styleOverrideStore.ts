/**
 * Hearth & Roast — IndexedDB Style Override Persistence Store
 *
 * Persists per-lot and per-prop `styleId` / `styleOverride` records so mixed
 * styles can render side-by-side and survive reloads. Falls back seamlessly to
 * an in-memory map when IndexedDB is unavailable (Node tests, private mode).
 */

import {
  DEFAULT_STYLE_PRESET_ID,
  normalizeStyleId,
  sanitizeStyleOverridePatch,
  type StudioArtStyleId,
  type StyleOverridePatch,
  type StyleOverrideRecord,
} from '../../diorama-core/dioramaStyles';

export const STYLE_OVERRIDES_DB_NAME = 'hearth-roast-studio-styles-v1';
export const STYLE_OVERRIDES_DB_VERSION = 1;
const LOT_STORE = 'lot_styles';
const PROP_STORE = 'prop_styles';
const META_STORE = 'style_meta';
const DEFAULT_STYLE_META_KEY = 'defaultStyleId';

export type StyleTargetScope = 'lot' | 'prop';

export interface StyleOverridePersistenceState {
  defaultStyleId: StudioArtStyleId;
  lotOverrides: Record<string, StyleOverrideRecord>;
  propOverrides: Record<string, StyleOverrideRecord>;
}

export interface StyleOverrideStorageAdapter {
  loadAll(): Promise<StyleOverridePersistenceState>;
  putOverride(scope: StyleTargetScope, id: string, record: StyleOverrideRecord): Promise<void>;
  deleteOverride(scope: StyleTargetScope, id: string): Promise<void>;
  setDefaultStyleId(styleId: StudioArtStyleId): Promise<void>;
  clearAll(): Promise<void>;
}

function emptyState(): StyleOverridePersistenceState {
  return {
    defaultStyleId: DEFAULT_STYLE_PRESET_ID,
    lotOverrides: {},
    propOverrides: {},
  };
}

function sanitizeRecord(raw: unknown): StyleOverrideRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const styleId = normalizeStyleId(typeof obj.styleId === 'string' ? obj.styleId : null);
  if (!styleId) return null;
  const styleOverride = sanitizeStyleOverridePatch(obj.styleOverride);
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
    ? obj.updatedAt
    : undefined;
  return {
    styleId,
    ...(styleOverride ? { styleOverride } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

/** In-memory adapter used in headless tests or when IndexedDB is unavailable */
export function createMemoryStyleOverrideAdapter(
  initial?: Partial<StyleOverridePersistenceState>
): StyleOverrideStorageAdapter {
  let defaultStyleId: StudioArtStyleId =
    normalizeStyleId(initial?.defaultStyleId) ?? DEFAULT_STYLE_PRESET_ID;
  const lots = new Map<string, StyleOverrideRecord>(
    Object.entries(initial?.lotOverrides ?? {})
  );
  const props = new Map<string, StyleOverrideRecord>(
    Object.entries(initial?.propOverrides ?? {})
  );

  const mapFor = (scope: StyleTargetScope) => (scope === 'lot' ? lots : props);

  return {
    async loadAll() {
      return {
        defaultStyleId,
        lotOverrides: Object.fromEntries(lots.entries()),
        propOverrides: Object.fromEntries(props.entries()),
      };
    },
    async putOverride(scope, id, record) {
      const cleaned = sanitizeRecord(record);
      if (cleaned) mapFor(scope).set(id, cleaned);
    },
    async deleteOverride(scope, id) {
      mapFor(scope).delete(id);
    },
    async setDefaultStyleId(styleId) {
      defaultStyleId = normalizeStyleId(styleId) ?? DEFAULT_STYLE_PRESET_ID;
    },
    async clearAll() {
      defaultStyleId = DEFAULT_STYLE_PRESET_ID;
      lots.clear();
      props.clear();
    },
  };
}

function openStyleOverridesDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(STYLE_OVERRIDES_DB_NAME, STYLE_OVERRIDES_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LOT_STORE)) {
          db.createObjectStore(LOT_STORE);
        }
        if (!db.objectStoreNames.contains(PROP_STORE)) {
          db.createObjectStore(PROP_STORE);
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const FORBIDDEN_OVERRIDE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeOverrideKey(key: string): boolean {
  return key.length > 0 && !FORBIDDEN_OVERRIDE_KEYS.has(key);
}

function readAllFromStore(
  db: IDBDatabase,
  storeName: string
): Promise<Record<string, StyleOverrideRecord>> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const out: Record<string, StyleOverrideRecord> = Object.create(null);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve(out);
          return;
        }
        const key = String(cursor.key);
        const cleaned = sanitizeRecord(cursor.value);
        if (cleaned && isSafeOverrideKey(key)) {
          out[key] = cleaned;
        }
        cursor.continue();
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve(Object.create(null));
    }
  });
}

/** Browser IndexedDB adapter with graceful silent fallback if blocked */
export function createIndexedDbStyleOverrideAdapter(): StyleOverrideStorageAdapter {
  const memoryFallback = createMemoryStyleOverrideAdapter();
  let dbPromise: Promise<IDBDatabase | null> | null = null;

  const getDb = () => {
    if (!dbPromise) dbPromise = openStyleOverridesDb();
    return dbPromise;
  };

  const storeNameFor = (scope: StyleTargetScope) => (scope === 'lot' ? LOT_STORE : PROP_STORE);

  return {
    async loadAll() {
      const db = await getDb();
      if (!db) return memoryFallback.loadAll();

      const [lotOverrides, propOverrides, defaultStyleId] = await Promise.all([
        readAllFromStore(db, LOT_STORE),
        readAllFromStore(db, PROP_STORE),
        new Promise<StudioArtStyleId>((resolve) => {
          try {
            const tx = db.transaction(META_STORE, 'readonly');
            const req = tx.objectStore(META_STORE).get(DEFAULT_STYLE_META_KEY);
            req.onsuccess = () => {
              resolve(
                normalizeStyleId(typeof req.result === 'string' ? req.result : null) ??
                  DEFAULT_STYLE_PRESET_ID
              );
            };
            req.onerror = () => resolve(DEFAULT_STYLE_PRESET_ID);
          } catch {
            resolve(DEFAULT_STYLE_PRESET_ID);
          }
        }),
      ]);

      return { defaultStyleId, lotOverrides, propOverrides };
    },

    async putOverride(scope, id, record) {
      const cleaned = sanitizeRecord({ ...record, updatedAt: record.updatedAt ?? Date.now() });
      if (!cleaned) return;
      await memoryFallback.putOverride(scope, id, cleaned);

      const db = await getDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(storeNameFor(scope), 'readwrite');
          tx.objectStore(storeNameFor(scope)).put(cleaned, id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },

    async deleteOverride(scope, id) {
      await memoryFallback.deleteOverride(scope, id);
      const db = await getDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(storeNameFor(scope), 'readwrite');
          tx.objectStore(storeNameFor(scope)).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },

    async setDefaultStyleId(styleId) {
      const normalized = normalizeStyleId(styleId) ?? DEFAULT_STYLE_PRESET_ID;
      await memoryFallback.setDefaultStyleId(normalized);
      const db = await getDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(META_STORE, 'readwrite');
          tx.objectStore(META_STORE).put(normalized, DEFAULT_STYLE_META_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },

    async clearAll() {
      await memoryFallback.clearAll();
      const db = await getDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction([LOT_STORE, PROP_STORE, META_STORE], 'readwrite');
          tx.objectStore(LOT_STORE).clear();
          tx.objectStore(PROP_STORE).clear();
          tx.objectStore(META_STORE).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },
  };
}

export class StyleOverrideStore {
  private readonly adapter: StyleOverrideStorageAdapter;
  private state: StyleOverridePersistenceState = emptyState();

  constructor(adapter?: StyleOverrideStorageAdapter) {
    this.adapter = adapter ?? createIndexedDbStyleOverrideAdapter();
  }

  async hydrate(): Promise<StyleOverridePersistenceState> {
    this.state = await this.adapter.loadAll();
    return this.getSnapshot();
  }

  getSnapshot(): StyleOverridePersistenceState {
    return {
      defaultStyleId: this.state.defaultStyleId,
      lotOverrides: { ...this.state.lotOverrides },
      propOverrides: { ...this.state.propOverrides },
    };
  }

  getLotOverride(lotId: string): StyleOverrideRecord | undefined {
    return this.state.lotOverrides[lotId];
  }

  getPropOverride(propUid: string): StyleOverrideRecord | undefined {
    return this.state.propOverrides[propUid];
  }

  async setLotStyle(
    lotId: string,
    styleId: StudioArtStyleId,
    styleOverride?: StyleOverridePatch
  ): Promise<StyleOverrideRecord> {
    if (!isSafeOverrideKey(lotId)) {
      throw new Error(`Invalid lot override key: ${lotId}`);
    }
    const record = sanitizeRecord({
      styleId,
      ...(styleOverride ? { styleOverride } : {}),
      updatedAt: Date.now(),
    });
    if (!record) {
      throw new Error(`Invalid style override for lot: ${lotId}`);
    }
    this.state.lotOverrides[lotId] = record;
    await this.adapter.putOverride('lot', lotId, record);
    return record;
  }

  async resetLotStyle(lotId: string): Promise<void> {
    if (!isSafeOverrideKey(lotId)) return;
    delete this.state.lotOverrides[lotId];
    await this.adapter.deleteOverride('lot', lotId);
  }

  async setPropStyle(
    propUid: string,
    styleId: StudioArtStyleId,
    styleOverride?: StyleOverridePatch
  ): Promise<StyleOverrideRecord> {
    if (!isSafeOverrideKey(propUid)) {
      throw new Error(`Invalid prop override key: ${propUid}`);
    }
    const record = sanitizeRecord({
      styleId,
      ...(styleOverride ? { styleOverride } : {}),
      updatedAt: Date.now(),
    });
    if (!record) {
      throw new Error(`Invalid style override for prop: ${propUid}`);
    }
    this.state.propOverrides[propUid] = record;
    await this.adapter.putOverride('prop', propUid, record);
    return record;
  }

  async resetPropStyle(propUid: string): Promise<void> {
    if (!isSafeOverrideKey(propUid)) return;
    delete this.state.propOverrides[propUid];
    await this.adapter.deleteOverride('prop', propUid);
  }

  async setDefaultStyleId(styleId: StudioArtStyleId): Promise<void> {
    const normalized = normalizeStyleId(styleId) ?? DEFAULT_STYLE_PRESET_ID;
    this.state.defaultStyleId = normalized;
    await this.adapter.setDefaultStyleId(normalized);
  }

  async clearAll(): Promise<void> {
    this.state = emptyState();
    await this.adapter.clearAll();
  }
}

export const studioStyleOverrideStore = new StyleOverrideStore();
