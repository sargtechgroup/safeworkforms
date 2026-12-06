const DB_NAME = 'safetydocs_offline_v1';
const STORE_QUEUE = 'sync_queue';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineRequest({ url, method = 'POST', body, label = 'Offline Submission' }) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    const req = store.add({
      url,
      method,
      body,
      label,
      createdAt: new Date().toISOString()
    });
    req.onsuccess = () => {
      window.dispatchEvent(new CustomEvent('safetydocs-offline-queue-changed'));
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineQueue() {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function removeOfflineQueueItem(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const req = tx.objectStore(STORE_QUEUE).delete(id);
    req.onsuccess = () => {
      window.dispatchEvent(new CustomEvent('safetydocs-offline-queue-changed'));
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

export async function syncOfflineQueue(token) {
  if (!navigator.onLine || !token) return { synced: 0, remaining: 0 };
  const items = await getOfflineQueue();
  let synced = 0;
  for (const item of items) {
    try {
      const res = await fetch(item.url, {
        method: item.method || 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(item.body)
      });
      if (res.ok) {
        await removeOfflineQueueItem(item.id);
        synced += 1;
      }
    } catch {
      // Stop on network error; retry on next online event
      break;
    }
  }
  const remaining = (await getOfflineQueue()).length;
  return { synced, remaining };
}
