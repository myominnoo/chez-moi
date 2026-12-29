// Books and reading positions live in IndexedDB; nothing leaves the device.
import { database } from '../../core/db.js';
const run = database('chez-moi-library', 2, (d, old) => {
  if (old < 1) {
    d.createObjectStore('books', { keyPath: 'id' });
    d.createObjectStore('files');
  }
  if (old < 2) {
    d.createObjectStore('notes', { keyPath: 'id' }).createIndex('book', 'book');
    d.createObjectStore('kv');
  }
});
export const list = () => run(['books'], 'readonly', t => t.objectStore('books').getAll());
export const get = id => run(['books'], 'readonly', t => t.objectStore('books').get(id));
export const file = id => run(['files'], 'readonly', t => t.objectStore('files').get(id));
export const add = (book, blob) => run(['books', 'files'], 'readwrite', t => {
  t.objectStore('files').put(blob, book.id);
  return t.objectStore('books').put(book);
});
export const patch = (id, change) => run(['books'], 'readwrite', t => {
  const s = t.objectStore('books'), r = s.get(id);
  r.onsuccess = () => r.result && s.put({ ...r.result, ...change });
});
export const remove = id => run(['books', 'files'], 'readwrite', t => {
  t.objectStore('files').delete(id);
  t.objectStore('books').delete(id);
});

// Notes now live in Markdown files (notefile.js). These reach the ones older versions kept here, until they are moved.
export const notes = book => run(['notes'], 'readonly', t => t.objectStore('notes').index('book').getAll(book));
export const allNotes = () => run(['notes'], 'readonly', t => t.objectStore('notes').getAll());
export const dropNotes = ids => run(['notes'], 'readwrite', t => {
  const s = t.objectStore('notes');
  ids.forEach(id => s.delete(id));
});
export const kv = key => run(['kv'], 'readonly', t => t.objectStore('kv').get(key));
export const setKv = (key, value) =>
  run(
    ['kv'],
    'readwrite',
    t => { value === undefined ? t.objectStore('kv').delete(key) : t.objectStore('kv').put(value, key); }
  );
