// Pagina „Contul meu”: cont nou, intrare cu e-mail sau cu Google, parolă uitată.
// Din acest fișier se face js/cont.js (vezi sursa/README.md). Parolele ajung numai la Firebase.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, browserLocalPersistence, connectAuthEmulator, onAuthStateChanged, OAuthProvider,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithCredential, sendEmailVerification, sendPasswordResetEmail, signOut, updateProfile,
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, query, where, orderBy, limit, serverTimestamp, Timestamp } from 'firebase/firestore/lite';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ERORI = {
  'auth/email-already-in-use': 'Există deja un cont cu acest e-mail. Intră în cont.',
  'auth/invalid-email': 'Adresa de e-mail nu este corectă.',
  'auth/weak-password': 'Parola trebuie să aibă cel puțin 8 caractere.',
  'auth/password-does-not-meet-requirements': 'Parola este prea simplă. Alege una mai lungă, cu litere și cifre.',
  'auth/invalid-credential': 'E-mailul sau parola nu sunt corecte.',
  'auth/wrong-password': 'E-mailul sau parola nu sunt corecte.',
  'auth/user-not-found': 'E-mailul sau parola nu sunt corecte.',
  'auth/user-disabled': 'Acest cont este oprit. Sună-ne.',
  'auth/too-many-requests': 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.',
  'auth/network-request-failed': 'Nu există conexiune la internet. Încearcă din nou.',
};
const spune = (text, bine) => { const m = $('#mesaj'); m.textContent = text; m.className = text ? bine ? 'bine' : 'rau' : ''; if (text) m.scrollIntoView({ block: 'center' }); };
const tine = u => {
  try { if (u) { localStorage.setItem('cont', u.displayName || u.email); localStorage.setItem('cont-id', u.uid); } else ['cont', 'cont-id', 'ultima-comanda'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
  window.arataContul?.();
};
const PAGINA = !!$('.cont'), IN_CONT = ['contul', 'comenzi', 'facturi', 'date', 'acces'];

let utilizator = null;
function arata() {
  if (!PAGINA) return;
  const h = location.hash.slice(1), vedere = utilizator ? IN_CONT.includes(h) ? h : 'contul' : IN_CONT.includes(h) ? 'intra' : ['intra', 'parola'].includes(h) ? h : 'creeaza';
  document.body.classList.toggle('in-cont', !!utilizator);
  $$('[data-vedere]').forEach(v => { v.hidden = !v.dataset.vedere.split(' ').includes(vedere); });
  $$('.file a, .cont-meniu a').forEach(a => { if (a.hash === '#' + vedere) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  // Pe telefon meniul contului se derulează lateral: cel ales rămâne la vedere
  const ales = $('.cont-meniu [aria-current]'); if (ales) ales.parentElement.scrollLeft = ales.offsetLeft - 16;
  document.title = $(`[data-titlu=${vedere}]`).textContent + ' | Închirieri scule și utilaje';
  spune('');
  if (!utilizator) return;
  $('#cine').textContent = utilizator.displayName || utilizator.email;
  $('#adresa').textContent = utilizator.email;
  $('#neconfirmat').hidden = utilizator.emailVerified;
  const cuParola = utilizator.providerData.some(p => p.providerId === 'password');
  $('#schimba').hidden = !cuParola; $('#cu-google').hidden = cuParola;
  if (vedere === 'comenzi') comenzi();
  if (vedere === 'date') date();
}
addEventListener('hashchange', arata);

const auth = window.FIREBASE && initializeAuth(initializeApp(window.FIREBASE), { persistence: browserLocalPersistence });
const bd = auth && getFirestore(auth.app);
const esc = s => String(s).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`), lei = n => Number(n).toLocaleString('ro-RO') + ' RON';
const ziua = d => d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' });
const STARI = { trimisa: 'Trimisă', confirmata: 'Confirmată', finalizata: 'Finalizată', anulata: 'Anulată' };

// Comenzile făcute din „Lista mea” (js/site.js le lasă în localStorage) ajung în contul clientului
let duce = null;
const duComenzile = () => duce ||= (async () => {
  await null; // altfel „finally” s-ar termina înainte ca „duce” să primească valoarea
  try {
    const citeste = () => JSON.parse(localStorage.getItem('comenzi-noi') || '[]');
    for (const { client, nr, ...c } of citeste()) {
      if (client !== auth.currentUser?.uid) continue;
      const loc = doc(bd, 'clienti', client, 'comenzi', nr);
      await setDoc(loc, { ...c, stare: 'trimisa', creat: serverTimestamp() }).catch(async er => { if (!(await getDoc(loc)).exists()) throw er; });
      localStorage.setItem('comenzi-noi', JSON.stringify(citeste().filter(x => x.nr !== nr)));
    }
  } finally { duce = null; }
})();
window.duComenzile = () => duComenzile().catch(er => console.warn(er.code || er));

function perioade() {
  const s = $('#perioada'), acum = new Date().getFullYear(), primul = Math.min(acum, new Date(utilizator.metadata.creationTime).getFullYear() || acum);
  s.innerHTML = '<option value="3l">Ultimele 3 luni</option><option value="6l">Ultimele 6 luni</option><option value="12l">Ultimul an</option>'
    + Array.from({ length: acum - primul + 1 }, (_, i) => `<option>${acum - i}</option>`).join('');
}
let cererea = 0;
async function comenzi() {
  const a = ++cererea, v = $('#perioada').value, text = $('#stare-comenzi'), l = $('#comenzi');
  text.textContent = 'Se încarcă…'; l.innerHTML = '';
  let de = new Date(), pana = null;
  if (v.endsWith('l')) { const zi = de.getDate(); de.setDate(1); de.setMonth(de.getMonth() - parseInt(v)); de.setDate(Math.min(zi, new Date(de.getFullYear(), de.getMonth() + 1, 0).getDate())); de.setHours(0, 0, 0, 0); }
  else { de = new Date(+v, 0, 1); pana = new Date(+v + 1, 0, 1); }
  try {
    await duComenzile();
    const r = await getDocs(query(collection(bd, 'clienti', utilizator.uid, 'comenzi'), where('creat', '>=', Timestamp.fromDate(de)), ...(pana ? [where('creat', '<', Timestamp.fromDate(pana))] : []), orderBy('creat', 'desc'), limit(300)));
    if (a !== cererea) return;
    text.textContent = r.empty ? 'Nu ai nicio comandă în această perioadă.' : '';
    l.innerHTML = r.docs.map(x => {
      const c = x.data(), n = c.zile === 1 ? 'o zi' : c.zile + (c.zile % 100 > 0 && c.zile % 100 < 20 ? ' zile' : ' de zile');
      return `<li><details><summary><span><b>${ziua(c.creat.toDate())}</b><small>Nr. ${esc(x.id)}</small></span><i>${esc(STARI[c.stare] || c.stare)}</i><b>${lei(c.total)}</b><span class="vezi-c">Vezi</span></summary>
<ul>${c.utilaje.map(u => `<li><img src="foto/${encodeURIComponent(u.id)}.jpg" alt="" width="56" height="56" loading="lazy"><a href="utilaje/${encodeURIComponent(u.id)}.html">${esc(u.titlu)}</a><span>${lei(u.cost)}</span></li>`).join('')}</ul><p>Perioada: ${n}${c.data ? ', din ' + esc(c.data.split('-').reverse().join('.')) : ''}. Preț estimat.</p></details></li>`;
    }).join('');
  } catch (er) {
    console.warn(er.code || er);
    if (a === cererea) text.textContent = 'Nu am putut încărca comenzile. Încearcă din nou mai târziu.';
  }
}
async function date() {
  const f = $('#f-date'); f.nume.value = utilizator.displayName || '';
  try { const r = await getDoc(doc(bd, 'clienti', utilizator.uid)); if (r.exists() && !f.telefon.value) f.telefon.value = r.data().telefon || ''; } catch (er) { console.warn(er.code || er); }
}

const eroare = er => { spune(ERORI[er.code] || 'Ceva nu a mers. Încearcă din nou sau sună-ne.'); console.warn(er.code || er); };
// Cât timp se lucrează, butoanele nu se pot apăsa de două ori
const cu = f => async e => {
  e.preventDefault();
  const camp = $('#campuri'), d = e.target.tagName === 'FORM' ? Object.fromEntries(new FormData(e.target)) : {};
  spune(''); camp.disabled = true;
  try { await f(d, e.target); }
  catch (er) { eroare(er); }
  camp.disabled = false;
};

// Google: clientul pleacă la Google în aceeași filă și se întoarce aici cu răspunsul în adresă.
// Fereastra pop-up a Firebase nu merge în Safari pe iPhone.
const aleator = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
async function laGoogle() {
  const stare = aleator(), cod = aleator();
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cod));
  localStorage.setItem('google', JSON.stringify({ stare, cod }));
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: window.FIREBASE.clientGoogle, redirect_uri: location.origin + location.pathname, response_type: 'id_token', scope: 'openid email profile',
    state: stare, nonce: [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''), prompt: 'select_account', hl: 'ro',
  });
}
const raspuns = new URLSearchParams(location.hash.slice(1)), deLaGoogle = raspuns.has('state');
if (deLaGoogle) history.replaceState(null, '', location.pathname);
async function dinGoogle() {
  let plecare = {};
  try { plecare = JSON.parse(localStorage.getItem('google')) || {}; localStorage.removeItem('google'); } catch (e) {}
  if (raspuns.get('error') === 'access_denied') return;
  if (!raspuns.get('id_token') || raspuns.get('state') !== plecare.stare) throw new Error('google: ' + (raspuns.get('error') || 'stare'));
  await signInWithCredential(auth, new OAuthProvider('google.com').credential({ idToken: raspuns.get('id_token'), rawNonce: plecare.cod }));
}

arata();
if (auth && PAGINA) {
  if (window.FIREBASE.proba) { connectAuthEmulator(auth, window.FIREBASE.proba, { disableWarnings: true }); connectFirestoreEmulator(bd, '127.0.0.1', 8180); }
  auth.languageCode = 'ro';
  let seFace = false;
  const pune = u => { utilizator = u; tine(u); if (u && PAGINA) perioade(); arata(); if (u) window.duComenzile(); };
  const gata = deLaGoogle ? dinGoogle().then(() => null, er => er) : Promise.resolve();
  gata.then(er => onAuthStateChanged(auth, u => { $('#campuri').disabled = false; if (!seFace) pune(u); if (er) { eroare(er); er = null; } }));
  $('#f-creeaza').onsubmit = cu(async (d, f) => {
    if (!d.nume.trim()) { spune('Scrie numele tău.'); return; }
    seFace = true;
    try {
      const { user } = await createUserWithEmailAndPassword(auth, d.email.trim(), d.parola);
      await updateProfile(user, { displayName: d.nume.trim() }).catch(() => {});
      const trimis = await sendEmailVerification(user).then(() => true, () => false);
      f.reset(); pune(user);
      spune(trimis ? 'Contul este gata. Ți-am trimis un e-mail ca să-l confirmi.' : 'Contul este gata.', true);
    } finally { seFace = false; }
  });
  $('#f-intra').onsubmit = cu(async (d, f) => { await signInWithEmailAndPassword(auth, d.email.trim(), d.parola); f.reset(); });
  $('#f-parola').onsubmit = cu(async d => {
    await sendPasswordResetEmail(auth, d.email.trim()).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
    spune('Dacă există un cont cu acest e-mail, vei primi un mesaj ca să alegi o parolă nouă.', true);
  });
  $('#google').onclick = cu(laGoogle);
  $('#retrimite').onclick = cu(async () => { await sendEmailVerification(auth.currentUser); spune('Ți-am trimis din nou e-mailul.', true); });
  $('#iesi').onclick = cu(async () => { await signOut(auth); $('#f-date').reset(); $('#comenzi').innerHTML = ''; location.hash = 'intra'; });
  $('#perioada').onchange = comenzi;
  $('#f-date').onsubmit = cu(async d => {
    const nume = d.nume.trim();
    if (!nume) { spune('Scrie numele tău.'); return; }
    await updateProfile(auth.currentUser, { displayName: nume });
    await setDoc(doc(bd, 'clienti', auth.currentUser.uid), { nume, telefon: d.telefon.trim() });
    tine(auth.currentUser); $('#cine').textContent = nume;
    spune('Datele au fost salvate.', true);
  });
  $('#schimba').onclick = cu(async () => { await sendPasswordResetEmail(auth, auth.currentUser.email); spune('Ți-am trimis un e-mail ca să alegi o parolă nouă.', true); });
} else if (auth) {
  // Pe celelalte pagini: doar duce comenzile noi în cont
  if (window.FIREBASE.proba) { connectAuthEmulator(auth, window.FIREBASE.proba, { disableWarnings: true }); connectFirestoreEmulator(bd, '127.0.0.1', 8180); }
  onAuthStateChanged(auth, u => { tine(u); if (u) window.duComenzile(); });
} else if (PAGINA) {
  $('#in-curand').hidden = false;
}
$$('[data-ochi]').forEach(b => { b.onclick = () => { const i = b.previousElementSibling, da = i.type === 'password'; i.type = da ? 'text' : 'password'; b.textContent = da ? 'Ascunde' : 'Arată'; }; });
