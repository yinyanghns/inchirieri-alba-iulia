// Pagina „Contul meu”: cont nou, intrare cu e-mail sau cu Google, parolă uitată.
// Din acest fișier se face js/cont.js (vezi sursa/README.md). Parolele ajung numai la Firebase.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, sendEmailVerification, sendPasswordResetEmail, signOut, updateProfile,
} from 'firebase/auth';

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
  'auth/popup-blocked': 'Browserul a blocat fereastra Google. Permite ferestrele pop-up și încearcă din nou.',
};
const spune = (text, bine) => { const m = $('#mesaj'); m.textContent = text; m.className = text ? bine ? 'bine' : 'rau' : ''; if (text) m.scrollIntoView({ block: 'center' }); };
const tine = nume => { try { if (nume) localStorage.setItem('cont', nume); else localStorage.removeItem('cont'); } catch (e) {} window.arataContul?.(); };

let utilizator = null;
function arata() {
  const h = location.hash.slice(1), vedere = utilizator ? 'contul' : ['intra', 'parola'].includes(h) ? h : 'creeaza';
  $$('[data-vedere]').forEach(v => { v.hidden = !v.dataset.vedere.split(' ').includes(vedere); });
  $$('.file a').forEach(a => { if (a.hash === '#' + vedere) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = $(`[data-titlu=${vedere}]`).textContent + ' | Închirieri scule și utilaje';
  spune('');
  if (!utilizator) return;
  $('#cine').textContent = utilizator.displayName || utilizator.email;
  $('#adresa').textContent = utilizator.email;
  $('#neconfirmat').hidden = utilizator.emailVerified;
}
addEventListener('hashchange', arata);

const auth = window.FIREBASE && initializeAuth(initializeApp(window.FIREBASE), { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
// Cât timp se lucrează, butoanele nu se pot apăsa de două ori
const cu = f => async e => {
  e.preventDefault();
  const camp = $('#campuri'), d = e.target.tagName === 'FORM' ? Object.fromEntries(new FormData(e.target)) : {};
  spune(''); camp.disabled = true;
  try { await f(d, e.target); }
  catch (er) { if (!/popup-closed|cancelled-popup/.test(er.code)) { spune(ERORI[er.code] || 'Ceva nu a mers. Încearcă din nou sau sună-ne.'); console.warn(er.code || er); } }
  camp.disabled = false;
};

arata();
if (auth) {
  if (window.FIREBASE.proba) connectAuthEmulator(auth, window.FIREBASE.proba, { disableWarnings: true });
  auth.languageCode = 'ro';
  let seFace = false;
  const pune = u => { utilizator = u; tine(u && (u.displayName || u.email)); arata(); };
  onAuthStateChanged(auth, u => { $('#campuri').disabled = false; if (!seFace) pune(u); });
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
  $('#google').onclick = cu(() => signInWithPopup(auth, new GoogleAuthProvider()));
  $('#retrimite').onclick = cu(async () => { await sendEmailVerification(auth.currentUser); spune('Ți-am trimis din nou e-mailul.', true); });
  $('#iesi').onclick = cu(async () => { await signOut(auth); location.hash = 'intra'; });
} else {
  $('#in-curand').hidden = false;
}
$$('[data-ochi]').forEach(b => { b.onclick = () => { const i = b.previousElementSibling, da = i.type === 'password'; i.type = da ? 'text' : 'password'; b.textContent = da ? 'Ascunde' : 'Arată'; }; });
