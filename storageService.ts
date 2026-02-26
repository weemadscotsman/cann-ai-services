
/**
 * CANN.ON.AI_VAULT: Studio-Grade Storage Engine
 * Hardened for v6.0 with Schema Integrity & Project Persistence.
 */

import { AssetMetadata, TimelineScene, PlanningTask, AnalyticsMetric } from '../types';

const DB_NAME = 'CannonAIStudioVault';
const DB_VERSION = 6; // Upgraded for Analytics Support
const STORE_ASSETS = 'assets';
const STORE_PROJECT = 'project_state';
const STORE_ANALYTICS = 'analytics';
const SCHEMA_VERSION = '6.1.0-ANALYTICS-HARDENED';

class CannonVault {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_PROJECT)) {
          db.createObjectStore(STORE_PROJECT, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_ANALYTICS)) {
          db.createObjectStore(STORE_ANALYTICS, { keyPath: 'id', autoIncrement: true });
        }
      };

      request.onsuccess = async () => {
        this.db = request.result;
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }

  public validateMetadata(meta: Partial<AssetMetadata>): AssetMetadata {
    return {
      name: meta.name || 'UNTITLED_NODE',
      type: meta.type || 'application/octet-stream',
      size: meta.size || 0,
      productionDate: meta.productionDate || new Date().toISOString(),
      priority: meta.priority || 'med',
      apiObject: meta.apiObject || null,
      prompt: meta.prompt || '',
      schemaVersion: SCHEMA_VERSION,
      governanceHash: btoa(Math.random().toString()).slice(0, 12)
    };
  }

  async saveAsset(id: string, data: Blob, metadata: Partial<AssetMetadata>): Promise<void> {
    if (!this.db) await this.init();
    const validatedMeta = this.validateMetadata(metadata);
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ASSETS], 'readwrite');
      const store = transaction.objectStore(STORE_ASSETS);
      const payload = { id, data, metadata: validatedMeta, timestamp: Date.now() };
      const request = store.put(payload);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getAllAssets(): Promise<any[]> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ASSETS], 'readonly');
      const store = transaction.objectStore(STORE_ASSETS);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async saveProjectState(timeline: TimelineScene[], plan: PlanningTask[]): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_PROJECT], 'readwrite');
      const store = transaction.objectStore(STORE_PROJECT);
      store.put({ key: 'manifest', timeline, plan, timestamp: Date.now() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getProjectState(): Promise<{ timeline: TimelineScene[], plan: PlanningTask[] } | null> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_PROJECT], 'readonly');
      const store = transaction.objectStore(STORE_PROJECT);
      const request = store.get('manifest');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async logMetric(metric: Omit<AnalyticsMetric, 'id' | 'timestamp'>): Promise<void> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ANALYTICS], 'readwrite');
      const store = transaction.objectStore(STORE_ANALYTICS);
      store.add({ ...metric, timestamp: Date.now() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getMetrics(limit: number = 100): Promise<AnalyticsMetric[]> {
    if (!this.db) await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_ANALYTICS], 'readonly');
      const store = transaction.objectStore(STORE_ANALYTICS);
      const request = store.openCursor(null, 'prev');
      const results: AnalyticsMetric[] = [];
      request.onsuccess = (event: any) => {
        const cursor = event.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getStorageEstimate(): Promise<{ usage: number; quota: number }> {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      return { usage: estimate.usage || 0, quota: estimate.quota || 0 };
    }
    return { usage: 0, quota: 0 };
  }

  async ingestLargeFile(file: File): Promise<string> {
    const assetId = `vault_${Math.random().toString(36).substr(2, 9)}`;
    await this.saveAsset(assetId, file, { name: file.name, size: file.size, type: file.type });
    return assetId;
  }
}

export const vault = new CannonVault();
