let database;
function openAlbum() {
  if (!window.indexedDB) return Promise.reject(Error('此设备无法使用相册存储'));
  if (!database)
    database = new Promise((resolve, reject) => {
      const req = indexedDB.open('iceland.postcards', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('images');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e) => {
      database = null;
      throw e;
    });
  return database;
}
export async function storePostcard(id, jpeg) {
  const db = await openAlbum();
  const bytes = Uint8Array.from(atob(jpeg.slice(jpeg.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const image = new Blob([bytes], { type: 'image/jpeg' });
  await new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readwrite');
    tx.objectStore('images').put(image, id);
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}
export async function albumImage(id) {
  const db = await openAlbum();
  return new Promise((resolve, reject) => {
    const r = db.transaction('images').objectStore('images').get(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
