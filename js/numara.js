// Numără ce se vede și pe ce se apasă, ca firma să știe ce caută lumea. Nu știe cine este vizitatorul:
// nu pune nimic în browser, nu trimite adresa, contul sau vreun număr al lui. Se trimite o dată, când pagina se închide.
(() => {
const $ = s => document.querySelector(s), corp = document.body;
if (navigator.globalPrivacyControl || (navigator.webdriver || /bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(navigator.userAgent)) && !window.NUMARA_PROBA) return;
const curat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9. -]+/g, ' ').replace(/\s+/g, ' ').trim();
const acasa = !!$('#date-consumabile'), fel = performance.getEntriesByType('navigation')[0]?.type || 'navigate';
const telefon = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600;
let ce = [], trimise = 0, cautat = '', ceas = 0;
const noteaza = x => { ce.push(x.slice(0, 60)); if (ce.length >= 40) trimite(); };

// De unde vine. Vizită nouă = a intrat din afara site-ului
let gazda = ''; try { gazda = document.referrer && new URL(document.referrer).host; } catch (e) {}
let noua = fel === 'navigate' && gazda !== location.host;
const din = !gazda || gazda === location.host ? 'direct' : (gazda.match(/google|facebook|instagram|whatsapp|tiktok|youtube|bing|olx/) || ['altul'])[0];

function pagina() {
  const u = $('.fisa[data-id]'), c = $('.consumabila');
  if (u) return 'u.' + u.dataset.id;
  if (c) return 'c.' + c.dataset.cons;
  if (!acasa) return location.pathname.split('/').pop().replace('.html', '') || 'alta';
  if (corp.classList.contains('acasa')) return 'acasa';
  const h = location.hash.slice(1);
  return h === 'lista' ? 'lista' : h && h !== 'utilaje' ? 'g.' + h : 'utilaje';
}
let vazuta = '';
const vede = () => { const p = pagina(); if (p !== vazuta) noteaza('v:' + curat(vazuta = p)); };

// Ce se caută, și dacă s-a găsit ceva. Numerele lungi (un telefon scris din greșeală) nu se trimit
function cauta() {
  clearTimeout(ceas); ceas = 0;
  if (!acasa || !$('#grila') || corp.classList.contains('acasa')) return;
  const t = curat($('#q').value).slice(0, 40), i = ce.length - 1;
  if (t.length < 3 || t === cautat || t.replace(/\D/g, '').length > 5) return;
  // „Negăsit” se spune numai despre tot catalogul, nu despre o categorie sau o marcă aleasă
  const filtrat = [...document.querySelectorAll('.filtre select:not(#f-sort)')].some(s => s.value), x = (!filtrat && $('#gol')?.hidden === false && !$('#si-cons')?.textContent ? 'n:' : 'q:') + t;
  // Cine scrie cu pauze („bet”, apoi „betoniera”) a căutat un singur lucru
  if (cautat && t.startsWith(cautat) && /^[qn]:/.test(ce[i] || '')) ce[i] = x; else noteaza(x);
  cautat = t;
}
$('#q')?.addEventListener('input', () => { clearTimeout(ceas); ceas = setTimeout(cauta, 1500); });
addEventListener('submit', () => setTimeout(cauta, 50));

const BUTOANE = [['#trimite', 'comanda'], ['a[href^="tel:"]', 'suna'], ['a[href*="wa.me"]', 'whatsapp'], ['#inchiriaza', 'inchiriaza'], ['.anunturi a', 'anunt'], ['.vedeta a', 'vedeta'], ['.pe-prima a', 'consumabile'],
  ['.meniu a', 'meniu'], ['.lista-btn', 'lista'], ['.cont-btn', 'cont'], ['#detaliata', 'descriere'], ['.mini a', 'poze'], ['.potrivite a', 'potrivite'], ['#recenzii a', 'recenzii'], ['.toate a[href="#utilaje"]', 'toate']];
// Pe „window”, după ce pagina și-a făcut treaba: o comandă oprită (fără dată, ocupat) nu ajunge aici
addEventListener('click', e => {
  const la = s => e.target.closest?.(s), plus = la('[data-comuta]'), c = la('.consumabil .btn');
  if (plus) { if (plus.getAttribute('aria-pressed') === 'true') noteaza('l:u.' + plus.dataset.comuta); return; }
  if (c) { noteaza('l:c.' + c.closest('.consumabil').dataset.cons); return; }
  if (la('#adauga, #inchiriaza')) noteaza('l:' + pagina());
  const b = BUTOANE.find(([s]) => la(s)); if (b) noteaza('b:' + b[1]);
});
addEventListener('change', e => { if (e.target.dataset?.f) noteaza('b:filtre'); });
addEventListener('hashchange', () => setTimeout(() => { vede(); cauta(); }));

function trimite() {
  const b = window.FIREBASE; if (!ce.length || !b || trimise > 9) return;
  const text = v => ({ stringValue: v }), cod = [...crypto.getRandomValues(new Uint8Array(20))].map(x => 'abcdefghijklmnopqrstuvwxyz012345'[x % 32]).join('');
  const baza = `projects/${b.projectId}/databases/(default)/documents`;
  const scriere = { update: { name: `${baza}/vizite/${cod}`, fields: { nou: { booleanValue: noua }, tel: { booleanValue: telefon }, din: text(din), ce: { arrayValue: { values: ce.map(text) } } } },
    updateTransforms: [{ fieldPath: 'creat', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } };
  if (navigator.sendBeacon?.(`${b.proba ? 'http://127.0.0.1:8180' : 'https://firestore.googleapis.com'}/v1/${baza}:commit?key=${b.apiKey}`, JSON.stringify({ writes: [scriere] }))) { ce = []; noua = false; trimise++; cautat = ''; }
}
const pleaca = () => { if (ceas) cauta(); trimite(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pleaca(); });
addEventListener('pagehide', pleaca);
addEventListener('pageshow', e => { if (e.persisted) { vazuta = ''; vede(); } });
vede();
if (new URLSearchParams(location.search).get('q')) cauta();
})();
