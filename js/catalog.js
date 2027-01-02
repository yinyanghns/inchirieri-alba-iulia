// Schimbările făcute din aplicația firmei (prețuri, utilaje și consumabile noi, fotografii) peste paginile făcute de genereaza.py.
// Documentul public catalog/site = { v, json }, unde json = { utilaje: { id: utilaj }, consumabile: { id: consumabil } },
// numai cu cele schimbate, întregi, ca în utilaje.json și consumabile.json. În plus: „ascuns” (nu mai apare pe site) și
// „mica” (fotografia mică). O fotografie din aplicație se scrie „poza:<id>” și stă în poze/<id>.
// Șabloanele de mai jos trebuie să dea același rezultat ca genereaza.py.
(() => {
const VERSIUNE = ((document.currentScript?.src || '').match(/\?.*/) || [''])[0];
const corp = document.body, RAD = corp.dataset.rad || '', EXEMPLE = corp.hasAttribute('data-exemple');
const $ = (s, in_ = document) => in_.querySelector(s), $$ = (s, in_ = document) => [...in_.querySelectorAll(s)];
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mic = s => s ? s[0].toLowerCase() + s.slice(1) : '';
const titlu = u => `${u.nume} ${u.model || ''}`.trim();
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^\x00-\x7f]/g, '').replace(/[^a-z]+/g, '-');
const ron = n => (n % 1 ? n.toFixed(2).replace('.', ',') : String(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' RON';
const pretRo = p => p == null ? 'Preț la cerere' : (p % 1 ? p.toFixed(2).replace('.', ',') : String(p)) + ' RON';
const cifra = p => ron(p).slice(0, -4);
const lista = l => '<ul>' + (l || []).map(t => `<li>${e(t)}</li>`).join('') + '</ul>';
const SUNA = '<a href="tel:+40765860296">+40 765 860 296</a>';
const nou = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

const foto = (f, rad = RAD) => f.startsWith('poza:') ? e(f) : `${rad}foto/${e(f)}`;
const mica = u => u.mica || u.id + '.jpg', micaC = c => c.mica || `consumabile/${c.id}.jpg`;
const fotoC = c => c.foto || ['', ...(c.detalii || [])].map((t, i) => [`consumabile/mari/${c.id}${i ? '-' + (i + 1) : ''}.jpg`, t]);
// Utilajele adăugate din aplicație nu au fișierul lor: le arată utilaje/nou.html
const adresaU = u => `utilaje/${u.nou ? 'nou.html?id=' + u.id : u.id + '.html'}`, adresaC = c => `consumabile/${c.nou ? 'nou.html?id=' + c.id : c.id + '.html'}`;
const tarife = u => `data-tarife="${u.tarife.zi} ${u.tarife.saptamana || 0} ${u.tarife.luna || 0} ${u.tarife.ora || 0}"${u.bucati > 1 ? ` data-bucati="${u.bucati}"` : ''}`;

const preturi = t => `<dl class="preturi">${[['ora', 'Oră'], ['saptamana', 'Săpt.'], ['luna', 'Lună']].map(([k, n]) => `<div><dt>${n}</dt><dd>${t[k] ? cifra(t[k]) : '–'}</dd></div>`).join('')}</dl>`;

// ——— Șabloane ———
function card(u, vedeta) {
  const lucru = u.in_lucru ? `<img class="lucru" src="foto/lucru/${e(u.in_lucru.foto)}" alt="" width="600" height="600" loading="lazy">` : '';
  return `<li class="card${vedeta ? ' vedeta' : ''}" ${vedeta ? 'data-' : ''}id="${u.id}"${u.marca ? ` data-marca="${e(u.marca)}"` : ''} ${tarife(u)}>
<div class="poza"><img src="${foto(mica(u), '')}" alt="" width="600" height="600" loading="lazy">${lucru}</div>
<h3><a href="${adresaU(u)}">${e(u.nume)}${u.model ? '<br>' + e(u.model) : ''}</a></h3>
<div class="jos"><div><div class="mic">Tarif</div><div class="pret">${cifra(u.tarife.zi)} <small>RON/zi</small></div></div></div>
${preturi(u.tarife)}
</li>`;
}
const inMeniu = (u, poza) => `<li data-u="${u.id}"><a href="${RAD}${adresaU(u)}">${poza ? `<img src="${foto(mica(u))}" alt="" width="600" height="600" loading="lazy">` : ''}${e(u.nume)}${u.model ? ` <span>${e(u.model)}</span>` : ''}</a></li>`;
const inMeniuC = c => `<li data-c="${c.id}"><a href="${RAD}${adresaC(c)}">${e(c.nume)}</a></li>`;
function galerie(nume, poze, lat) {
  const mare = poze.map(([f, t], i) => `<img id="foto-${i + 1}" src="${foto(f)}" alt="${e(nume + (t ? ': ' + mic(t) : ''))}" width="1000" height="1000"${i ? ' class="detaliu" loading="lazy"' : ''}>`).join('\n');
  if (poze.length < 2) return `<div class="galerie una">\n<div class="mare">\n${mare}\n</div></div>`;
  const mini = poze.map(([f], i) => `<a href="#foto-${i + 1}" aria-label="Fotografia ${i + 1} din ${poze.length}"${i ? '' : ' aria-current="true"'}><img src="${foto(f)}" alt="" width="${lat}" height="${lat}"></a>`).join('');
  return `<div class="galerie">\n<div class="mini">${mini}</div>\n<div class="mare" tabindex="0" role="group" aria-label="Fotografii">\n${mare}\n</div></div>`;
}
const PERIOADE = [['ora', 'O oră'], ['saptamana', 'O săptămână'], ['luna', 'O lună']];
function fisa(u) {
  const t = u.tarife, date = Object.entries(u.date || {}), dinFoto = u.model_din_foto ? `Date pentru modelul din fotografie: ${e(u.model_din_foto)}.` : '';
  const peScurt = [...date.slice(0, 4), ...(u.folosire?.[1] ? [u.folosire] : []), ...(u.protectie ? [['Echipament de protecție', u.protectie]] : [])].map(([a, b]) => `<li><b>${e(a)}:</b> ${e(b)}</li>`).join('') + (dinFoto ? `<li class="mic">${dinFoto}</li>` : '');
  const economie = t.saptamana ? Math.round(100 * (1 - t.saptamana / (7 * t.zi))) : 0;
  const tehnice = (date.length ? '<dl class="date">' + date.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('') + '</dl>' : '')
    + (dinFoto ? `<p class="nota">${dinFoto}</p>` : '') + (u.date_complete ? '' : `<p class="nota">Pentru ${date.length ? 'alte ' : ''}date tehnice, sună-ne la ${SUNA}.</p>`);
  return `<nav class="fir" aria-label="Unde ești"><a href="../index.html">Acasă</a> / <a href="../index.html#${slug(u.categorie)}">${e(u.categorie)}</a></nav>
<article class="fisa" data-id="${u.id}" ${tarife(u)}>
${galerie(titlu(u), u.foto, 1000)}
<div class="detalii">
<h1>Închiriere ${e(mic(u.nume))}${u.model ? ` <span>${e(u.model)}</span>` : ''}</h1>
<p class="scurt">${e(u.scurt)}</p>
<a class="btn deschis" id="detaliata" href="#descriere">Descriere detaliată</a>
<p class="in-cat"><a href="../index.html#${slug(u.categorie)}">${e(u.categorie)}</a></p>
<div class="linie doua"><ul class="pe-scurt">${peScurt}</ul>${economie > 0 ? `\n<p class="bula">La o săptămână <strong>−${economie}%</strong> față de tariful pe zi</p>` : ''}</div>
<div class="linie doua"><p class="tarif">Tarif <strong>${cifra(t.zi)} RON/zi</strong></p>
<table class="alte-tarife"><tbody>${PERIOADE.filter(([k]) => t[k]).map(([k, n]) => `<tr><th scope="row">${n}</th><td>${ron(t[k])}</td></tr>`).join('')}</tbody></table></div>
<div class="linie doar-js"><h2>Alege perioada de închiriere</h2><div id="perioada"></div></div>
<div class="bara-total doar-js"><p><span id="pt"></span> <b id="suma"></b><small id="din-ce"></small><small>Estimare. Confirmăm noi prețul final.</small></p>
<button class="btn" id="inchiriaza" type="button">Închiriază</button></div>
<p class="sau">Preferi să vorbim? Sună la ${SUNA}.</p>
</div>
</article>
<div class="sectiuni">
<details id="descriere" open><summary><h2>Descriere</h2></summary><div class="coloane">
<div>${(u.descriere || []).map(p => `<p>${e(p)}</p>`).join('')}</div>
${u.potrivit?.length ? `<div><h3>Potrivit pentru</h3>${lista(u.potrivit)}</div>\n` : ''}${u.sfaturi?.length ? `<div><h3>Bine de știut</h3>${lista(u.sfaturi)}</div>` : ''}</div></details>
<details id="date" open><summary><h2>Date tehnice</h2></summary>${tehnice}</details>
</div>`;
}
const randOptiune = (c, v, p) => `<li data-cons="${c.id}" data-v="${e(v)}" data-pret="${p ?? ''}"><input class="comutator doar-js" type="checkbox" role="switch" aria-label="${e(c.nume + ', ' + v)}"><img src="${foto(micaC(c))}" alt="" width="200" height="200" loading="lazy"><a href="../${adresaC(c)}">${e(c.nume)}<small>${e(v)}</small></a><b>${pretRo(p)}</b><input class="cate doar-js" type="number" min="0" max="99" inputmode="numeric" value="0" aria-label="Bucăți: ${e(c.nume + ', ' + v)}"></li>`;
const OPTIUNI = `<div class="linie optiuni" id="consumabile"><h2>Adaugă consumabile potrivite</h2>
<p class="nota">${EXEMPLE ? 'Exemple, secțiune în pregătire. ' : ''}Se cumpără, nu se închiriază. Prețurile sunt orientative. Îți confirmăm noi prețul și stocul.</p></div>`;
function cardC(c) {
  const v = Object.entries(c.variante);
  return `<li class="consumabil" data-cons="${c.id}"${RAD === './' ? ` id="${c.id}"` : ''}>
<div class="poza"><img src="${foto(micaC(c), RAD === './' ? '' : RAD)}" alt="" width="200" height="200" loading="lazy"></div>
<h3><a href="${RAD === './' ? '' : RAD}${adresaC(c)}">${e(c.nume)}</a></h3><p class="mic">${e(c.text)}</p>
<div class="doar-js alege"><label><span class="ascuns">Variantă: ${e(c.nume)}</span><select>${v.map(([n, p]) => `<option value="${e(n)}" data-pret="${p ?? ''}">${e(n)}</option>`).join('')}</select></label>
<p class="pret-c" role="status"></p><button type="button" class="btn" aria-label="Adaugă în listă: ${e(c.nume)}">Adaugă în listă</button></div>
</li>`;
}
const potrivit = u => `<li data-u="${u.id}"><a href="../${adresaU(u)}"><img src="${foto(mica(u))}" alt="" width="600" height="600" loading="lazy">${e(titlu(u))}</a></li>`;
function fisaC(c) {
  return `<nav class="fir" aria-label="Unde ești"><a href="../index.html">Acasă</a> / <a href="../consumabile.html">Consumabile</a> / <a href="../consumabile.html#${slug(c.grup)}">${e(c.grup)}</a></nav>
<article class="fisa consumabila" data-cons="${c.id}">
${galerie(c.nume, fotoC(c), 800)}
<div class="detalii">
<h1>${e(c.nume)}</h1>
<p class="scurt">${e(c.text)}</p>
${EXEMPLE ? '<p class="nota">Secțiune în pregătire: produsul este un exemplu, iar imaginile sunt ilustrative, unele generate cu AI.</p>' : ''}
<fieldset class="linie variante"><legend>Alege varianta</legend><div>${Object.entries(c.variante).map(([v, p], i) => `<label><input type="radio" name="varianta" value="${e(v)}" data-pret="${p ?? ''}"${i ? '' : ' checked'}><span>${e(v)}<small>${pretRo(p)}</small></span></label>`).join('')}</div></fieldset>
<div class="linie doar-js"><label for="bucati">Câte bucăți?</label><div class="pas"><button type="button" data-pas="-1" aria-label="O bucată mai puțin">−</button><input type="number" id="bucati" min="1" max="99" inputmode="numeric" value="1"><button type="button" data-pas="1" aria-label="O bucată în plus">+</button></div></div>
<div class="bara-total doar-js"><p aria-live="polite"><span id="pt"></span> <b id="suma"></b><small>Confirmăm noi prețul și stocul.</small></p>
<button class="btn" id="adauga" type="button">Adaugă în listă</button></div>
<p class="sau" id="in-lista" hidden><span></span> <a href="../index.html#lista">Vezi lista mea</a></p>
<p class="sau">Preferi să vorbim? Sună la ${SUNA}.</p>
</div>
</article>
<div class="sectiuni">
${c.sfaturi?.length ? `<details open><summary><h2>Bine de știut</h2></summary><div class="coloane"><div>${lista(c.sfaturi)}</div></div></details>\n` : ''}<details open><summary><h2>Pentru ce utilaje</h2></summary><ul class="potrivite"></ul></details>
<details open><summary><h2>Produse asemănătoare</h2></summary><ul class="grila consumabile"></ul></details>
</div>`;
}

// ——— Punerea în pagină ———
// Pune elementul în locul celui vechi; dacă s-a mutat în altă listă, la sfârșitul ei. Fără html, doar îl scoate.
function pune(vechi, unde, html) {
  const loc = vechi.find(x => x.parentElement === unde);
  if (html && unde) { const n = nou(html); if (loc) loc.replaceWith(n); else unde.append(n); }
  vechi.forEach(x => x.remove());
}
const fisier = a => a.getAttribute('href').split('/').pop();
const legate = (in_, dosar, x) => $$(`${in_} a[href*="${dosar}/"]`).filter(a => [x.id + '.html', 'nou.html?id=' + x.id].includes(fisier(a))).map(a => a.closest('li'));
const coloana = ancora => $$('.meniu .tot > div').find(d => $('a', d).getAttribute('href').endsWith(ancora))?.querySelector('ul');
const lipsa = (m, text, adresa, unde) => { m.innerHTML = `<h1>${text}</h1><p><a class="btn" href="${adresa}">${unde}</a></p>`; document.title = text + ' | Alba Utilaje'; };

// Câștigă ce s-a scris ultima dată: dacă lista de prețuri a site-ului este mai nouă decât prețul salvat din aplicație („la”), rămâne prețul din pagină
function listaNoua(cat) {
  for (const u of Object.values(cat.utilaje || {})) {
    if ((u.la || 0) >= +(corp.dataset.preturi || 0)) continue;
    const el = $$('.categorie .card, .fisa[data-id]').find(x => (x.dataset.id || x.id) === u.id); if (!el) continue;
    const [zi, saptamana, luna, ora] = el.dataset.tarife.split(' ').map(Number);
    u.tarife = { zi }; for (const [k, p] of Object.entries({ ora, saptamana, luna })) if (p) u.tarife[k] = p;
  }
}

function aplica(cat) {
  listaNoua(cat);
  const U = Object.values(cat.utilaje || {}), C = corp.hasAttribute('data-fara-consumabile') ? [] : Object.values(cat.consumabile || {}), main = $('main');
  const id = new URLSearchParams(location.search).get('id'), generica = main.dataset.nou;
  // Meniul
  for (const u of U) {
    const vechi = legate('.meniu', 'utilaje', u), h = '#' + slug(u.categorie), cat = $$('.cat').find(c => $('a', c).getAttribute('href').endsWith(h));
    pune(vechi.filter(x => x.closest('.tot')), coloana(h), !u.ascuns && inMeniu(u));
    pune(vechi.filter(x => x.closest('.sir')), cat && $('.sir', cat), !u.ascuns && inMeniu(u, true));
  }
  for (const c of C) pune(legate('.meniu', 'consumabile', c), coloana('consumabile.html#' + slug(c.grup)), !c.ascuns && inMeniuC(c));

  if ($('#date-consumabile')) { acasa(U, C); vedete(cat.vedete?.l); }
  else if (generica === 'utilaj' || $('.fisa[data-id]')) {
    const cheie = generica ? id : $('.fisa').dataset.id, u = Object.hasOwn(cat.utilaje || {}, cheie) && cat.utilaje[cheie];
    if (generica && !u || u?.ascuns) return lipsa(main, 'Acest utilaj nu mai este disponibil', '../index.html#utilaje', 'Vezi utilajele');
    if (u) {
      const opt = $('.optiuni'), intrebari = $('.cu-intrebari');
      main.innerHTML = fisa(u);
      if (opt) $('.bara-total').before(opt);
      if (intrebari) { const r = $('details p', intrebari); if (r) r.textContent = u.tarife.ora ? `O oră, la ${ron(u.tarife.ora)}.` : 'O zi.'; $('.sectiuni').append(intrebari); }
      document.title = `Închiriere ${mic(titlu(u))} | Alba Utilaje, Alba Iulia`;
    }
    optiuni(cheie, C);
  } else if (generica === 'consumabil' || $('.consumabila')) {
    const cheie = generica ? id : $('.consumabila').dataset.cons, c = Object.hasOwn(cat.consumabile || {}, cheie) && cat.consumabile[cheie];
    if (generica && !c || c?.ascuns) return lipsa(main, 'Acest produs nu mai este disponibil', '../consumabile.html', 'Vezi consumabilele');
    const grup = c ? c.grup : $$('.fir a').pop().textContent;
    if (c) {
      const altele = $$('.grila.consumabile > li');
      main.innerHTML = fisaC(c);
      // Utilajele potrivite sunt deja în meniu, cu numele și fotografia lor
      $$('.meniu .sir li').forEach(li => { const a = $('a', li), f = fisier(a), uid = f.startsWith('nou.html') ? f.split('id=')[1] : f.slice(0, -5);
        if (c.pentru.includes(uid)) $('.potrivite').append(nou(`<li><a href="${e(a.getAttribute('href'))}"><img src="${e($('img', a).getAttribute('src'))}" alt="" width="600" height="600" loading="lazy">${e(a.textContent.trim())}</a></li>`)); });
      $('.grila.consumabile').append(...altele);
      document.title = `${c.nume} | Alba Utilaje, Alba Iulia`;
    } else for (const u of U) { const v = legate('.potrivite', 'utilaje', u); if (v.length) pune(v, $('.potrivite'), !u.ascuns && potrivit(u)); }
    for (const x of C) if (x.id !== cheie) pune($$('.grila.consumabile > li').filter(li => li.dataset.cons === x.id), $('.grila.consumabile'), !x.ascuns && x.grup === grup && cardC(x));
  } else if ($('.text-larg')) for (const c of C) pune($$('.consumabil').filter(li => li.dataset.cons === c.id), document.getElementById(slug(c.grup))?.querySelector('ul'), !c.ascuns && cardC(c));
}

// Consumabilele din pagina unui utilaj
function optiuni(idUtilaj, C) {
  for (const c of C) {
    const vechi = $$('.optiuni li').filter(li => li.dataset.cons === c.id);
    if (!c.ascuns && c.pentru.includes(idUtilaj)) {
      if (!$('.optiuni')) $('.bara-total').before(nou(OPTIUNI));
      let h = $$('.optiuni h3').find(h => h.textContent === c.grup);
      if (!h) { h = nou(`<h3>${e(c.grup)}</h3>`); $('.optiuni').append(h, document.createElement('ul')); }
      const ul = h.nextElementSibling, loc = vechi.find(x => x.parentElement === ul), randuri = Object.entries(c.variante).map(([v, p]) => nou(randOptiune(c, v, p)));
      if (loc) loc.before(...randuri); else ul.append(...randuri);
    }
    vechi.forEach(x => x.remove());
  }
  $$('.optiuni ul').forEach(ul => { if (!ul.children.length) { ul.previousElementSibling.remove(); ul.remove(); } });
  if ($('.optiuni') && !$('.optiuni li')) $('.optiuni').remove();
}

function acasa(U, C) {
  const ora = $('[data-fara-ora]'), fara = JSON.parse(ora.dataset.faraOra);
  let avantaj = true;
  for (const u of U) {
    pune($$('.categorie .card').filter(x => x.id === u.id), document.getElementById(slug(u.categorie))?.querySelector('ul'), !u.ascuns && card(u));
    const v = $$('.vedeta').filter(x => x.dataset.id === u.id);
    if (v.length) pune(v, v[0].parentElement, !u.ascuns && card(u, true));
    legate('.anunturi', 'utilaje', u).forEach(li => { if (u.ascuns) li.remove(); else $('.de-la', li).textContent = cifra(u.tarife.zi) + ' RON/zi'; });
    if (u.ascuns || u.tarife.ora) delete fara[u.id]; else fara[u.id] = titlu(u);
    if (!u.ascuns && (u.tarife.saptamana || 0) > 5 * u.tarife.zi) avantaj = false;
  }
  const f = Object.values(fara), r = $('p', ora);
  if (r && U.length) r.textContent = f.length ? `Aproape toate utilajele se pot închiria și cu ora. De la o zi în sus: ${f.join(', ')}.` : 'Toate utilajele se pot închiria și cu ora.';
  if (!avantaj) $$('.anunturi .galben strong, .banda strong').forEach(x => { x.textContent = 'Cu cât închiriezi mai mult, cu atât plătești mai puțin pe zi'; });
  const d = $('#date-consumabile'), CONS = JSON.parse(d.textContent);
  for (const c of C) {
    if (c.ascuns) delete CONS[c.id]; else CONS[c.id] = [c.nume, c.variante, c.mica || '', c.nou ? 1 : 0];
    const v = legate('.pe-prima', 'consumabile', c);
    if (v.length) pune(v, v[0].parentElement, !c.ascuns && `<li><a href="${adresaC(c)}"><img src="${foto(micaC(c), '')}" alt="" width="200" height="200" loading="lazy">${e(c.nume)}</a></li>`);
  }
  d.textContent = JSON.stringify(CONS);
}

// Produsele vedetă puse din aplicație, în ordinea lor. Fiecare este copia fișei din catalog
function vedete(l) {
  const rand = $('.vedete .rand'), fise = Array.isArray(l) ? l.map(id => $$('.categorie .card').find(x => x.id === id)).filter(Boolean) : [];
  if (!rand || fise.length < 4) return;
  rand.replaceChildren(...fise.map(x => { const c = x.cloneNode(true); c.dataset.id = c.id; c.removeAttribute('id'); c.classList.add('vedeta'); return c; }));
}

// ——— Aducerea datelor. Ce s-a adus ultima dată se pune imediat; dacă între timp s-a schimbat ceva, pagina se reia o dată ———
let tinut = null;
try { tinut = JSON.parse(localStorage.getItem('catalog-firma')); } catch (er) {}
const baza = async cale => {
  if (window.FIREBASE === undefined) await new Promise((gata, nu) => {
    let s = $('#js-firebase');
    if (!s) { s = document.createElement('script'); s.src = RAD + 'js/firebase.js' + VERSIUNE; s.async = false; s.id = 'js-firebase'; corp.append(s); }
    s.addEventListener('load', gata); s.addEventListener('error', nu);
  });
  const f = window.FIREBASE; if (!f) throw 0;
  return fetch(`${f.proba ? 'http://127.0.0.1:8180' : 'https://firestore.googleapis.com'}/v1/projects/${f.projectId}/databases/(default)/documents/${cale}?key=${f.apiKey}`, { cache: 'no-store' });
};
const nimic = text => { if ($('main').dataset.nou) $('main').innerHTML = `<h1>${text}</h1><p>Sună-ne la ${SUNA}.</p>`; };
async function adu() {
  const pornit = performance.now();
  try {
    const r = await baza('catalog/site');
    if (!r.ok && r.status !== 404) return nimic('Nu am putut încărca pagina');
    const d = r.status === 404 ? null : (await r.json()).fields, v = d ? d.v.integerValue : '0';
    if (v === (tinut?.v || '0')) { if (!tinut) nimic('Această pagină nu mai există'); return; }
    JSON.parse(d ? d.json.stringValue : '{}');
    localStorage.setItem('catalog-firma', JSON.stringify({ v, json: d ? d.json.stringValue : '{}' }));
    // Nu se reia pagina sub degetele clientului: atunci schimbările apar la pagina următoare
    if (performance.now() - pornit < 4000 && !atins) location.reload();
  } catch (er) { if (!tinut) nimic('Nu am putut încărca pagina'); }
}
let atins = false;
['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { atins = true; }, { once: true, capture: true }));

// Fotografiile din aplicație: browserul nu cunoaște adresa „poza:…”, iar eroarea lui ne spune că fotografia trebuie acum
document.addEventListener('error', async ev => {
  const img = ev.target, a = img.tagName === 'IMG' && img.getAttribute('src'); if (!a) return;
  let p = a.match(/^poza:([\w-]+)$/)?.[1];
  // Comenzile vechi cer foto/<id>.jpg și pentru utilajele adăugate din aplicație
  const u = !p && a.match(/foto\/(consumabile\/)?([\w-]+)\.jpg$/);
  if (u) p = date?.[u[1] ? 'consumabile' : 'utilaje']?.[u[2]]?.mica?.slice(5);
  if (!p || img.dataset.ceruta === p) return;
  img.dataset.ceruta = p;
  try {
    const tinute = window.caches && await caches.open('poze').catch(() => null), cheie = location.origin + '/poza/' + p;
    let b = await (await tinute?.match(cheie))?.blob();
    if (!b) {
      const r = await baza('poze/' + p); if (!r.ok) return;
      b = await (await fetch('data:image/jpeg;base64,' + (await r.json()).fields.d.stringValue)).blob();
      await tinute?.put(cheie, new Response(b)).catch(() => {});
    }
    img.src = URL.createObjectURL(b);
  } catch (er) {}
}, true);

let date = null;
try { date = tinut && JSON.parse(tinut.json); if (date) aplica(date); } catch (er) { console.warn(er); }
window.catalogFirma = { aplica, adresaU, adresaC, sabloane: { card, fisa, cardC, fisaC, inMeniu, inMeniuC } };
adu();
})();
