// Pagina „Contul meu”: cont nou, intrare cu e-mail sau cu Google, parolă uitată.
// Din acest fișier se face js/cont.js (vezi sursa/README.md). Parolele ajung numai la Firebase.
import {
  onAuthStateChanged, OAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithCredential, sendEmailVerification, sendPasswordResetEmail, signOut, updateProfile,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, setDoc, query, where, serverTimestamp, Timestamp } from 'firebase/firestore/lite';
import { auth, bd, $, $$, esc, lei, ziua, STARI, perioade, interval, detalii } from './comun.js';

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
  try { if (u) { localStorage.setItem('cont', u.displayName || u.email); localStorage.setItem('cont-id', u.uid); } else ['cont', 'cont-id', 'ultima-comanda', 'inscris'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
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
  document.title = $(`[data-titlu=${vedere}]`).textContent + ' | Alba Utilaje';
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

// Comenzile făcute din „Lista mea” (js/site.js le lasă în localStorage) ajung în contul clientului
let duce = null;
const duComenzile = () => duce ||= (async () => {
  await null; // altfel „finally” s-ar termina înainte ca „duce” să primească valoarea
  try {
    const citeste = () => JSON.parse(localStorage.getItem('comenzi-noi') || '[]');
    // O comandă care nu se poate salva nu le oprește pe celelalte
    const incercate = new Set();
    for (let x; x = citeste().find(x => x.client === auth.currentUser?.uid && !incercate.has(x.nr));) {
      const { client, nr, ...c } = x, u = auth.currentUser, loc = doc(bd, 'comenzi', nr);
      incercate.add(nr);
      try {
        await setDoc(loc, { telefon: '', ...c, client, nume: u.displayName || u.email, email: u.email, stare: 'trimisa', creat: serverTimestamp() }).catch(async er => { if (!(await getDoc(loc)).exists()) throw er; });
        localStorage.setItem('comenzi-noi', JSON.stringify(citeste().filter(x => x.nr !== nr)));
      } catch (er) { console.warn(er.code || er); }
    }
  } finally { duce = null; dispatchEvent(new Event('comenzi-duse')); }
})();
window.duComenzile = () => duComenzile().catch(er => console.warn(er.code || er));

// Contul apare în lista de clienți a firmei: numele, e-mailul și ziua în care a fost făcut. Se scrie o singură dată
async function inscrie(u) {
  const semn = u.uid + ' ' + u.email; try { if (localStorage.getItem('inscris') === semn) return; } catch (e) {}
  const loc = doc(bd, 'clienti', u.uid), d = (await getDoc(loc)).data();
  if (d?.email !== u.email) await setDoc(loc, { nume: (d?.nume || u.displayName || u.email).slice(0, 100), telefon: d?.telefon || '', email: u.email, creat: Timestamp.fromMillis(Date.parse(u.metadata.creationTime) || Date.now() - 60000) });
  try { localStorage.setItem('inscris', semn); } catch (e) {}
}
const inLista = u => inscrie(u).catch(er => console.warn(er.code || er));

let cererea = 0;
async function comenzi() {
  const a = ++cererea, [de, pana] = interval($('#perioada').value), text = $('#stare-comenzi'), l = $('#comenzi');
  text.textContent = 'Se încarcă…'; l.innerHTML = '';
  try {
    await window.duComenzile();
    const r = await getDocs(query(collection(bd, 'comenzi'), where('client', '==', utilizator.uid)));
    if (a !== cererea) return;
    const ale = r.docs.map(x => ({ nr: x.id, c: x.data() })).filter(x => x.c.creat >= de && x.c.creat < pana).sort((x, y) => y.c.creat.toMillis() - x.c.creat.toMillis());
    text.textContent = ale.length ? '' : 'Nu ai nicio comandă în această perioadă.';
    l.innerHTML = ale.map(({ nr, c }) => `<li><details><summary><span><b>${ziua(c.creat.toDate())}</b><small>Nr. ${esc(nr)}</small></span><i class="s-${esc(c.stare)}">${esc(STARI[c.stare] || c.stare)}</i><b>${lei(c.total)}</b><span class="vezi-c">Vezi</span></summary>${detalii(c)}</details></li>`).join('');
  } catch (er) {
    console.warn(er.code || er);
    if (a === cererea) text.textContent = 'Nu am putut încărca comenzile. Încearcă din nou mai târziu.';
  }
}
// Telefonul din „Datele mele” apare singur în „Lista mea”
const telefonulMeu = async uid => { const r = await getDoc(doc(bd, 'clienti', uid)); return r.exists() ? r.data().telefon || '' : ''; };
async function date() {
  const f = $('#f-date'); f.nume.value = utilizator.displayName || '';
  try { const t = await telefonulMeu(utilizator.uid); f.telefon.value ||= t; } catch (er) { console.warn(er.code || er); }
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
const raspuns = new URLSearchParams(location.hash.slice(1));
const deLaGoogle = raspuns.has('state');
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
  auth.languageCode = 'ro';
  let seFace = false;
  const pune = u => { utilizator = u; tine(u); if (u) perioade($('#perioada'), new Date(u.metadata.creationTime).getFullYear() || 2027); arata(); if (u) { window.duComenzile(); inLista(u); } };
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
    await setDoc(doc(bd, 'clienti', auth.currentUser.uid), { nume, telefon: d.telefon.trim() }, { merge: true });
    tine(auth.currentUser); $('#cine').textContent = nume;
    spune('Datele au fost salvate.', true);
  });
  $('#schimba').onclick = cu(async () => { await sendPasswordResetEmail(auth, auth.currentUser.email); spune('Ți-am trimis un e-mail ca să alegi o parolă nouă.', true); });
} else if (auth) {
  // Pe celelalte pagini: doar duce comenzile noi în cont
  onAuthStateChanged(auth, async u => {
    tine(u); if (!u) return;
    window.duComenzile(); inLista(u);
    const camp = $('#telefon'); if (camp) try { const t = await telefonulMeu(u.uid); camp.value ||= t; } catch (er) { console.warn(er.code || er); }
  });
} else if (PAGINA) {
  $('#in-curand').hidden = false;
}
$$('[data-ochi]').forEach(b => { b.onclick = () => { const i = b.previousElementSibling, da = i.type === 'password'; i.type = da ? 'text' : 'password'; b.textContent = da ? 'Ascunde' : 'Arată'; }; });
