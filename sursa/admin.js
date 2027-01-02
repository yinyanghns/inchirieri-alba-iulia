// Pagina firmei: comenzile tuturor clienților. Accesul îl dau regulile din firestore.rules (colecția „admini”), nu pagina.
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, updateDoc, query, where, orderBy } from 'firebase/firestore/lite';
import { auth, bd, $, $$, esc, lei, ziua, STARI, perioade, interval, detalii } from './comun.js';

const PASI = { trimisa: ['confirmata', 'anulata'], confirmata: ['finalizata', 'anulata'], finalizata: ['confirmata'], anulata: ['trimisa'] };
const BUTOANE = { trimisa: 'Pune înapoi la noi', confirmata: 'Confirmă', finalizata: 'Finalizează', anulata: 'Anulează' };
let comenzi = [], stare = 'trimisa', cererea = 0;
const spune = t => { $('#stare-comenzi').textContent = t; };
const simplu = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function rand({ nr, c }) {
  try {
    const cifre = String(c.telefon || '').replace(/[^\d+]/g, ''), wa = cifre.replace(/^\+|^00/, '').replace(/^0/, '40');
    const d = c.creat.toDate();
    return `<li><details data-nr="${esc(nr)}"><summary><span><b>${esc(c.nume || 'Fără nume')}</b><small>${ziua(d)}, ${d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })} · Nr. ${esc(nr)}</small></span><i class="s-${esc(c.stare)}">${esc(STARI[c.stare] || c.stare)}</i><b>${lei(c.total)}</b><span class="vezi-c">Vezi</span></summary>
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
    const r = await getDocs(query(collection(bd, 'comenzi'), where('creat', '>=', de), where('creat', '<', pana), orderBy('creat', 'desc')));
    if (a !== cererea) return;
    comenzi = r.docs.map(x => ({ nr: x.id, c: x.data() }));
    deseneaza();
  } catch (er) { console.warn(er.code || er); if (a === cererea) spune('Nu am putut încărca comenzile. Încearcă din nou.'); }
}
$('#comenzi').onclick = async e => {
  const b = e.target.closest('[data-pune]'); if (!b) return;
  const nr = b.closest('details').dataset.nr, x = comenzi.find(x => x.nr === nr), noua = b.dataset.pune;
  b.closest('.butoane').querySelectorAll('button').forEach(x => { x.disabled = true; });
  try { await updateDoc(doc(bd, 'comenzi', nr), { stare: noua }); x.c.stare = noua; deseneaza(); spune(`Comanda ${nr}: ${STARI[noua].toLowerCase()}.`); }
  catch (er) { console.warn(er.code || er); deseneaza(); spune('Nu s-a salvat. Încearcă din nou.'); }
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
