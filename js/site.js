(() => {
// Versiunea pusă de genereaza.py după „?”: la o schimbare, browserul ia fișierele noi, nu pe cele ținute minte
const VERSIUNE = ((document.currentScript?.src || '').match(/\?.*/) || [''])[0];
const TEL = '40765860296', RAD = document.body.dataset.rad || '';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], main = $('main');
const FARA_CONS = document.body.hasAttribute('data-fara-consumabile'); // „consumabile_pornite” din acasa.json
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const lei = n => n.toLocaleString('ro-RO', n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) + ' RON';
const cuDe = n => n % 100 === 0 || n % 100 > 19 ? ' de' : '';
const zile = n => n === 1 ? '1 zi' : n + cuDe(n) + ' zile';
const nrZile = v => Math.min(365, Math.max(1, Math.floor(+v) || 1));
const LIN = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const azi = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const tarife = el => { const [zi, sapt, luna] = el.dataset.tarife.split(' ').map(Number); return { zi, sapt, luna, bucati: +el.dataset.bucati || 1 }; };

// Cel mai mic preț care acoperă n zile (lună = 30 de zile, săptămână = 7)
function cost(u, n) {
  let min = n * u.zi;
  for (let l = 0; l <= (u.luna ? Math.ceil(n / 30) : 0); l++) for (let s = 0; s <= (u.sapt ? 5 : 0); s++) {
    const rest = Math.max(0, n - l * 30 - s * 7);
    min = Math.min(min, l * u.luna + s * u.sapt + rest * u.zi);
  }
  return min;
}

// ——— Disponibilitate: documentul public ocupat/toate spune numai ce utilaje sunt date și între ce zile, nu cui ———
// p = { numărul comenzii: { u: [id-urile utilajelor], de: 'AAAA-LL-ZZ', pana: 'AAAA-LL-ZZ' } }, cu ambele zile cuprinse
const plusZile = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ziuaRo = d => d.split('-').reverse().join('.');
// Comenzile care se suprapun cu perioada, dacă într-una din zile nu mai rămâne nicio bucată liberă
function ocupatDe(p, u, de, n) {
  const pana = plusZile(de, n - 1), l = Object.entries(p).map(([nr, x]) => ({ nr, ...x })).filter(x => x.u.includes(u.id) && x.de <= pana && x.pana >= de);
  return [de, ...l.map(x => x.de).filter(z => z > de)].some(z => l.filter(x => x.de <= z && x.pana >= z).length >= u.bucati) ? l : [];
}
// Prima zi de lucru de la care toate utilajele sunt libere n zile la rând
function primaLibera(p, utilaje, de, n) {
  for (let i = 0; i < 2000; i++) {
    const zi = new Date(de + 'T12:00:00Z').getUTCDay(), l = utilaje.flatMap(u => ocupatDe(p, u, de, n));
    if (l.length) de = plusZile(l.map(x => x.pana).sort()[0], 1);
    else if (zi % 6 === 0) de = plusZile(de, 1);
    else return de;
  }
  return '';
}
let ocupari = null, aduse = 0;
async function aduOcuparile() {
  if (Date.now() - aduse < 2e4) return;
  aduse = Date.now();
  try {
    if (window.FIREBASE === undefined) await new Promise((gata, nu) => {
      const s = $('#js-firebase') || scriptNou('firebase');
      s.addEventListener('load', gata); s.addEventListener('error', nu);
    });
    const f = window.FIREBASE; if (!f) return;
    const r = await fetch(`${f.proba ? 'http://127.0.0.1:8180' : 'https://firestore.googleapis.com'}/v1/projects/${f.projectId}/databases/(default)/documents/ocupat/toate?key=${f.apiKey}`, { cache: 'no-store' });
    if (r.status === 404) ocupari = {}; // încă nu este nimic închiriat
    if (!r.ok) return;
    const p = {};
    for (const [nr, x] of Object.entries((await r.json()).fields?.p?.mapValue.fields || {})) {
      const c = x.mapValue.fields;
      p[nr] = { u: (c.u.arrayValue.values || []).map(v => v.stringValue), de: c.de.stringValue, pana: c.pana.stringValue };
    }
    ocupari = p;
  } catch (e) {} // fără internet sau fără date: comanda merge mai departe, iar firma o verifică la confirmare
}
function scriptNou(n) {
  const s = document.createElement('script');
  s.src = RAD + 'js/' + n + '.js' + VERSIUNE; s.async = false; s.id = 'js-' + n; document.body.append(s);
  return s;
}
// Scrie sub perioadă dacă utilajele sunt libere. Întoarce true dacă nu se pot cere în zilele alese.
function arataLiber(utilaje, re) {
  const a = $('#liber'), de = dataBuna(), n = lista.zile;
  const pune = (html, fel = '') => { if (a.innerHTML !== html) a.innerHTML = html; a.className = fel; };
  if (!de) { pune('Alege data de început.'); return false; }
  if (!ocupari) { pune(''); return false; }
  const luate = utilaje.filter(u => ocupatDe(ocupari, u, de, n).length);
  if (!luate.length) { pune(utilaje.length > 1 ? 'Toate sunt disponibile în această perioadă.' : 'Disponibil în această perioadă.', 'da'); return false; }
  const libera = primaLibera(ocupari, utilaje, de, n);
  pune(`<strong>${utilaje.length > 1 ? luate.map(u => esc(u.titlu)).join(', ') + ': i' : 'I'}ndisponibil în această perioadă.</strong> ${libera ? `Prima dată liberă pentru ${zile(n)}: <button type="button" class="link" data-libera="${libera}">${ziuaRo(libera)}</button>` : 'Sună-ne și găsim o soluție.'}`, 'nu');
  const b = a.querySelector('button');
  if (b) b.onclick = () => { lista.data = libera; $('#data').value = libera; salveaza(); re(); $('#data').focus(); };
  return true;
}

// ——— Lista clientului: aceeași pe toate paginile ———
let memorie = false, lista, reia = () => {};
try { localStorage.setItem('proba', '1'); localStorage.removeItem('proba'); memorie = true; } catch (e) {}
function citeste() {
  let l = null;
  try { l = JSON.parse(memorie ? localStorage.getItem('lista') : new URLSearchParams(location.search).get('lista')); } catch (e) {}
  l = l || {};
  lista = { iduri: Array.isArray(l.iduri) ? l.iduri : [], zile: nrZile(l.zile), data: typeof l.data === 'string' ? l.data : '',
    cons: (Array.isArray(l.cons) && !FARA_CONS ? l.cons : []).filter(c => c && typeof c.id === 'string' && typeof c.v === 'string').map(c => ({ id: c.id, v: c.v, n: bucati(c.n) })) };
}
const bucati = n => Math.min(99, Math.max(1, Math.floor(+n) || 1));
function salveaza() { try { localStorage.setItem('lista', JSON.stringify(lista)); } catch (e) {} $('#nr').textContent = lista.iduri.length + lista.cons.length; }
// Pe ecrane mici, meniul se derulează singur până la categoria deschisă, dacă nu se vede toată
function arataCategoria() {
  const a = $('.cat > [aria-current]'), m = $('.meniu > .lat');
  if (!a) return;
  const r = a.getBoundingClientRect(), z = m.getBoundingClientRect();
  if (r.left < z.left || r.right > z.right) m.scrollLeft += r.left - z.left - (z.width - r.width) / 2;
}
const dinCont = cheie => { try { return localStorage.getItem(cheie) || ''; } catch (e) { return ''; } };
// Comanda așteaptă în telefon până o duce sursa/cont.js în cont, chiar dacă WhatsApp se deschide peste pagină
function noteazaComanda(client, utilaje, cons) {
  const c = { client, utilaje: utilaje.map(u => ({ id: u.id, titlu: u.titlu, cost: cost(u, lista.zile) })), zile: utilaje.length ? lista.zile : 1, data: utilaje.length ? dataBuna() : '' };
  // Consumabilele stau în aceeași listă, cu semnul „consumabil”; fără preț, costul este 0
  c.utilaje.push(...cons.map(x => ({ id: x.id, titlu: `${x.n} × ${x.nume}, ${x.v}`, cost: bani(x.n * x.pret), consumabil: true })));
  c.total = bani(c.utilaje.reduce((s, u) => s + u.cost, 0));
  c.telefon = $('#telefon').value.trim();
  // Două apăsări la rând înseamnă aceeași comandă; mai târziu, aceeași listă este o comandă nouă
  const semnatura = JSON.stringify(c), ultima = JSON.parse(dinCont('ultima-comanda') || '{}');
  if (ultima.semnatura === semnatura && Date.now() - ultima.cand < 6e4) return ultima.nr;
  const acum = new Date(), litere = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const nr = azi().slice(2).replaceAll('-', '') + '-' + [...crypto.getRandomValues(new Uint8Array(5))].map(x => litere[x % 32]).join('');
  try {
    localStorage.setItem('comenzi-noi', JSON.stringify([...JSON.parse(dinCont('comenzi-noi') || '[]'), { ...c, nr }]));
    localStorage.setItem('ultima-comanda', JSON.stringify({ semnatura, nr, cand: +acum }));
  } catch (e) { return ''; }
  arataSalvarea(nr);
  window.duComenzile?.();
  return nr;
}
let nrAratat = '';
function arataSalvarea(nr, gata) {
  nrAratat = nr;
  const a = $('#salvarea'); if (!a || !nr) return;
  const asteapta = JSON.parse(dinCont('comenzi-noi') || '[]').some(x => x.nr === nr);
  a.textContent = !asteapta ? `Comanda ${nr} este salvată în contul tău.` : gata ? `Comanda ${nr} nu s-a salvat încă în cont. Încercăm din nou când revii pe site. Trimite-o pe WhatsApp, ca să o primim sigur.` : `Se salvează comanda ${nr}…`;
}
addEventListener('comenzi-duse', () => arataSalvarea(nrAratat, true));
function incarcaContul() {
  if ($('#js-cont')) return;
  ['firebase', 'cont'].forEach(n => { if (!$('#js-' + n)) scriptNou(n); });
}
const adresaListei = () => RAD + 'index.html' + (memorie ? '' : '?lista=' + encodeURIComponent(JSON.stringify(lista))) + '#lista';
let ceas;
function anunta(t) { const a = $('#anunt'); a.textContent = t; a.classList.add('da'); clearTimeout(ceas); ceas = setTimeout(() => a.classList.remove('da'), 2200); }
function comuta(id) {
  const are = lista.iduri.includes(id);
  lista.iduri = are ? lista.iduri.filter(x => x !== id) : [...lista.iduri, id];
  salveaza(); anunta(are ? 'Scos din listă' : 'Adăugat în listă');
}
const dataBuna = () => lista.data >= azi() ? lista.data : '';
const perioada = () => `<div class="campuri"><label>Data de început<input type="date" id="data" min="${azi()}" value="${dataBuna()}"></label>
<div><label for="zile">Număr de zile</label><div class="pas"><button type="button" data-pas="-1" aria-label="O zi mai puțin">−</button><input type="number" id="zile" min="1" max="365" inputmode="numeric" value="${lista.zile}"><button type="button" data-pas="1" aria-label="O zi în plus">+</button></div></div></div><p id="liber" role="status"></p>`;
function legaPerioada(re) {
  const z = $('#zile'), pune = v => { lista.zile = nrZile(v); salveaza(); re(); };
  z.oninput = () => pune(z.value);
  z.onblur = () => { z.value = lista.zile; };
  $$('[data-pas]').forEach(b => { b.onclick = () => { pune(lista.zile + +b.dataset.pas); z.value = lista.zile; }; });
  $('#data').onchange = e => { lista.data = e.target.value; salveaza(); re(); };
  aduOcuparile().then(() => { if (z.isConnected) re(); });
}

// ——— Meniul: la trecerea cu mouse-ul, fiecare categorie își arată utilajele ———
function meniu() {
  const nav = $('.meniu');
  let deschis = null, tinta = null, asteapta;
  function arata(cat) {
    clearTimeout(asteapta);
    asteapta = 0;
    if (cat === deschis) return;
    nav.classList.toggle('lin', !deschis);
    nav.classList.toggle('activ', !!cat);
    [deschis, cat].forEach(c => { if (c) { c.classList.toggle('deschis', c === cat); c.querySelector('.arata').setAttribute('aria-expanded', c === cat); } });
    deschis = cat;
    masoara();
  }
  // Se deschide când mouse-ul încetinește pe o categorie, nu când trece peste ea în drum spre utilaje,
  // și nu se închide când mouse-ul iese doar o clipă
  function vreau(cat, repede) {
    if (cat === tinta && !(repede && asteapta)) return;
    if (cat && cat !== tinta) cat.querySelectorAll('img').forEach(i => { i.loading = 'eager'; });
    tinta = cat;
    clearTimeout(asteapta);
    asteapta = setTimeout(() => arata(cat), cat ? 130 : 300);
  }
  // Săgețile apar numai când utilajele nu încap toate
  function masoara() {
    const sir = deschis && deschis.querySelector('.sir');
    if (!sir) return;
    deschis.classList.remove('multe');
    deschis.classList.toggle('multe', sir.scrollWidth > sir.clientWidth + 1);
    sir.onscroll();
  }
  const buton = (clasa, eticheta, laClic) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = clasa; b.setAttribute('aria-label', eticheta); b.onclick = laClic;
    return b;
  };
  $$('.cat').forEach(cat => {
    const a = cat.firstElementChild, sir = cat.querySelector('.sir');
    const b = buton('arata ascuns', 'Arată utilajele: ' + a.textContent, () => arata(cat === deschis ? null : cat));
    b.setAttribute('aria-expanded', false);
    a.after(b);
    if (!sir) return;
    const [inapoi, inainte] = [['sg', 'Înapoi', -1], ['sg dr', 'Înainte', 1]].map(([clasa, eticheta, sens]) =>
      buton(clasa, eticheta, () => sir.scrollBy({ left: sens * (sir.clientWidth - 100), behavior: LIN })));
    inapoi.tabIndex = inainte.tabIndex = -1;
    sir.after(inapoi, inainte);
    sir.onscroll = () => { inapoi.disabled = sir.scrollLeft < 2; inainte.disabled = sir.scrollLeft > sir.scrollWidth - sir.clientWidth - 2; };
  });
  let x = 0, y = 0, t = 0;
  nav.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const repede = Math.hypot(e.clientX - x, e.clientY - y) > (e.timeStamp - t) / 2; // peste 500 px pe secundă
    x = e.clientX; y = e.clientY; t = e.timeStamp;
    vreau(e.target.closest('.cat') || deschis, repede);
  });
  nav.addEventListener('pointerleave', () => vreau(null));
  // După un clic, meniul rămâne închis până când mouse-ul pleacă de pe categorie, chiar dacă s-a deschis altă pagină
  nav.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (a.getAttribute('href')[0] === '#') arata(null);
    else try { sessionStorage.setItem('meniu', a.textContent); } catch (e) {}
  });
  try {
    const clic = sessionStorage.getItem('meniu');
    sessionStorage.removeItem('meniu');
    addEventListener('pointermove', e => { const cat = e.target.closest('.cat'); if (cat && cat.firstElementChild.textContent === clic) tinta = cat; }, { once: true, capture: true });
  } catch (e) {}
  ['pointerdown', 'focusin'].forEach(t => document.addEventListener(t, e => { if (deschis && !deschis.contains(e.target)) arata(null); }));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !deschis) return;
    const b = deschis.contains(document.activeElement) && deschis.querySelector('.arata');
    arata(null);
    if (b) b.focus();
  });
  addEventListener('resize', masoara);
  addEventListener('pagehide', () => { arata(null); tinta = null; });
}

// Căutarea din celelalte pagini se face în catalog
const cautaInCatalog = e => { e.preventDefault(); location.href = RAD + 'index.html?q=' + encodeURIComponent($('#q').value.trim()); };

// ——— Consumabile: se aleg din consumabile.html sau din pagina utilajului ———
const bani = x => Math.round(x * 100) / 100;
function consumabile() {
  $$('.consumabil').forEach(li => {
    const s = li.querySelector('select'), b = li.querySelector('button'), p = li.querySelector('.pret-c');
    const re = () => { const x = s.selectedOptions[0].dataset.pret; p.textContent = x ? lei(+x) : 'Preț la cerere'; };
    s.onchange = re; re();
    b.onclick = () => {
      const n = puneInLista(li.dataset.cons, s.value, 1);
      anunta(n > 1 ? `În listă: ${n} bucăți` : 'Adăugat în listă');
    };
  });
}
// Aceeași variantă pusă din nou crește numărul de bucăți. Întoarce câte sunt acum în listă
function puneInLista(id, v, n) {
  let x = lista.cons.find(c => c.id === id && c.v === v);
  if (x) x.n = bucati(x.n + n); else lista.cons.push(x = { id, v, n });
  salveaza();
  return x.n;
}

// ——— Pagina unui consumabil ———
function paginaConsumabil(f) {
  const cate = $('#bucati'), ales = () => f.querySelector('[name=varianta]:checked');
  const re = () => {
    const n = bucati(cate.value), x = ales().dataset.pret;
    $('#pt').textContent = n === 1 ? 'Total pentru o bucată' : `Total pentru ${n}${n % 100 > 0 && n % 100 < 20 ? '' : ' de'} bucăți`;
    $('#suma').textContent = x ? lei(bani(n * x)) : 'Preț la cerere';
  };
  f.querySelector('.variante').onchange = re;
  cate.oninput = re;
  cate.onblur = () => { cate.value = bucati(cate.value); };
  $$('[data-pas]').forEach(b => { b.onclick = () => { cate.value = bucati(bucati(cate.value) + +b.dataset.pas); re(); }; });
  $('#adauga').onclick = () => {
    const n = puneInLista(f.dataset.cons, ales().value, bucati(cate.value));
    anunta('Adăugat în listă');
    $('#in-lista').hidden = false;
    $('#in-lista a').href = adresaListei();
    $('#in-lista span').textContent = `În listă: ${n} × ${ales().value}.`;
  };
  re(); arataCategoria(); fotografii();
  $('#cauta').onsubmit = cautaInCatalog;
}

// ——— Pagina unui utilaj ———
function paginaUtilaj(f) {
  const u = { id: f.dataset.id, ...tarife(f) };
  const randuri = $$('.optiuni li').map(li => ({ id: li.dataset.cons, v: li.dataset.v, pret: +li.dataset.pret || 0, n: 0, on: li.querySelector('.comutator'), cate: li.querySelector('.cate') }));
  const re = () => {
    const alese = randuri.filter(x => x.n), c = bani(alese.reduce((s, x) => s + x.n * x.pret, 0)), inchiriere = cost(u, lista.zile);
    $('#inchiriaza').disabled = arataLiber([u], re);
    $('#pt').textContent = 'Total pentru ' + zile(lista.zile);
    $('#suma').textContent = lei(bani(inchiriere + c));
    $('#din-ce').textContent = alese.length ? `Închiriere ${lei(inchiriere)}` + (c ? ` + consumabile ${lei(c)}` : '') + (alese.some(x => !x.pret) ? ' + produsele la cerere' : '') : '';
  };
  // Consumabilele: comutatorul pune o bucată, iar numărul se poate schimba. Intră în listă la „Închiriază”
  const pune = (x, n, scrie = true) => { x.n = n; x.on.checked = n > 0; if (scrie) x.cate.value = n; };
  randuri.forEach(x => {
    x.on.onchange = () => { pune(x, x.on.checked ? 1 : 0); re(); };
    x.cate.oninput = () => { pune(x, Math.min(99, Math.max(0, Math.floor(+x.cate.value) || 0)), false); re(); };
    x.cate.onblur = () => { x.cate.value = x.n; };
  });
  const dinLista = x => lista.cons.find(c => c.id === x.id && c.v === x.v);
  reia = () => { $('#perioada').innerHTML = perioada(); legaPerioada(re); randuri.forEach(x => pune(x, dinLista(x)?.n || 0)); re(); };
  reia(); arataCategoria();
  $('#inchiriaza').onclick = () => { 
    if (!lista.iduri.includes(u.id)) lista.iduri.push(u.id);
    randuri.forEach(x => {
      const c = dinLista(x);
      if (c && x.n) c.n = x.n;
      else if (c) lista.cons.splice(lista.cons.indexOf(c), 1);
      else if (x.n) lista.cons.push({ id: x.id, v: x.v, n: x.n });
    });
    salveaza(); location.href = adresaListei();
  };
  $('#detaliata').onclick = () => { $('#descriere').open = true; };
  $('#cauta').onsubmit = cautaInCatalog;
  fotografii();
}
function fotografii() {
  // Butonul WhatsApp se dă la o parte când ar acoperi butonul cel mare
  try { new IntersectionObserver(([e]) => $('.ajutor').classList.toggle('ascunde', e.isIntersecting), { root: document, rootMargin: '-88% 0px 0px 0px' }).observe($('.bara-total')); } catch (e) {}
  // Fotografiile: miniaturi, săgeți sau glisare cu degetul
  const mare = $('.mare'), mini = $$('.mini a'), acum = () => Math.round(mare.scrollLeft / mare.clientWidth);
  const arata = i => mare.scrollTo({ left: i * mare.clientWidth, behavior: LIN });
  mini.forEach((a, i) => { a.onclick = e => { e.preventDefault(); arata(i); }; });
  mare.onscroll = () => mini.forEach((a, i) => { if (i === acum()) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  mare.onkeydown = e => { const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p) { e.preventDefault(); arata(acum() + p); } };
}

// ——— Pagina principală: catalog și lista mea ———
function paginaPrincipala() {
  // Utilajele se citesc din index.html, care este făcut din utilaje.json
  const CAT = [], UTILAJE = [];
  $$('.categorie').forEach(s => {
    const cat = { id: s.id, nume: s.querySelector('h2').textContent.trim() };
    CAT.push(cat);
    s.querySelectorAll('.card').forEach(el => {
      const a = el.querySelector('h3 a'), titlu = a.innerHTML.replace('<br>', ' ').replace(/&amp;/g, '&');
      const plus = document.createElement('button');
      plus.className = 'plus'; plus.dataset.comuta = el.id; plus.setAttribute('aria-label', titlu + ': în lista mea');
      el.querySelector('.jos').append(plus);
      UTILAJE.push({ id: el.id, el, plus, titlu, url: a.getAttribute('href'), foto: el.querySelector('img').getAttribute('src'), marca: el.dataset.marca || '', cat, ...tarife(el) });
    });
  });
  const VEDETE = $$('.vedeta').map(el => {
    const copie = UTILAJE.find(u => u.id === el.dataset.id).plus.cloneNode(true);
    el.querySelector('.jos').append(copie);
    return { id: el.dataset.id, plus: copie };
  });
  const CONS = JSON.parse($('#date-consumabile').textContent);
  const adresaC = id => `consumabile/${CONS[id][3] ? 'nou.html?id=' + id : id + '.html'}`; // [nume, variante, fotografia din aplicație, adăugat din aplicație]
  const consLista = () => lista.cons.map(c => ({ ...c, nume: CONS[c.id][0], pret: CONS[c.id][1][c.v] || 0, foto: CONS[c.id][2] || `foto/consumabile/${c.id}.jpg` }));
  const gaseste = id => UTILAJE.find(u => u.id === id);
  const utilaje = n => n === 1 ? '1 utilaj' : n + cuDe(n) + ' utilaje';
  const curata = () => { lista.iduri = lista.iduri.filter(gaseste); lista.cons = lista.cons.filter(c => Object.hasOwn(CONS, c.id) && Object.hasOwn(CONS[c.id][1], c.v)); };
  curata();
  function butoane() {
    [...UTILAJE, ...VEDETE].forEach(({ id, plus }) => { const are = lista.iduri.includes(id); plus.classList.toggle('in', are); plus.textContent = are ? '✓' : '+'; plus.setAttribute('aria-pressed', are); });
  }

  // Cuvinte pe care clienții le folosesc pentru același utilaj
  const ALIAS = { fierastrau: 'drujba', motofierastrau: 'drujba', flex: 'polizor', burghiu: 'foreza', picamar: 'demolator', picamer: 'demolator', invertor: 'sudura', elicopter: 'slefuitor' };
  const filtru = { cat: '', marca: '', pret: '', sort: '', q: new URLSearchParams(location.search).get('q') || '' };
  const farafiltre = () => { filtru.marca = filtru.pret = filtru.q = ''; $('#q').value = ''; };

  function deseneazaGrila() {
    const radacina = c => c.length > 4 ? c.replace(/(oare|or|iu|ie|e|a|i)$/, '') : c, cuvinte = norm(filtru.q).split(/\s+/).filter(Boolean);
    const cuv = cuvinte.map(c => ALIAS[c] || c).map(radacina), cuvC = cuvinte.map(radacina);
    const are = (u, cuCat) => { const t = norm(u.titlu + (cuCat ? ' ' + u.cat.nume : '')); return cuv.every(c => t.includes(c)); };
    const dupaNume = UTILAJE.some(u => are(u, false));
    const [min, max] = filtru.pret ? filtru.pret.split('-').map(Number) : [0, Infinity];
    const r = UTILAJE.filter(u => (!filtru.cat || u.cat.id === filtru.cat) && (!filtru.marca || u.marca === filtru.marca) && u.zi >= min && u.zi <= max && are(u, !dupaNume));
    if (filtru.sort) r.sort((a, b) => filtru.sort === 'sus' ? a.zi - b.zi : b.zi - a.zi);
    $('#cate').innerHTML = `<span>${utilaje(r.length)}</span>` + (filtru.marca || filtru.pret || filtru.q ? '<button class="link" id="sterge">Șterge filtrele</button>' : '');
    $('#grila').replaceChildren(...r.map(u => u.el));
    $('#gol').hidden = r.length > 0;
    const gasite = filtru.q.trim() ? Object.entries(CONS).filter(([, [nume]]) => cuvC.every(c => norm(nume).includes(c))) : [];
    $('#si-cons').innerHTML = gasite.length ? 'Consumabile: ' + gasite.slice(0, 5).map(([id, [nume]]) => `<a href="${adresaC(id)}">${esc(nume)}</a>`).join(', ') : '';
    butoane();
  }
  function catalog() {
    const c = CAT.find(c => c.id === filtru.cat);
    const opt = (v, t, k) => `<option value="${esc(v)}"${filtru[k] === v ? ' selected' : ''}>${esc(t)}</option>`;
    main.innerHTML = `<div class="fir"><a href="#acasa">Acasă</a> / ${c ? esc(c.nume) : 'Toate utilajele'}</div>
<h1>${c ? 'Închirieri utilaje: ' + esc(c.nume.toLowerCase()) : 'Închirieri scule și utilaje în Alba Iulia'}</h1>
${c ? '' : '<p class="intro">Utilaje pentru construcții, renovări și grădină, cu tarif pe oră, zi, săptămână sau lună.</p>'}
<div class="filtre">
<label><span>Categorie</span><select id="f-cat" data-f="cat">${opt('', 'Toate', 'cat')}${CAT.map(x => opt(x.id, x.nume, 'cat')).join('')}</select></label>
<label><span>Marcă</span><select id="f-marca" data-f="marca">${opt('', 'Toate', 'marca')}${[...new Set(UTILAJE.map(u => u.marca).filter(Boolean))].sort().map(x => opt(x, x, 'marca')).join('')}</select></label>
<label><span>Preț pe zi</span><select id="f-pret" data-f="pret">${opt('', 'Oricare', 'pret')}${opt('0-50', 'Până la 50 RON', 'pret')}${opt('51-100', '51–100 RON', 'pret')}${opt('101-9999', 'Peste 100 RON', 'pret')}</select></label>
<label><span>Ordonează</span><select id="f-sort" data-f="sort">${opt('', 'Implicit', 'sort')}${opt('sus', 'Preț crescător', 'sort')}${opt('jos', 'Preț descrescător', 'sort')}</select></label></div>
<div class="cate" id="cate" aria-live="polite"></div><p class="mic" id="si-cons"></p><h2 class="ascuns">Utilaje</h2><ul class="grila" id="grila"></ul>
<p class="gol" id="gol" hidden>Nu am găsit niciun utilaj. Încearcă alt cuvânt sau sună-ne la <a href="tel:+${TEL}">+40 765 860 296</a>.</p>`;
    deseneazaGrila();
    document.title = (c ? c.nume + ' | Alba Utilaje' : 'Alba Utilaje | Închirieri scule și utilaje în Alba Iulia');
  }
  function paginaLista() {
    document.title = 'Lista mea | Alba Utilaje';
    const l = lista.iduri.map(gaseste), cons = consLista();
    if (!l.length && !cons.length) { main.innerHTML = '<h1>Lista mea</h1><p class="gol">Lista este goală. Adaugă utilajele de care ai nevoie și îți calculăm prețul.</p><a class="btn" href="#utilaje">Vezi utilajele</a>'; return; }
    main.innerHTML = `<div class="lista"><h1>Lista mea</h1><ul class="randuri">${l.map(u => `<li><img src="${u.foto}" alt=""><a href="${u.url}">${esc(u.titlu)}</a><b data-cost="${u.id}"></b><button class="link" data-scoate="${u.id}" aria-label="Scoate ${esc(u.titlu)}">Scoate</button></li>`).join('')}${cons.map((c, i) => `<li class="cons"><img src="${c.foto}" alt=""><div><a href="${adresaC(c.id)}">${esc(c.nume)}</a><small>${esc(c.v)}</small><label>Bucăți <input type="number" min="1" max="99" inputmode="numeric" value="${c.n}" data-bucati="${i}"></label></div><b data-cost-c="${i}"></b><button class="link" data-scoate-c="${i}" aria-label="Scoate ${esc(c.nume)}, ${esc(c.v)}">Scoate</button></li>`).join('')}</ul>
<p class="inca"><a href="#utilaje">Adaugă alt utilaj</a>${FARA_CONS ? '' : ' <a href="consumabile.html">Adaugă consumabile</a>'}</p>
<div class="rezerva">${l.length ? perioada() : ''}<div class="total"><span id="pt"></span><b id="suma"></b></div><p class="mic">${l.length ? 'Estimare. Rezervarea este valabilă după ce o confirmăm.' : 'Estimare.'}${cons.length ? ' Confirmăm noi prețul și stocul consumabilelor.' : ''}</p>
<div class="butoane"><a class="btn" id="trimite" target="_blank" rel="noopener">Trimite pe WhatsApp</a><a class="btn negru" href="tel:+${TEL}">Sună: +40 765 860 296</a></div></div></div>`;
    const re = () => {
      const oprit = l.length > 0 && arataLiber(l, re); $('#trimite').classList.toggle('oprit', oprit); $('#trimite').setAttribute('aria-disabled', oprit);
      const n = lista.zile, ales = consLista(), deCerut = ales.some(c => !c.pret);
      const total = bani(l.reduce((s, u) => s + cost(u, n), 0) + ales.reduce((s, c) => s + c.n * c.pret, 0));
      ales.forEach((c, i) => { $(`[data-cost-c="${i}"]`).textContent = c.pret ? lei(bani(c.n * c.pret)) : 'La cerere'; });
      l.forEach(u => { $(`[data-cost="${u.id}"]`).textContent = lei(cost(u, n)); });
      $('#pt').textContent = (l.length ? 'Total pentru ' + zile(n) : 'Total') + (deCerut ? ', fără produsele la cerere' : ''); $('#suma').textContent = lei(total);
      const d = dataBuna().split('-').reverse().join('.');
      $('#trimite').href = `https://wa.me/${TEL}?text=` + encodeURIComponent('Bună ziua! Aș dori să ' + [l.length && `închiriez:\n${l.map(u => '- ' + u.titlu).join('\n')}\nPerioada: ${zile(n)}${d ? ', din ' + d : ''}`, ales.length && `cumpăr:\n${ales.map(c => `- ${c.n} × ${c.nume}, ${c.v}`).join('\n')}`].filter(Boolean).join('\nși să ') + `\nTotal estimat: ${lei(total)}${deCerut ? ' (fără produsele la cerere)' : ''}\nSunt disponibile?`);
    };
    // Fără dată sau cu un utilaj deja închiriat, comanda nu pleacă
    $('#trimite').addEventListener('click', e => {
      if (!l.length) return;
      const oprit = arataLiber(l, re);
      if (!oprit && dataBuna()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      $('#liber').className = 'nu'; $('#data').focus(); $('#liber').scrollIntoView({ block: 'center', behavior: LIN });
    });
    // Clientul intrat în cont găsește comanda și la „Comenzile mele”
    const idClient = dinCont('cont-id');
    if (idClient) {
      incarcaContul();
      $('.rezerva .total').insertAdjacentHTML('beforebegin', '<div class="tel-c"><label for="telefon">Telefonul tău</label><input id="telefon" type="tel" autocomplete="tel" maxlength="30"></div>');
      $('.rezerva .mic').textContent += ' O găsești și în contul tău, la „Comenzile mele”.';
      $('.rezerva .butoane').insertAdjacentHTML('afterend', '<p id="salvarea" role="status"></p>');
      $('#trimite').addEventListener('click', e => {
        re();
        const nr = noteazaComanda(idClient, l, consLista());
        if (nr) e.currentTarget.href += encodeURIComponent('\nComanda nr. ' + nr);
      });
    }
    $$('[data-bucati]').forEach(x => { if (x.matches('input')) { x.oninput = () => { lista.cons[x.dataset.bucati].n = bucati(x.value); salveaza(); re(); }; x.onblur = () => { x.value = lista.cons[x.dataset.bucati].n; }; } });
    if (l.length) legaPerioada(re);
    re();
  }
  reia = () => { curata(); if (location.hash === '#lista') paginaLista(); else butoane(); };

  // Navigare: #utilaje, #demolare (categorie), #lista. Fiecare utilaj are pagina lui: utilaje/<id>.html
  const SECTIUNI = ['#cum', '#intrebari', '#recenzii'], pozitii = {};
  let prinLink = false, paginaCurenta = location.hash;
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  // Când clientul se întoarce din pagina unui utilaj, găsește catalogul cum l-a lăsat
  const intrare = performance.getEntriesByType('navigation')[0], revine = !!intrare && /back_forward|reload/.test(intrare.type);
  if (revine) try { const s = JSON.parse(sessionStorage.getItem('catalog')); Object.assign(filtru, s.filtru); Object.assign(pozitii, s.pozitii); } catch (e) {}
  addEventListener('pagehide', () => { try { sessionStorage.setItem('catalog', JSON.stringify({ filtru, pozitii })); } catch (e) {} });
  $('#q').value = filtru.q;
  addEventListener('scroll', () => { if (location.hash === paginaCurenta) pozitii[paginaCurenta] = scrollY; }, { passive: true });
  const mergi = h => { prinLink = true; if (location.hash === h) ruta(); else location.hash = h; };
  function ruta(prima) {
    const inapoi = prima ? revine : !prinLink, h = location.hash, id = h.slice(1), u = gaseste(id);
    if (u) { location.replace(u.url); return; }
    prinLink = false; paginaCurenta = h;
    if (SECTIUNI.includes(h) && !prima) { $(h).scrollIntoView(); return; }
    // Prima pagină: fără nimic în adresă sau la una dintre secțiunile ei. Căutarea din altă pagină duce la catalog.
    const acasa = id === 'acasa' || SECTIUNI.includes(h) || !h && !new URLSearchParams(location.search).get('q');
    document.body.classList.toggle('acasa', acasa);
    if (id === 'lista') paginaLista();
    else { filtru.cat = CAT.some(c => c.id === id) ? id : ''; catalog(); }
    document.body.classList.toggle('in-lista', id === 'lista');
    const activ = id === 'lista' || acasa ? '' : filtru.cat || 'utilaje';
    $$('.cat > a').forEach(a => a.getAttribute('href') === '#' + activ ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    arataCategoria();
    if (SECTIUNI.includes(h) && !inapoi) { $(h).scrollIntoView(); return; }
    if (prima && !h && !inapoi) return;
    window.scrollTo(0, inapoi && pozitii[h] || 0);
    if (!prima && !acasa) main.focus({ preventScroll: true });
  }
  $$('[data-rand]').forEach(b => b.onclick = () => { const r = b.closest('section').querySelector('.rand'); r.scrollBy({ left: b.dataset.rand * r.clientWidth * .9, behavior: LIN }); });
  document.addEventListener('click', e => {
    const la = s => e.target.closest(s), c = la('[data-comuta]'), s = la('[data-scoate]'), a = la('a[href^="#"]');
    if (c) { comuta(c.dataset.comuta); butoane(); }
    if (s) { comuta(s.dataset.scoate); paginaLista(); main.focus({ preventScroll: true }); }
    const sc = la('[data-scoate-c]');
    if (sc) { lista.cons.splice(sc.dataset.scoateC, 1); salveaza(); anunta('Scos din listă'); paginaLista(); main.focus({ preventScroll: true }); }
    if (la('#sterge')) { farafiltre(); catalog(); }
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (a.matches('.salt')) { main.focus(); return; }
    if (a.closest('.meniu, footer, .logo, .fir, .inca')) farafiltre();
    mergi(a.getAttribute('href'));
  });
  document.addEventListener('change', e => { const f = e.target.dataset.f; if (!f) return;
    if (f === 'cat') mergi('#' + (e.target.value || 'utilaje')); else { filtru[f] = e.target.value; deseneazaGrila(); } });
  $('#q').oninput = e => {
    filtru.q = e.target.value;
    if (!$('#grila') || document.body.classList.contains('acasa')) return;
    deseneazaGrila();
    // Bara de căutare e mereu la vedere: dacă pagina e derulată, arată rezultatele de la început
    const f = $('.filtre'), bara = $('.bara').offsetHeight;
    if (f.getBoundingClientRect().top < bara) window.scrollBy(0, f.getBoundingClientRect().top - bara - 16);
  };
  $('#cauta').onsubmit = e => { e.preventDefault(); filtru.q = $('#q').value; filtru.marca = filtru.pret = ''; $('#q').blur(); mergi('#utilaje'); };
  addEventListener('hashchange', () => ruta());
  ruta(true);
}

citeste();
meniu();
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#liber')) aduOcuparile().then(() => { const d = $('#data'); if (d && !d.matches(':focus') && !$('#telefon')?.matches(':focus')) d.onchange({ target: d }); }); });
consumabile();
if ($('.consumabila')) paginaConsumabil($('.consumabila'));
else if ($('.fisa')) paginaUtilaj($('.fisa'));
else if (!$('#date-consumabile')) $('#cauta').onsubmit = cautaInCatalog;
else paginaPrincipala();
// Clientul intrat în cont își vede numele în antet (îl pune sursa/cont.js)
const semn = $('.cont-btn i');
window.arataContul = () => {
  if (!semn) return;
  let nume = '';
  try { nume = localStorage.getItem('cont') || ''; } catch (e) {}
  const b = semn.parentElement;
  b.classList.toggle('intrat', !!nume);
  b.querySelector('span').textContent = nume ? nume.split(/[\s@]/)[0] : 'Contul meu';
};
arataContul();
salveaza();
// Lista rămâne la zi și când clientul revine cu „înapoi” sau are mai multe file deschise
const laZi = () => { citeste(); reia(); $('#nr').textContent = lista.iduri.length + lista.cons.length; };
addEventListener('pageshow', e => { if (e.persisted) laZi(); });
addEventListener('storage', e => { if (e.key === 'lista') laZi(); });
})();
