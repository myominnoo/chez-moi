// IndexedDB, as promises. upgrade(database, oldVersion) creates the stores.
export function database(name, version, upgrade) {
  let db;
  const open = () => db ||= new Promise((ok, no) => {
    const r = indexedDB.open(name, version);
    r.onupgradeneeded = e => upgrade(r.result, e.oldVersion);
    r.onblocked = () => no(new Error('Chez moi was updated. Close its other tabs, then reload.'));
    r.onsuccess = () => {
      r.result.onversionchange = () => {
        r.result.close();
        db = null;
      };
      ok(r.result);
    };
    r.onerror = () => no(r.error);
  });
  return async (stores, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const t = d.transaction(stores, mode), r = fn(t);
      t.oncomplete = () => ok(r?.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  };
}
// A store of single values.
export const values = (run, store) => ({
  get: key => run([store], 'readonly', t => t.objectStore(store).get(key)),
  set: (key, value) => run([store], 'readwrite', t => { value === undefined ? t.objectStore(store).delete(key) : t.objectStore(store).put(value, key); }),
});
