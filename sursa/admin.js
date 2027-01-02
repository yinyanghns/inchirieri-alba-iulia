// Pagina firmei: comenzile tuturor clienților. Accesul îl dau regulile din firestore.rules (colecția „admini”), nu pagina.
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, query, where, orderBy } from 'firebase/firestore/lite';
import { auth, bd, $, $$, esc, lei, ziua, STARI, perioade, interval, detalii } from './comun.js';

const PASI = { trimisa: ['confirmata', 'anulata'], confirmata: ['finalizata', 'anulata'], finalizata: ['confirmata'], anulata: ['trimisa'] };
const BUTOANE = { trimisa: 'Pune înapoi la noi', confirmata: 'Confirmă', finalizata: 'Finalizează', anulata: 'Anulează' };
const { cost, plusZile, ziuaRo, ocupatDe } = window.inchirieri; // din js/site.js, ca site-ul și firma să socotească la fel
let comenzi = [], ocupari = {}, stare = 'trimisa', cererea = 0;
const spune = t => { $('#stare-comenzi').textContent = t; };
const simplu = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const anii = (de, pana) => de === pana ? ziuaRo(de) : ziuaRo(de).slice(0, 5) + '–' + ziuaRo(pana);

// ——— Utilajele ocupate: ocupat/toate se schimbă odată cu starea comenzii, în aceeași tranzacție ———
const toate = () => doc(bd, 'ocupat', 'toate');
const optiune = id => [...$('#f-adauga').utilaj.options].find(o => o.value === id);
const utilaj = id => { const o = optiune(id), [zi, sapt, luna] = (o?.dataset.tarife || '0 0 0').split(' ').map(Number); return { id, titlu: o?.textContent || id, zi, sapt, luna, bucati: +o?.dataset.bucati || 1 }; };
class Ocupat extends Error {}
// Pune comanda în p. Dacă un utilaj este deja dat în acele zile, se oprește și spune care și de cine.
function ocupa(p, nr, c) {
  if (!c.data) return;
  const iduri = [...new Set(c.utilaje.filter(u => !u.consumabil).map(u => String(u.id)))];
  if (!iduri.length) return;
  for (const id of iduri) {
    const u = utilaj(id), [x] = ocupatDe(p, u, c.data, c.zile);
    if (x) throw new Ocupat(`${u.titlu} este deja închiriat ${anii(x.de, x.pana)} (comanda ${x.nr}${comenzi.find(y => y.nr === x.nr) ? ', ' + comenzi.find(y => y.nr === x.nr).c.nume : ''}).`);
  }
  p[nr] = { u: iduri, de: c.data, pana: plusZile(c.data, c.zile - 1) };
}
async function schimba(f) {
  ocupari = await runTransaction(bd, async t => {
    const r = await t.get(toate()), p = { ...(r.data()?.p || {}) };
    await f(t, p);
    // Perioadele trecute de peste o lună nu mai sunt de folos
    const veche = plusZile(new Date().toISOString().slice(0, 10), -31);
    Object.keys(p).forEach(nr => { if (p[nr].pana < veche) delete p[nr]; });
    t.set(toate(), { p });
    return p;
  });
  deseneazaOcupate();
}
function deseneazaOcupate() {
  const azi = plusZile(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), 0);
  const l = Object.entries(ocupari).filter(([, x]) => x.pana >= azi).sort(([, x], [, y]) => x.de.localeCompare(y.de));
  $('#nr-ocupate').textContent = l.reduce((s, [, x]) => s + x.u.length, 0);
  $('#ocupate').innerHTML = l.map(([nr, x]) => `<li><b>${esc(anii(x.de, x.pana))}</b> ${x.u.map(id => esc(utilaj(id).titlu)).join(', ')} <small>${esc(comenzi.find(y => y.nr === nr)?.c.nume || '')} Nr. ${esc(nr)}</small></li>`).join('') || '<li>Nimic închiriat acum.</li>';
}
const motiv = er => er instanceof Ocupat ? er.message : er.code === 'permission-denied' ? 'Nu s-a salvat: regulile din Firebase nu sunt la zi.' : 'Nu s-a salvat. Încearcă din nou.';

function rand({ nr, c }) {
  try {
    const cifre = String(c.telefon || '').replace(/[^\d+]/g, ''), wa = cifre.replace(/^\+|^00/, '').replace(/^0/, '40');
    const d = c.creat.toDate();
    return `<li><details data-nr="${esc(nr)}"><summary><span><b>${esc(c.nume || 'Fără nume')}</b><small>${ziua(d)}, ${d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })} · Nr. ${esc(nr)}</small>${c.data ? `<small>Închiriere: ${esc(anii(c.data, plusZile(c.data, c.zile - 1)))}</small>` : ''}</span><i class="s-${esc(c.stare)}">${esc(STARI[c.stare] || c.stare)}</i><b>${lei(c.total)}</b><span class="vezi-c">Vezi</span></summary>
<p class="contact">${cifre ? `<a href="tel:${cifre}">${esc(c.telefon)}</a> <a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : 'Fără telefon'} ${c.email ? `<a href="mailto:${encodeURIComponent(c.email)}">${esc(c.email)}</a>` : ''}</p>
${detalii(c)}
<div class="butoane">${(PASI[c.stare] || ['trimisa']).map((s, i) => `<button type="button" class="btn${i ? ' negru' : ''}" data-pune="${s}">${s === 'confirmata' && c.stare === 'finalizata' ? 'Pune înapoi la confirmate' : BUTOANE[s]}</button>`).join('')}</div></details></li>`;
  } catch (er) { return `<li><p>Comanda ${esc(nr)} nu poate fi citită.</p></li>`; }
}
function deseneaza() {
  const cauta = simplu($('#cauta-c').value.trim()), cifre = cauta.replace(/\D/g, '');
  const gasite = comenzi.filter(({ nr, c }) => !cauta || [nr, c.nume, c.email].some(x => simplu(x).includes(cauta)) || (cifre.length > 3 && String(c.telefon || '').replace(/\D/g, '').includes(cifre)));
  $$('#stari button').forEach(b => {
    const s = b.dataset.stare;
    b.querySelector('b').textContent = gasite.filter(x => !s || x.c.stare === s).length;
    b.setAttribute('aria-pressed', s === stare);
  });
  const l = gasite.filter(x => !stare || x.c.stare === stare);
  $('#comenzi').innerHTML = l.map(rand).join('');
  spune(l.length ? '' : 'Nicio comandă aici.');
}
async function incarca() {
  const a = ++cererea, [de, pana] = interval($('#perioada').value);
  spune('Se încarcă…'); $('#comenzi').innerHTML = '';
  try {
    const [r, o] = await Promise.all([getDocs(query(collection(bd, 'comenzi'), where('creat', '>=', de), where('creat', '<', pana), orderBy('creat', 'desc'))), getDoc(toate()).catch(() => null)]);
    if (a !== cererea) return;
    ocupari = o?.data()?.p || {};
    comenzi = r.docs.map(x => ({ nr: x.id, c: x.data() }));
    deseneaza(); deseneazaOcupate();
  } catch (er) { console.warn(er.code || er); if (a === cererea) spune('Nu am putut încărca comenzile. Încearcă din nou.'); }
}
$('#comenzi').onclick = async e => {
  const b = e.target.closest('[data-pune]'); if (!b) return;
  const nr = b.closest('details').dataset.nr, x = comenzi.find(x => x.nr === nr), noua = b.dataset.pune;
  b.closest('.butoane').querySelectorAll('button').forEach(x => { x.disabled = true; });
  try {
    await schimba(async (t, p) => {
      delete p[nr];
      if (noua === 'confirmata') ocupa(p, nr, x.c);
      t.update(doc(bd, 'comenzi', nr), { stare: noua });
    });
    x.c.stare = noua; deseneaza(); spune(`Comanda ${nr}: ${STARI[noua].toLowerCase()}.`);
  } catch (er) { console.warn(er.code || er); deseneaza(); spune(motiv(er)); }
};
// Închirierile făcute la telefon sau la sediu: o comandă fără cont, confirmată din prima
$('#f-adauga').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, u = utilaj(f.utilaj.value), zile = +f.zile.value, b = f.querySelector('.btn'), text = $('#stare-adauga');
  const pret = cost(u, zile), litere = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const nr = new Date().toISOString().slice(2, 10).replaceAll('-', '') + '-' + [...crypto.getRandomValues(new Uint8Array(5))].map(x => litere[x % 32]).join('');
  const c = { client: '', nume: f.nume.value.trim(), email: '', telefon: f.telefon.value.trim(), utilaje: [{ id: u.id, titlu: u.titlu, cost: pret }], zile, data: f.data.value, total: pret, stare: 'confirmata' };
  b.disabled = true; text.textContent = 'Se salvează…';
  try {
    await schimba(async (t, p) => { ocupa(p, nr, c); t.set(doc(bd, 'comenzi', nr), { ...c, creat: serverTimestamp() }); });
    f.reset(); text.textContent = `Salvat: ${u.titlu}, ${anii(c.data, plusZile(c.data, zile - 1))}.`;
    stare = 'confirmata'; await incarca();
  } catch (er) { console.warn(er.code || er); text.textContent = motiv(er); }
  b.disabled = false;
};
$('#stari').onclick = e => { const b = e.target.closest('button'); if (b) { stare = b.dataset.stare; deseneaza(); } };
$('#cauta-c').oninput = deseneaza;
$('#perioada').onchange = incarca;
$('#din-nou').onclick = incarca;

const arata = ce => $$('[data-admin]').forEach(x => { x.hidden = x.dataset.admin !== ce; });
if (auth) onAuthStateChanged(auth, async u => {
  comenzi = []; $('#comenzi').innerHTML = '';
  if (!u) return arata('afara');
  const sef = await getDoc(doc(bd, 'admini', u.uid)).then(x => x.exists(), () => false);
  if (sef) { arata('da'); perioade($('#perioada'), 2027); incarca(); } else { $('#idul').textContent = u.uid; arata('nu'); }
});
