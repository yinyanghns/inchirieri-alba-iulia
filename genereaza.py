#!/usr/bin/env python3
"""Construiește site-ul din utilaje.json: index.html și câte o pagină pentru fiecare utilaj.

Prețurile, textele, datele tehnice și fotografiile se schimbă numai în utilaje.json.
Anunțurile, produsele vedetă și recenziile de pe prima pagină se schimbă în acasa.json.
După orice schimbare, rulează:  python3 genereaza.py
Numărul de telefon apare aici și în js/site.js.
"""
import hashlib
import json
import re
import unicodedata
from html import escape as e
from pathlib import Path
from urllib.parse import quote

AICI = Path(__file__).resolve().parent
TEL, TEL_TEXT = '40765860296', '+40 765 860 296'
# PROVIZORIU: aici se pun denumirea legală și CUI-ul adevărat; când sunt bune, FIRMA_PROVIZORIE = False
FIRMA, CUI, FIRMA_PROVIZORIE = 'Alba Utilaje', '00000000', True
HARTA = 'https://goo.gl/maps/hnvUH8uBSNNuC3gB8'
SUNA = f'<a href="tel:+{TEL}">{TEL_TEXT}</a>'
# Semnul WhatsApp: simple-icons (CC0)
WHATSAPP = '''<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>'''
# Consumabilele de vânzare. Preț null = „Preț la cerere”. Cât timp sunt exemple, CONSUMABILE_PROVIZORII = True
CONSUMABILE = json.loads((AICI / 'consumabile.json').read_text(encoding='utf-8'))
CONSUMABILE_PROVIZORII = True
PERIOADE = [('ora', 'O oră'), ('saptamana', 'O săptămână'), ('luna', 'O lună')]
INTREBARI = [
    ('Cum știu dacă utilajul este disponibil?', f'Trimite-ne lista sau sună la {SUNA}. Rezervarea este valabilă doar după ce o confirmăm noi.'),
    ('Prețul de pe site este cel final?', 'Tarifele sunt cele afișate, iar totalul din listă este o estimare. Prețul final îl primești la confirmare.'),
    ('Se plătește garanție?', 'Îți spunem la confirmare dacă este nevoie de garanție și cât este.'),
    ('Ce fac dacă utilajul se defectează?', f'Oprește utilajul și sună-ne imediat la {SUNA}.'),
    ('De unde ridic utilajul?', f'De la sediul nostru: Strada 9 Mai nr. 3, Alba Iulia. <a href="{HARTA}" target="_blank" rel="noopener">Vezi pe hartă</a>.'),
]


def ron(n):
    return f'{n:,}'.replace(',', '.') + ' RON'


def mic(s):
    return s[0].lower() + s[1:]


def titlu(u):
    return f"{u['nume']} {u['model']}".strip()


def slug(s):
    s = unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z]+', '-', s)


def daca(conditie, atribut):
    """Un atribut HTML, numai când este nevoie de el."""
    return ' ' + atribut if conditie else ''


def lista(texte):
    return '<ul>' + ''.join(f'<li>{e(t)}</li>' for t in texte) + '</ul>'


def intrebari(perioada_minima, prima=''):
    toate = [('Care este perioada minimă de închiriere?', perioada_minima)] + INTREBARI
    return '\n'.join(f'<details{prima if i == 0 else ""}><summary>{q}</summary><p>{r}</p></details>' for i, (q, r) in enumerate(toate))


def tarife(u):
    """Tarifele pe zi, săptămână și lună, pentru calculele din js/site.js."""
    t = u['tarife']
    # „bucati” în utilaje.json: câte utilaje la fel are firma (dacă lipsește, unul)
    return f'data-tarife="{t["zi"]} {t.get("saptamana", 0)} {t.get("luna", 0)}"' + (f' data-bucati="{u["bucati"]}"' if u.get('bucati', 1) > 1 else '')


def meniu(categorii, rad, acasa, activ):
    """Categoriile din antet. La trecerea cu mouse-ul, fiecare își arată utilajele (vezi js/site.js)."""
    def intrare(text, adresa, toate, utilaje, curent=False):
        return (f'<li class="cat"><a href="{adresa}"' + daca(curent, 'aria-current="true"') + f'>{text}</a>\n'
                f'<div class="sub"><div class="lat"><a class="vezi" href="{adresa}" aria-label="{toate}">Vezi toate</a>\n{utilaje}\n</div></div></li>')

    def utilaj(u, poza=''):
        model = f' <span>{e(u["model"])}</span>' if u['model'] else ''
        return f'<li><a href="{rad}utilaje/{u["id"]}.html">{poza}{e(u["nume"])}{model}</a></li>'

    adresa = {c: f'{acasa}#{slug(c)}' for c in categorii}
    grupe = '\n'.join(f'<div><a href="{adresa[c]}">{e(c)}</a><ul>' + ''.join(map(utilaj, grup)) + '</ul></div>' for c, grup in categorii.items())
    intrari = [intrare('Toate utilajele', f'{acasa}#utilaje', 'Vezi toate utilajele', f'<div class="tot">\n{grupe}\n</div>')]
    for c, grup in categorii.items():
        sir = '\n'.join(utilaj(u, f'<img src="{rad}foto/{u["id"]}.jpg" alt="" width="600" height="600" loading="lazy">') for u in grup)
        intrari.append(intrare(e(c), adresa[c], f'Vezi toate: {e(c)}', f'<ul class="sir">\n{sir}\n</ul>', c == activ))
    grupuri = {}
    for c in CONSUMABILE:
        grupuri.setdefault(c['grup'], []).append(f'<li><a href="{rad}consumabile/{c["id"]}.html">{e(c["nume"])}</a></li>')
    coloane = '\n'.join(f'<div><a href="{rad}consumabile.html#{slug(g)}">{e(g)}</a><ul>{"".join(l)}</ul></div>' for g, l in grupuri.items())
    intrari.append(intrare('Consumabile', f'{rad}consumabile.html', 'Vezi toate consumabilele', f'<div class="tot">\n{coloane}\n</div>', activ == 'Consumabile'))
    return '\n'.join(intrari)


def pret_ro(p):
    return 'Preț la cerere' if p is None else (f'{p:.2f}'.replace('.', ',') if p % 1 else str(int(p))) + ' RON'


def card_consumabil(c, rad='', titlu='h3'):
    optiuni = ''.join(f'<option value="{e(v)}" data-pret="{"" if p is None else p}">{e(v)}</option>' for v, p in c['variante'].items())
    preturi = ''.join(f'<li>{e(v)}: {pret_ro(p)}</li>' for v, p in c['variante'].items())
    return f'''<li class="consumabil" data-cons="{c['id']}"{'' if rad else f' id="{c["id"]}"'}>
<div class="poza"><img src="{rad}foto/consumabile/{c['id']}.jpg" alt="" width="200" height="200" loading="lazy"></div>
<{titlu}><a href="{rad}consumabile/{c['id']}.html">{e(c['nume'])}</a></{titlu}><p class="mic">{e(c['text'])}</p>
<noscript><ul>{preturi}</ul></noscript>
<div class="doar-js alege"><label><span class="ascuns">Variantă: {e(c['nume'])}</span><select>{optiuni}</select></label>
<p class="pret-c" role="status"></p><button type="button" class="btn" aria-label="Adaugă în listă: {e(c['nume'])}">Adaugă în listă</button></div>
</li>'''


def galerie_consumabil(c):
    """Fotografia întreagă și trei detalii: foto/consumabile/mari/{id}.jpg, {id}-2.jpg, {id}-3.jpg, {id}-4.jpg."""
    texte = [''] + c['detalii']
    fisier = lambda i: f'../foto/consumabile/mari/{c["id"]}{f"-{i}" if i > 1 else ""}.jpg'
    mini = ''.join(f'<a href="#foto-{i}" aria-label="Fotografia {i} din {len(texte)}"' + daca(i == 1, 'aria-current="true"') + f'><img src="{fisier(i)}" alt="" width="800" height="800"></a>' for i, _ in enumerate(texte, 1))
    mare = '\n'.join(f'<img id="foto-{i}" src="{fisier(i)}" alt="{e(c["nume"] + (": " + mic(t) if t else ""))}" width="1000" height="1000"' + daca(i > 1, 'class="detaliu" loading="lazy"') + '>' for i, t in enumerate(texte, 1))
    return f'<div class="galerie">\n<div class="mini">{mini}</div>\n<div class="mare" tabindex="0" role="group" aria-label="Fotografii">\n{mare}\n</div></div>'


def fisa_consumabil(c, utilaje, categorii):
    variante = ''.join(f'<label><input type="radio" name="varianta" value="{e(v)}" data-pret="{"" if p is None else p}"' + daca(i == 0, 'checked') + f'><span>{e(v)}<small>{pret_ro(p)}</small></span></label>' for i, (v, p) in enumerate(c['variante'].items()))
    potrivite = ''.join(f'<li><a href="../utilaje/{u["id"]}.html"><img src="../foto/{u["id"]}.jpg" alt="" width="600" height="600" loading="lazy">{e(titlu(u))}</a></li>' for l in categorii.values() for u in l if u['id'] in c['pentru'])
    asemanatoare = '\n'.join(card_consumabil(x, '../') for x in CONSUMABILE if x['grup'] == c['grup'] and x is not c)
    avertisment = '<p class="nota">Secțiune în pregătire: produsul este un exemplu, iar imaginile sunt ilustrative, unele generate cu AI.</p>' if CONSUMABILE_PROVIZORII else ''
    main = f'''<main id="continut" class="lat" tabindex="-1">
<nav class="fir" aria-label="Unde ești"><a href="../index.html">Acasă</a> / <a href="../consumabile.html">Consumabile</a> / <a href="../consumabile.html#{slug(c['grup'])}">{e(c['grup'])}</a></nav>
<article class="fisa consumabila" data-cons="{c['id']}">
{galerie_consumabil(c)}
<div class="detalii">
<h1>{e(c['nume'])}</h1>
<p class="scurt">{e(c['text'])}</p>
{avertisment}
<fieldset class="linie variante"><legend>Alege varianta</legend><div>{variante}</div></fieldset>
<div class="linie doar-js"><label for="bucati">Câte bucăți?</label><div class="pas"><button type="button" data-pas="-1" aria-label="O bucată mai puțin">−</button><input type="number" id="bucati" min="1" max="99" inputmode="numeric" value="1"><button type="button" data-pas="1" aria-label="O bucată în plus">+</button></div></div>
<div class="bara-total doar-js"><p aria-live="polite"><span id="pt"></span> <b id="suma"></b><small>Confirmăm noi prețul și stocul.</small></p>
<button class="btn" id="adauga" type="button">Adaugă în listă</button></div>
<p class="sau" id="in-lista" hidden><span></span> <a href="../index.html#lista">Vezi lista mea</a></p>
<p class="sau">Preferi să vorbim? Sună la {SUNA}.</p>
</div>
</article>
<div class="sectiuni">
<details open><summary><h2>Bine de știut</h2></summary><div class="coloane"><div>{lista(c['sfaturi'])}</div></div></details>
<details open><summary><h2>Pentru ce utilaje</h2></summary><ul class="potrivite">{potrivite}</ul></details>
<details open><summary><h2>Produse asemănătoare</h2></summary><ul class="grila consumabile">{asemanatoare}</ul></details>
</div>
</main>'''
    mesaj = '?text=' + quote(f'Bună ziua! Mă interesează: {c["nume"]}.')
    return cadru('../', f'{c["nume"]} | Alba Utilaje, Alba Iulia', f'{c["nume"]}, în Alba Iulia. {c["text"]}', main, categorii, 'Consumabile', mesaj)


NOTA_CONSUMABILE = 'Prețurile sunt orientative. Îți confirmăm noi prețul și stocul.'


def pagina_consumabile(categorii):
    grupuri = {}
    for c in CONSUMABILE:
        grupuri.setdefault(c['grup'], []).append(c)
    avertisment = '<p class="provizoriu"><strong>Secțiune în pregătire.</strong> Produsele de mai jos sunt exemple, iar imaginile sunt ilustrative, unele generate cu AI.</p>\n' if CONSUMABILE_PROVIZORII else ''
    sectiuni = '\n'.join(f'<section id="{slug(g)}"><h2>{e(g)}</h2><ul class="grila consumabile">\n' + '\n'.join(card_consumabil(c) for c in l) + '\n</ul></section>' for g, l in grupuri.items())
    continut = f'''<main class="lat text-larg" id="continut">
<h1>Consumabile pentru utilaje</h1>
<p class="intro">Burghie, discuri, dălți, uleiuri și protecție, potrivite cu utilajele noastre. {NOTA_CONSUMABILE}</p>
{avertisment}{sectiuni}
</main>'''
    return cadru('./', 'Consumabile pentru utilaje | Alba Utilaje', 'Consumabile pentru scule și utilaje în Alba Iulia: burghie, dălți, discuri, electrozi, uleiuri și protecție.', continut, categorii, 'Consumabile')


# False: butonul „Contul meu” apare numai la cine este deja intrat în cont (pentru probe)
CONT_LA_VEDERE = True


def cadru(rad, titlu_pagina, descriere, continut, categorii, activ='', mesaj='', dupa=''):
    """Antetul, meniul și subsolul, la fel pe toate paginile. rad: calea până la index ('' sau '../')."""
    acasa = rad + 'index.html' if rad else ''
    buton = f'''    <a class="cont-btn{"" if CONT_LA_VEDERE else " doar-intrat"}" href="{rad}cont.html" aria-label="Contul meu"><i><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-4 4-6 8-6s7.200 2 8 6"/></svg></i><span>Contul meu</span></a>
'''
    return f'''<!doctype html>
<html lang="ro" class="fara-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(titlu_pagina)}</title>
<meta name="description" content="{e(descriere)}">
<link rel="icon" href="{rad}foto/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{rad}foto/icon.png">
<script>document.documentElement.className = 'js'</script>
<link rel="stylesheet" href="{rad}css/stil.css">
</head>
<body data-rad="{rad}"{' data-exemple' if CONSUMABILE_PROVIZORII else ''}>
<a class="salt" href="#{'continut' if rad else 'utilaje'}">Sari la conținut</a>
<header>
  <div class="bara"><div class="lat bara-in">
    <a class="logo" href="{acasa or '#acasa'}" aria-label="Pagina principală"><picture><source media="(max-width:700px)" srcset="{rad}foto/logo-mic.svg"><img src="{rad}foto/logo.svg" alt="Alba Utilaje, închirieri pentru construcții" width="451" height="100"></picture></a>
    <form id="cauta" class="cauta" role="search">
      <input id="q" type="search" placeholder="Ce utilaj cauți?" aria-label="Caută un utilaj" autocomplete="off">
      <button aria-label="Caută"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/></svg></button>
    </form>
    <a class="tel" href="tel:+{TEL}" aria-label="Sună: {TEL_TEXT}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.600 3.500h3l1.500 4.300-2 1.700a12.500 12.500 0 0 0 5.400 5.400l1.700-2 4.300 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.600 5.700a2 2 0 0 1 2-2.200z"/></svg><span>{TEL_TEXT}</span></a>
{buton}    <a class="lista-btn" href="{acasa}#lista" title="Lista mea"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 4h2.700l2.600 11.200h10l2.200-8H6.200"/><circle cx="9" cy="19.300" r="1.300"/><circle cx="16.800" cy="19.300" r="1.300"/></svg><span class="ascuns">Lista mea</span> <b id="nr">0</b></a>
  </div></div>
  <nav class="meniu" aria-label="Categorii"><ul class="lat">
{meniu(categorii, rad, acasa, activ)}
</ul></nav>
  <div class="info"><div class="lat"><span>Luni–Vineri 08:00–20:00</span><span>Strada 9 Mai nr. 3, Alba Iulia</span></div></div>
</header>
{continut}
{dupa}
<footer><div class="lat subsol">
  <div><h2>Utilaje</h2><ul>{''.join(f'<li><a href="{acasa}#{slug(c)}">{e(c)}</a></li>' for c in categorii)}</ul></div>
  <div><h2>Informații</h2><ul><li><a href="{acasa}#cum">Cum închiriezi</a></li><li><a href="{acasa}#intrebari">Întrebări frecvente</a></li><li><a href="{acasa}#recenzii">Recenzii</a></li><li><a href="{rad}consumabile.html">Consumabile</a></li><li class="doar-js"><a href="{acasa}#lista">Lista mea</a></li>{f'<li><a href="{rad}cont.html">Contul meu</a></li>' if CONT_LA_VEDERE else ''}<li><a href="{rad}confidentialitate.html">Confidențialitate</a></li></ul></div>
  <div><h2>Contact</h2><ul><li>{SUNA}</li><li>Strada 9 Mai nr. 3, Alba Iulia, 510033</li><li><a href="{HARTA}" target="_blank" rel="noopener">Vezi pe hartă</a></li></ul></div>
  <div><h2>Program</h2><ul><li>Luni–Vineri: 08:00–20:00</li><li>Weekend: închis</li></ul></div>
</div><div class="drepturi"><div class="lat">© Alba Utilaje, Alba Iulia. Imaginile cu utilajele în lucru și cu consumabilele sunt ilustrative, generate sau editate cu AI.</div></div></footer>
<a class="ajutor" href="https://wa.me/{TEL}{mesaj}" target="_blank" rel="noopener" aria-label="Scrie-ne pe WhatsApp" title="Scrie-ne pe WhatsApp">{WHATSAPP}</a>
<div id="anunt" role="status" aria-live="polite"></div>
<script src="{rad}js/catalog.js"></script>
<script src="{rad}js/site.js"></script>
</body>
</html>
'''


def card(u, vedeta=False):
    marca = daca(u['marca'], f'data-marca="{e(u["marca"])}"')
    model = f'<br>{e(u["model"])}' if u['model'] else ''
    # „in_lucru” din utilaje.json: fotografia care apare când mouse-ul trece peste utilaj
    lucru = f'<img class="lucru" src="foto/lucru/{u["in_lucru"]["foto"]}" alt="" width="600" height="600" loading="lazy">' if u.get('in_lucru') else ''
    return f'''<li class="card{' vedeta' if vedeta else ''}" {'data-' if vedeta else ''}id="{u['id']}"{marca} {tarife(u)}>
<div class="poza"><img src="foto/{u['id']}.jpg" alt="" width="600" height="600" loading="lazy">{lucru}</div>
<h3><a href="utilaje/{u['id']}.html">{e(u['nume'])}{model}</a></h3>
<div class="jos"><div><div class="mic">Tarif</div><div class="pret">{u['tarife']['zi']} <small>RON/zi</small></div></div></div>
</li>'''


def prima_pagina(utilaje, avantaj):
    """Anunțurile și produsele vedetă din acasa.json. Prețurile din anunțuri vin din utilaje.json."""
    a, dupa_id = json.loads((AICI / 'acasa.json').read_text(encoding='utf-8')), {u['id']: u for u in utilaje}

    def anunt(x):
        u = dupa_id.get(x.get('utilaj'))
        link = f'utilaje/{u["id"]}.html' if u else x['link']
        afara = ''
        if link == 'whatsapp':
            link, afara = f'https://wa.me/{TEL}', ' target="_blank" rel="noopener"'
        poza = f'<img src="foto/{x["imagine"]}" alt="" width="800" height="800">' if x.get('imagine') else ''
        pret = f'<span class="de-la">{u["tarife"]["zi"]} RON/zi</span>' if u else ''
        return f'<li class="{x["fel"]}"><a href="{link}"{afara}>{poza}<span class="spus">{pret}<strong>{e(x["titlu"].format(avantaj=avantaj))}</strong><span>{e(x["text"])}</span></span></a></li>'

    def recenzie(r):
        text = f'<p>{e(r["text"])}</p>' if r['text'] else ''
        return (f'<li><div class="cine"><span class="initiala" aria-hidden="true">{e(r["nume"][0].upper())}</span><div><b>{e(r["nume"])}</b><small>{e(r["data"])}</small></div></div>'
                f'<div class="stele" role="img" aria-label="{r["stele"]} din 5 stele">{"★" * r["stele"]}<i>{"★" * (5 - r["stele"])}</i></div>{text}<small>Recenzie de pe Google</small></li>')

    vedete = '\n'.join(card(dupa_id[i], True) for i in a['vedete'])
    sus = f'''<div id="acasa">
<div class="lat deschidere">
<h1>Închirieri scule și utilaje în Alba Iulia</h1>
<p class="intro">Ai utilajul potrivit pentru lucrarea ta și plătești doar cât îl folosești.</p>
<ul class="anunturi">
{chr(10).join(map(anunt, a['anunturi']))}
</ul>
</div>
<section class="gri vedete"><div class="lat">
<div class="cap"><h2>Produse vedetă</h2><div class="doar-js sageti"><button type="button" data-rand="-1" aria-label="Înapoi">‹</button><button type="button" data-rand="1" aria-label="Înainte">›</button></div></div>
<ul class="rand" tabindex="0" aria-label="Produse vedetă">
{vedete}
</ul>
<p class="toate"><a class="btn" href="#utilaje">Vezi toate utilajele</a></p>
</div></section>
<section class="lat pe-prima" aria-labelledby="consumabile"><div class="cap"><h2 id="consumabile">Consumabile pentru utilaje</h2><a class="btn" href="consumabile.html">Vezi toate</a></div>
<ul>{''.join(f'<li><a href="consumabile/{c["id"]}.html"><img src="foto/consumabile/{c["id"]}.jpg" alt="" width="200" height="200" loading="lazy">{e(c["nume"])}</a></li>' for c in CONSUMABILE if c['id'] in a['consumabile'])}</ul></section>
<script type="application/json" id="date-consumabile">{json.dumps({c['id']: [c['nume'], c['variante']] for c in CONSUMABILE}, ensure_ascii=False).replace('<', chr(92) + 'u003c')}</script>
<section class="lat aplicatie" aria-labelledby="aplicatie">
<div class="spune"><h2 id="aplicatie"><small>În curând</small>Aplicația Alba Utilaje</h2><p>Utilajele potrivite, direct pe telefonul tău.</p><p class="sisteme"><span>Android</span><span>iPhone</span></p></div>
<div class="mana"><img src="foto/aplicatie.webp" alt="Site-ul Alba Utilaje pe un telefon ținut de o mână cu mănușă de lucru" width="900" height="1236" loading="lazy"></div>
</section>
</div>'''
    # Numai recenzii adevărate, de la clienți. Cât timp nu sunt, rămâne doar invitația.
    sageti = '<div class="doar-js sageti"><button type="button" data-rand="-1" aria-label="Recenziile dinainte">‹</button><button type="button" data-rand="1" aria-label="Recenziile următoare">›</button></div>'
    lista_recenzii = f'<ul class="rand parerile" tabindex="0" aria-label="Recenzii">\n{chr(10).join(map(recenzie, a["recenzii"]))}\n</ul>\n{sageti}' if a['recenzii'] else '<p>Părerea ta îi ajută pe ceilalți să aleagă.</p>'
    jos = f'''<section id="recenzii"><div class="lat">
<h2>Ce spun clienții noștri</h2>
{lista_recenzii}
<p class="toate"><a class="btn negru" href="{HARTA}" target="_blank" rel="noopener">{'Vezi recenziile pe Google' if a['recenzii'] else 'Lasă o recenzie pe Google'}</a></p>
</div></section>'''
    return sus, jos


def index(utilaje, categorii):
    def sectiune(c):
        carduri = '\n'.join(card(u) for u in categorii[c])
        return f'<section class="categorie" id="{slug(c)}">\n<h2>{e(c)}</h2>\n<ul class="grila">\n{carduri}\n</ul>\n</section>'
    sectiuni = '\n\n'.join(map(sectiune, categorii))
    main = f'''<main id="utilaje" class="lat" tabindex="-1">
<h1>Închirieri scule și utilaje în Alba Iulia</h1>
<p class="intro">Utilaje pentru construcții, renovări și grădină, cu tarif pe oră, zi, săptămână sau lună.</p>

{sectiuni}
</main>'''
    # Textele care depind de prețuri se schimbă singure odată cu ele
    fara_ora = ', '.join(e(titlu(u)) for u in utilaje if 'ora' not in u['tarife'])
    minim = f'Aproape toate utilajele se pot închiria și cu ora. De la o zi în sus: {fara_ora}.' if fara_ora else 'Toate utilajele se pot închiria și cu ora.'
    # js/catalog.js reface răspunsul când tarifele se schimbă din aplicație
    prima = f" data-fara-ora='{e(json.dumps({u['id']: titlu(u) for u in utilaje if 'ora' not in u['tarife']}, ensure_ascii=False))}'"
    cinci_zile = all(u['tarife'].get('saptamana', 0) <= 5 * u['tarife']['zi'] for u in utilaje)
    avantaj = 'O săptămână costă cel mult cât 5 zile' if cinci_zile else 'Cu cât închiriezi mai mult, cu atât plătești mai puțin pe zi'
    sus, jos = prima_pagina(utilaje, avantaj)
    main = sus + '\n' + main
    dupa = f'''
<section class="gri" id="cum"><div class="lat">
  <h2>Cum închiriezi</h2>
  <ol class="pasi">
    <li><h3>Alegi</h3><p>Găsești utilajul potrivit și îl adaugi în listă.</p></li>
    <li><h3>Trimiți lista</h3><p>Alegi data și numărul de zile, apoi ne scrii sau ne suni.</p></li>
    <li><h3>Confirmăm</h3><p>Îți confirmăm disponibilitatea și prețul final.</p></li>
    <li><h3>Lucrezi și returnezi</h3><p>Aduci utilajul înapoi când ai terminat.</p></li>
  </ol>
  <div class="banda"><strong>{avantaj}</strong><p>Pentru lucrări mai lungi, tariful pe săptămână sau pe lună este mai avantajos. Calculăm automat varianta cea mai ieftină.</p></div>
</div></section>

<section class="lat intrebari" id="intrebari">
  <h2>Întrebări frecvente</h2>
{intrebari(minim, prima)}
</section>

{jos}
'''
    return cadru('', 'Alba Utilaje | Închirieri scule și utilaje în Alba Iulia', 'Alba Utilaje: închiriere de scule și utilaje pentru construcții în Alba Iulia: ciocane demolatoare, compactoare, generatoare, betoniere. Prețuri pe oră, zi, săptămână și lună.', main, categorii, dupa=dupa)


def galerie(u):
    """Miniaturile (numai dacă sunt mai multe fotografii) și fotografiile mari."""
    mare, mini = [], []
    for i, (fisier, detaliu) in enumerate(u['foto'], 1):
        alt = titlu(u) + (f': {mic(detaliu)}' if detaliu else '')
        mare.append(f'<img id="foto-{i}" src="../foto/{fisier}" alt="{e(alt)}" width="1000" height="1000"' + daca(i > 1, 'class="detaliu" loading="lazy"') + '>')
        mini.append(f'<a href="#foto-{i}" aria-label="Fotografia {i} din {len(u["foto"])}"' + daca(i == 1, 'aria-current="true"') + f'><img src="../foto/{fisier}" alt="" width="1000" height="1000"></a>')
    mare = '\n'.join(mare)
    if len(mini) == 1:
        return f'<div class="galerie una">\n<div class="mare">\n{mare}\n</div></div>'
    return f'<div class="galerie">\n<div class="mini">{"".join(mini)}</div>\n<div class="mare" tabindex="0" role="group" aria-label="Fotografii">\n{mare}\n</div></div>'


def optiuni(u):
    """Consumabilele potrivite cu utilajul, cu comutator, preț și bucăți (vezi optiuni() din js/site.js)."""
    grupuri = {}
    for c in CONSUMABILE:
        if u['id'] in c['pentru']:
            grupuri.setdefault(c['grup'], []).extend((c, v, p) for v, p in c['variante'].items())
    if not grupuri:
        return ''

    def rand(c, v, p):
        nume = e(f"{c['nume']}, {v}")
        return f'''<li data-cons="{c['id']}" data-v="{e(v)}" data-pret="{'' if p is None else p}"><input class="comutator doar-js" type="checkbox" role="switch" aria-label="{nume}"><img src="../foto/consumabile/{c['id']}.jpg" alt="" width="200" height="200" loading="lazy"><a href="../consumabile/{c['id']}.html">{e(c['nume'])}<small>{e(v)}</small></a><b>{pret_ro(p)}</b><input class="cate doar-js" type="number" min="0" max="99" inputmode="numeric" value="0" aria-label="Bucăți: {nume}"></li>'''

    randuri = '\n'.join(f'<h3>{e(g)}</h3><ul>\n' + '\n'.join(rand(*x) for x in l) + '\n</ul>' for g, l in grupuri.items())
    return f'''<div class="linie optiuni" id="consumabile"><h2>Adaugă consumabile potrivite</h2>
<p class="nota">{'Exemple, secțiune în pregătire. ' if CONSUMABILE_PROVIZORII else ''}Se cumpără, nu se închiriază. {NOTA_CONSUMABILE}</p>
{randuri}</div>
'''


def fisa(u, categorii):
    t, nume, cat = u['tarife'], titlu(u), u['categorie']
    model = f" <span>{e(u['model'])}</span>" if u['model'] else ''
    date = list(u['date'].items())
    model_foto = u.get('model_din_foto', '')
    din_foto = f'Date pentru modelul din fotografie: {e(model_foto)}.'

    esential = date[:4] + [tuple(u['folosire']), ('Echipament de protecție', u['protectie'])]
    pe_scurt = ''.join(f'<li><b>{e(a)}:</b> {e(b)}</li>' for a, b in esential)
    if model_foto:
        pe_scurt += f'<li class="mic">{din_foto}</li>'

    bula = ''
    if 'saptamana' in t:
        economie = round(100 * (1 - t['saptamana'] / (7 * t['zi'])))
        if economie > 0:
            bula = f'\n<p class="bula">La o săptămână <strong>−{economie}%</strong> față de tariful pe zi</p>'
    alte = ''.join(f'<tr><th scope="row">{n}</th><td>{ron(t[k])}</td></tr>' for k, n in PERIOADE if k in t)

    tehnice = ''
    if date:
        tehnice += '<dl class="date">' + ''.join(f'<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>' for a, b in date) + '</dl>'
    if model_foto:
        tehnice += f'<p class="nota">{din_foto}</p>'
    if not u['date_complete']:
        tehnice += f'<p class="nota">Pentru {"alte " if date else ""}date tehnice, sună-ne la {SUNA}.</p>'
    minim = f'O oră, la {ron(t["ora"])}.' if 'ora' in t else 'O zi.'
    main = f'''<main id="continut" class="lat" tabindex="-1">
<nav class="fir" aria-label="Unde ești"><a href="../index.html">Acasă</a> / <a href="../index.html#{slug(cat)}">{e(cat)}</a></nav>
<article class="fisa" data-id="{u['id']}" {tarife(u)}>
{galerie(u)}
<div class="detalii">
<h1>Închiriere {e(mic(u['nume']))}{model}</h1>
<p class="scurt">{e(u['scurt'])}</p>
<a class="btn deschis" id="detaliata" href="#descriere">Descriere detaliată</a>
<p class="in-cat"><a href="../index.html#{slug(cat)}">{e(cat)}</a></p>
<div class="linie doua"><ul class="pe-scurt">{pe_scurt}</ul>{bula}</div>
<div class="linie doua"><p class="tarif">Tarif <strong>{t['zi']} RON/zi</strong></p>
<table class="alte-tarife">{alte}</table></div>
<div class="linie doar-js"><h2>Alege perioada de închiriere</h2><div id="perioada"></div></div>
{optiuni(u)}<div class="bara-total doar-js"><p><span id="pt"></span> <b id="suma"></b><small id="din-ce"></small><small>Estimare. Confirmăm noi prețul final.</small></p>
<button class="btn" id="inchiriaza" type="button">Închiriază</button></div>
<p class="sau">Preferi să vorbim? Sună la {SUNA}.</p>
</div>
</article>
<div class="sectiuni">
<details id="descriere" open><summary><h2>Descriere</h2></summary><div class="coloane">
<div>{''.join(f'<p>{e(p)}</p>' for p in u['descriere'])}</div>
<div><h3>Potrivit pentru</h3>{lista(u['potrivit'])}</div>
<div><h3>Bine de știut</h3>{lista(u['sfaturi'])}</div></div></details>
<details id="date" open><summary><h2>Date tehnice</h2></summary>{tehnice}</details>
<details class="cu-intrebari"><summary><h2>Întrebări frecvente</h2></summary>
{intrebari(minim)}</details>
</div>
</main>'''
    mesaj = '?text=' + quote(f'Bună ziua! Mă interesează: {nume}.')
    return cadru('../', f'Închiriere {mic(nume)} | Alba Utilaje, Alba Iulia', f"{u['scurt']} Închiriere în Alba Iulia, {t['zi']} RON pe zi.", main, categorii, cat, mesaj)


def cont(categorii):
    """Pagina cu cont nou și intrare în cont. Partea vie este în sursa/cont.js."""
    def camp(eticheta, nume, fel, completare, extra='', ajutor=''):
        mic = f'<small>{ajutor}</small>' if ajutor else ''
        ochi = '<button type="button" class="ochi" data-ochi>Arată</button>' if fel == 'password' else ''
        return f'<label>{eticheta}<span class="cutie"><input name="{nume}" type="{fel}" autocomplete="{completare}" required{extra}>{ochi}</span>{mic}</label>'

    email = camp('E-mail', 'email', 'email', 'email', ' maxlength="200"')
    continut = f'''<main class="lat cont" id="continut">
<noscript><p>Pentru cont este nevoie de JavaScript. Ne poți suna la {SUNA}.</p></noscript>
<div class="cont-pagina doar-js">
<nav class="cont-meniu" aria-label="Contul meu" data-vedere="contul comenzi facturi date acces" hidden>
<a href="#contul">Acasă</a><b>Închirieri</b><a href="#comenzi">Comenzile mele</a><a href="#facturi">Facturile mele</a><b>Cont</b><a href="#date">Datele mele</a><a href="#acces">Date de acces</a><a href="admin.html" id="firma" hidden>Comenzile firmei</a>
</nav>
<div class="cont-cutie">
<h1 data-vedere="creeaza" data-titlu="creeaza">Creează cont</h1>
<h1 data-vedere="intra" data-titlu="intra" hidden>Intră în cont</h1>
<h1 data-vedere="parola" data-titlu="parola" hidden>Ai uitat parola?</h1>
<h1 data-vedere="contul" data-titlu="contul" hidden>Contul meu</h1>
<h1 data-vedere="comenzi" data-titlu="comenzi" hidden>Comenzile mele</h1>
<h1 data-vedere="facturi" data-titlu="facturi" hidden>Facturile mele</h1>
<h1 data-vedere="date" data-titlu="date" hidden>Datele mele</h1>
<h1 data-vedere="acces" data-titlu="acces" hidden>Date de acces</h1>
<nav class="file" aria-label="Cont" data-vedere="creeaza intra"><a href="#creeaza" aria-current="page">Cont nou</a><a href="#intra">Am deja cont</a></nav>
<p id="in-curand" hidden>Conturile se deschid în curând. Până atunci, poți închiria prin telefon sau WhatsApp.</p>
<p id="mesaj" role="status" aria-live="polite"></p>
<fieldset id="campuri" disabled>
<div data-vedere="creeaza intra">
<button type="button" class="google" id="google"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590A14.500 14.500 0 0 1 9.770 24c0-1.600.270-3.140.760-4.590l-7.980-6.190A23.990 23.990 0 0 0 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>Continuă cu Google</button>
<p class="acord">Când îți faci cont sau intri cu Google, datele tale se folosesc așa cum scrie în <a href="confidentialitate.html">Politica de confidențialitate</a>.</p>
<p class="sau"><span>sau cu e-mail</span></p>
</div>
<form id="f-creeaza" data-vedere="creeaza">
{camp('Nume și prenume', 'nume', 'text', 'name', ' maxlength="100"')}
{email}
{camp('Parolă', 'parola', 'password', 'new-password', ' minlength="8" maxlength="200"', 'Cel puțin 8 caractere')}
<button class="btn">Creează contul</button>
</form>
<form id="f-intra" data-vedere="intra" hidden>
{email}
{camp('Parolă', 'parola', 'password', 'current-password', ' maxlength="200"')}
<button class="btn">Intră în cont</button>
<p><a href="#parola">Ai uitat parola?</a></p>
</form>
<form id="f-parola" data-vedere="parola" hidden>
<p>Scrie adresa de e-mail și îți trimitem un mesaj ca să alegi o parolă nouă.</p>
{email}
<button class="btn">Trimite</button>
<p><a href="#intra">Înapoi</a></p>
</form>
<div data-vedere="contul" hidden>
<p class="salut">Bună, <b id="cine"></b></p>
<p id="neconfirmat">E-mailul nu este încă confirmat. <button type="button" class="link" id="retrimite">Trimite din nou mesajul</button></p>
<p>De aici îți vezi comenzile, facturile și datele tale.</p>
<p class="butoane"><a class="btn" href="#comenzi">Comenzile mele</a> <button type="button" class="btn negru" id="iesi">Ieși din cont</button></p>
<p><a href="index.html#intrebari">Întrebări frecvente</a></p>
</div>
<div data-vedere="comenzi" hidden>
<label class="perioada-c">Arată<select id="perioada"></select></label>
<p id="stare-comenzi" role="status"></p>
<ul class="comenzi" id="comenzi"></ul>
<p><a href="#facturi">Vezi facturile mele</a></p>
</div>
<div data-vedere="facturi" hidden>
<p class="gol">Încă nu ai facturi. Când vei avea, le vei putea descărca de aici.</p>
</div>
<form id="f-date" data-vedere="date" hidden>
<label>Nume și prenume<span class="cutie"><input name="nume" type="text" autocomplete="name" required maxlength="100"></span></label>
<label>Telefon<span class="cutie"><input name="telefon" type="tel" autocomplete="tel" maxlength="30"></span></label>
<button class="btn">Salvează</button>
</form>
<div data-vedere="acces" hidden>
<h2>E-mail</h2><p id="adresa"></p>
<h2>Parolă</h2><p id="cu-google">Intri în cont cu Google, deci nu ai nevoie de parolă aici.</p>
<p><button type="button" class="btn" id="schimba">Schimbă parola</button></p>
</div>
</fieldset>
</div>
</div>
</main>'''
    pagina = cadru('./', 'Creează cont | Alba Utilaje', 'Creează un cont sau intră în contul tău la Alba Utilaje, Alba Iulia.', continut, categorii)
    if not CONT_LA_VEDERE:
        pagina = pagina.replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"')
    return pagina.replace('<script src="./js/site.js"></script>', '<script src="./js/site.js"></script>\n<script src="./js/firebase.js"></script>\n<script src="./js/cont.js"></script>')


def admin(categorii):
    """Pagina firmei cu toate comenzile. Partea vie este în sursa/admin.js; accesul îl dau regulile bazei de date."""
    stari = ''.join(f'<button type="button" data-stare="{s}" aria-pressed="false">{n} <b>0</b></button>' for s, n in
                    (('trimisa', 'Noi'), ('confirmata', 'Confirmate'), ('finalizata', 'Finalizate'), ('anulata', 'Anulate'), ('', 'Toate')))
    optiuni = ''.join(f'<optgroup label="{e(c)}">' + ''.join(f'<option value="{u["id"]}" {tarife(u)}>{e(titlu(u))}</option>' for u in l) + '</optgroup>' for c, l in categorii.items())
    continut = f'''<main class="lat cont admin" id="continut">
<h1>Comenzile firmei</h1>
<p data-admin="afara" hidden>Mai întâi <a href="cont.html#intra">intră în cont</a>.</p>
<div data-admin="nu" hidden><p>Acest cont nu are acces la comenzile firmei.</p><p>ID-ul contului: <code id="idul"></code></p></div>
<div data-admin="da" hidden>
<div class="unelte"><label class="perioada-c">Arată<select id="perioada"></select></label>
<label>Caută<input id="cauta-c" type="search" placeholder="Nume, telefon sau număr" autocomplete="off"></label>
<button type="button" class="btn negru" id="din-nou">Actualizează</button></div>
<details class="ocupate" id="adauga"><summary>Adaugă o închiriere</summary>
<form id="f-adauga"><p>Pentru clienții care sună sau vin la sediu. Zilele se ocupă imediat și pe site.</p>
<div class="unelte"><label>Utilaj<select name="utilaj" required><option value="">Alege</option>{optiuni}</select></label>
<label>Data de început<input name="data" type="date" required></label>
<label>Număr de zile<input name="zile" type="number" min="1" max="365" value="1" inputmode="numeric" required></label>
<label>Nume client<input name="nume" required maxlength="200" autocomplete="off"></label>
<label>Telefon<input name="telefon" type="tel" maxlength="30" autocomplete="off"></label>
<button class="btn">Salvează</button></div><p id="stare-adauga" role="status"></p></form></details>
<details class="ocupate"><summary>Utilaje închiriate (<span id="nr-ocupate">0</span>)</summary><ul id="ocupate"></ul></details>
<div class="stari" id="stari" role="group" aria-label="Starea comenzii">{stari}</div>
<p id="stare-comenzi" role="status"></p>
<ul class="comenzi" id="comenzi"></ul>
</div>
</main>'''
    pagina = cadru('./', 'Comenzile firmei | Alba Utilaje', 'Pagina firmei.', continut, categorii)
    return (pagina.replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"')
            .replace('<script src="./js/site.js"></script>', '<script src="./js/site.js"></script>\n<script src="./js/firebase.js"></script>\n<script src="./js/admin.js"></script>'))


def confidentialitate(categorii):
    """Politica de confidențialitate. De verificat cu un jurist înainte de lansare."""
    avertisment = '<p class="provizoriu"><strong>Text provizoriu.</strong> Denumirea firmei și CUI-ul de mai jos nu sunt încă cele definitive.</p>\n' if FIRMA_PROVIZORIE else ''
    continut = f'''<main class="lat text" id="continut">
<h1>Politica de confidențialitate</h1>
{avertisment}<p>Aici găsești ce date folosim, de ce și ce drepturi ai. Actualizată la 2 ianuarie 2027.</p>
<h2>Cine suntem</h2>
<p>{e(FIRMA)}, CUI {CUI}{' (provizoriu)' if FIRMA_PROVIZORIE else ''}, Strada 9 Mai nr. 3, Alba Iulia, 510033. Telefon: {SUNA}. Noi răspundem de datele tale.</p>
<h2>Ce date folosim și de ce</h2>
<ul>
<li><strong>Contul tău:</strong> numele, adresa de e-mail și, dacă îl scrii, telefonul. Ne trebuie ca să intri în cont și să te putem contacta.</li>
<li><strong>Parola:</strong> o păstrează Google Firebase în formă protejată. Noi nu o vedem.</li>
<li><strong>Intrarea cu Google:</strong> primim de la Google numele, adresa de e-mail și, dacă ai, poza de profil. Nu primim parola ta Google.</li>
<li><strong>Comenzile:</strong> utilajele, perioada, prețul estimat, telefonul și starea comenzii. Ne trebuie ca să pregătim închirierea.</li>
<li><strong>Contractul de închiriere:</strong> numele, adresa, datele din actul de identitate și CNP-ul, utilajele, prețul și garanția. Le cerem la predare și le păstrăm pe calculatorul firmei, criptate, nu pe site.</li>
<li><strong>Mesajele și apelurile:</strong> ce ne scrii pe WhatsApp sau ne spui la telefon, ca să îți răspundem.</li>
</ul>
<p>Folosim aceste date ca să facem ce ne-ai cerut: contul, comanda și contractul de închiriere. Unele acte, cum sunt facturile, trebuie păstrate prin lege. Nu vindem datele și nu le folosim pentru reclame.</p>
<p>Poți închiria și fără cont, prin telefon sau WhatsApp.</p>
<h2>Cine ne mai ajută</h2>
<ul>
<li><strong>Google Firebase</strong> ține conturile și comenzile. Comenzile și telefonul se păstrează în Uniunea Europeană. Datele de autentificare pot fi prelucrate și în Statele Unite, cu garanțiile cerute de lege.</li>
<li><strong>GitHub</strong> găzduiește paginile site-ului și poate înregistra adresa IP a vizitatorilor, pentru securitate.</li>
<li><strong>WhatsApp</strong> primește mesajul tău numai dacă alegi să ni-l trimiți pe acolo.</li>
</ul>
<h2>Ce rămâne în telefonul sau calculatorul tău</h2>
<p>Site-ul păstrează în browser lista ta de utilaje, prețurile la zi și, dacă ai cont, faptul că ești intrat și comenzile care așteaptă să fie salvate. Sunt necesare ca site-ul să funcționeze. Nu folosim cookie-uri de reclamă sau de statistică.</p>
<h2>Cât timp păstrăm datele</h2>
<p>Datele contului și comenzile rămân cât timp ai cont. Dacă ne ceri să îl ștergem, le ștergem, în afară de cele pe care legea ne obligă să le păstrăm, cum sunt facturile.</p>
<h2>Drepturile tale</h2>
<p>Poți cere să vezi datele tale, să le corectezi, să le ștergem, să le folosim mai puțin sau să ți le dăm într-un fișier. Te poți și opune folosirii lor. Numele și telefonul le schimbi singur, în contul tău. Pentru restul, sună-ne la {SUNA}. Îți răspundem în cel mult o lună.</p>
<p>Dacă nu ești mulțumit, te poți plânge la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal: <a href="https://www.dataprotection.ro" target="_blank" rel="noopener">dataprotection.ro</a>.</p>
</main>'''
    return cadru('./', 'Politica de confidențialitate | Alba Utilaje', 'Ce date folosește Alba Utilaje, de ce și ce drepturi ai.', continut, categorii).replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"' if FIRMA_PROVIZORIE else '<meta name="description"')


def pagina_noua(fel, categorii):
    """Pagina goală a utilajelor și consumabilelor adăugate din aplicația firmei: o umple js/catalog.js."""
    continut = f'<main id="continut" class="lat" tabindex="-1" data-nou="{fel}"><p>Se încarcă…</p><noscript><p>Pentru această pagină este nevoie de JavaScript. Ne poți suna la {SUNA}.</p></noscript></main>'
    return cadru('../', 'Alba Utilaje, Alba Iulia', 'Închirieri scule și utilaje în Alba Iulia.', continut, categorii, 'Consumabile' if fel == 'consumabil' else '').replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"')


NEGASIT = '''<!doctype html>
<html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Pagina nu există | Alba Utilaje</title>
<body style="font:18px/1.5 sans-serif;margin:15vh auto;max-width:30em;padding:0 16px"><h1>Pagina nu există</h1><p><a id="acasa" href="/">Mergi la prima pagină</a></p>
<script>
// Utilajele adăugate din aplicația firmei nu au fișierul lor: utilaje/<id>.html duce la utilaje/nou.html?id=<id>
const m = location.pathname.match(/^(.*\\/)(utilaje|consumabile)\\/([\\w-]+)\\.html$/);
document.getElementById('acasa').href = m ? m[1] : location.pathname.replace(/[^/]*$/, '');
if (m && m[3] !== 'nou') location.replace(m[1] + m[2] + '/nou.html?id=' + m[3]);
</script></body></html>
'''


def scrie(cale, pagina):
    """Scrie pagina și pune versiunea la css și js, ca schimbările să se vadă imediat la toți."""
    semn = hashlib.sha1(b''.join(f.read_bytes() for d in ('css', 'js') for f in sorted((AICI / d).iterdir()) if f.is_file())).hexdigest()[:8]
    cale.write_text(re.sub(r'((?:href|src)="[^"?:]*(?:css|js)/[a-z]+\.(?:css|js))"', rf'\1?v={semn}"', pagina), encoding='utf-8')


def construieste():
    utilaje = json.loads((AICI / 'utilaje.json').read_text(encoding='utf-8'))
    categorii = {}
    for u in utilaje:
        categorii.setdefault(u['categorie'], []).append(u)
    if len({u['id'] for u in utilaje}) < len(utilaje):
        raise SystemExit('Două utilaje au același id în utilaje.json.')
    for u in utilaje:
        for f in [u['id'] + '.jpg'] + [f for f, _ in u['foto']]:
            if not (AICI / 'foto' / f).exists():
                raise SystemExit(f"{u['id']}: lipsește fotografia foto/{f}")
    for c in CONSUMABILE:
        for f in [f"{c['id']}.jpg"] + [f"mari/{c['id']}{x}.jpg" for x in ['', *(f'-{i}' for i in range(2, 2 + len(c['detalii'])))]]:
            if not (AICI / 'foto/consumabile' / f).exists():
                raise SystemExit(f"{c['id']}: lipsește fotografia foto/consumabile/{f}")
    (AICI / 'consumabile').mkdir(exist_ok=True)
    for c in CONSUMABILE:
        scrie(AICI / 'consumabile' / f"{c['id']}.html", fisa_consumabil(c, utilaje, categorii))
    dosar = AICI / 'utilaje'
    dosar.mkdir(exist_ok=True)
    scrie(AICI / 'index.html', index(utilaje, categorii))
    scrie(AICI / 'cont.html', cont(categorii))
    scrie(AICI / 'consumabile.html', pagina_consumabile(categorii))
    scrie(AICI / 'confidentialitate.html', confidentialitate(categorii))
    scrie(AICI / 'admin.html', admin(categorii))
    (AICI / '404.html').write_text(NEGASIT, encoding='utf-8')
    scrie(AICI / 'consumabile/nou.html', pagina_noua('consumabil', categorii))
    pagini = {f"{u['id']}.html": fisa(u, categorii) for u in utilaje} | {'nou.html': pagina_noua('utilaj', categorii)}
    for fisier, continut in pagini.items():
        scrie(dosar / fisier, continut)
    # Se șterg numai paginile utilajelor scoase din utilaje.json
    for f in dosar.glob('*.html'):
        if f.name not in pagini:
            f.unlink()
    print(f'Gata: index.html și {len(utilaje)} pagini de utilaj, în {len(categorii)} categorii.')


if __name__ == '__main__':
    construieste()
