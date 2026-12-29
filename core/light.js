// The choice of light. All parts of the app use the same choice. The Library also keeps it in its folder with the other reading settings.
const KEY = 'library', TIMES = 'librarySaved', FIELDS = ['theme', 'when', 'from', 'to'];
const read = key => { try { return JSON.parse(localStorage[key]) || {}; } catch { return {}; } };
export const light = () => ({ theme: 'auto', when: 'both', from: '20:00', to: '07:00', ...Object.fromEntries(Object.entries(read(KEY)).filter(([k]) => FIELDS.includes(k))) });
export function setLight(change) {
  localStorage[KEY] = JSON.stringify({ ...light(), ...read(KEY), ...change });
  localStorage[TIMES] = JSON.stringify({ ...read(TIMES), reading: Date.now() });
}
