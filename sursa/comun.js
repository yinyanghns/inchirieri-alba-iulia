// Ce folosește „Contul meu” (cont.js): legătura cu Firebase și comenzile
import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, Timestamp } from 'firebase/firestore/lite';

export const auth = window.FIREBASE && initializeAuth(initializeApp(window.FIREBASE), { persistence: browserLocalPersistence });
export const bd = auth && getFirestore(auth.app);
if (auth && window.FIREBASE.proba) { connectAuthEmulator(auth, window.FIREBASE.proba, { disableWarnings: true }); connectFirestoreEmulator(bd, '127.0.0.1', 8180); }

export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), lei = n => Number(n).toLocaleString('ro-RO', n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + ' RON';
export const ziua = d => d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' });
export const STARI = { trimisa: 'Trimisă', confirmata: 'Confirmată', finalizata: 'Finalizată', anulata: 'Anulată' };

// Lista cu perioade: ultimele luni și fiecare an, începând cu primul
export function perioade(select, primul) {
  const acum = new Date().getFullYear();
  select.innerHTML = '<option value="3l">Ultimele 3 luni</option><option value="6l">Ultimele 6 luni</option><option value="12l">Ultimul an</option>'
    + Array.from({ length: Math.max(1, acum - primul + 1) }, (_, i) => `<option>${acum - i}</option>`).join('');
}
export function interval(v) {
  if (!v.endsWith('l')) return [Timestamp.fromDate(new Date(+v, 0, 1)), Timestamp.fromDate(new Date(+v + 1, 0, 1))];
  const de = new Date(), zi = de.getDate();
  de.setDate(1); de.setMonth(de.getMonth() - parseInt(v)); de.setDate(Math.min(zi, new Date(de.getFullYear(), de.getMonth() + 1, 0).getDate())); de.setHours(0, 0, 0, 0);
  return [Timestamp.fromDate(de), Timestamp.fromDate(new Date(9000, 0, 1))];
}
export const detalii = c => `<ul>${c.utilaje.map(u => `<li><img src="foto/${u.consumabil ? `consumabile/${encodeURIComponent(u.id)}.jpg` : encodeURIComponent(u.id) + '.jpg'}" alt="" width="56" height="56" loading="lazy">${u.consumabil && document.body.hasAttribute('data-fara-consumabile') ? `<span class="fara-link">${esc(u.titlu)}</span>` : `<a href="${u.consumabil ? `consumabile/${encodeURIComponent(u.id)}.html` : `utilaje/${encodeURIComponent(u.id)}.html`}">${esc(u.titlu)}</a>`}<span>${u.consumabil && !u.cost ? 'La cerere' : lei(u.cost)}</span></li>`).join('')}</ul>
<p>${c.utilaje.every(u => u.consumabil) ? 'De cumpărat' : `Perioada: ${c.zile === 1 ? 'o zi' : c.zile + (c.zile % 100 > 0 && c.zile % 100 < 20 ? ' zile' : ' de zile')}${c.data ? ', din ' + esc(c.data.split('-').reverse().join('.')) : ''}`}. Preț estimat.</p>`;
