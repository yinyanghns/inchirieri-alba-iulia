`cont.js` și `comun.js` sunt sursa paginii „Contul meu”. Firma nu are nicio pagină aici: lucrează din aplicația ei de Windows. După o schimbare:

    npm install firebase esbuild
    npx esbuild sursa/cont.js --bundle --minify --format=iife --target=es2020 --outfile=js/cont.js

`firestore.rules` sunt regulile bazei de date (Firebase > Firestore Database > Reguli). Comenzile stau în `comenzi/<numar>`, datele clienților în `clienti/<id>`, cheltuielile firmei în `cheltuieli` și `acte` (numai pentru firmă).
Cine poate vedea toate comenzile: un document gol `admini/<id-ul contului>`, adăugat de mână în Firebase.
Zilele ocupate stau în `ocupat/toate` (public, fără numele clienților) și se schimbă când firma confirmă, finalizează sau anulează o comandă.
Dacă firma are mai multe utilaje la fel, se pune `"bucati": 2` la utilaj, în `utilaje.json`.

Vizitele: `js/numara.js` trimite câte un document în `vizite` când se închide o pagină (ce s-a văzut, pe ce s-a apăsat, ce s-a căutat), fără nimic despre vizitator. Aplicația firmei le adună pe zile în `statistica/<zi>` și le șterge. Produsele vedetă puse din aplicație stau în `catalog/site`, la `vedete`.

Consumabilele sunt acum oprite pe site: `"consumabile_pornite": false` în `acasa.json`. Ca să apară la loc, pune `true` și rulează `python3 genereaza.py`. Fișierul și fotografiile lor rămân, le citește și aplicația firmei (unde se pornesc din `src/optiuni.js`).
Consumabilele sunt în `consumabile.json`: `null` la preț înseamnă „Preț la cerere”, `pentru` spune la ce utilaje apar.
Cât timp sunt doar exemple, `CONSUMABILE_PROVIZORII = True` în `genereaza.py` afișează avertismentul.
Fiecare consumabil are pagina lui în `consumabile/`, făcută de `genereaza.py`. Fotografiile: `foto/consumabile/<id>.jpg` (mică) și `foto/consumabile/mari/<id>.jpg`, `-2`, `-3`, `-4` (întreagă și trei detalii, descrise la `detalii`).

Prețurile, utilajele și consumabilele schimbate din aplicația de Windows a firmei stau în Firebase (`catalog/site`, fotografiile în `poze/`), iar `js/catalog.js` le pune peste paginile de aici. Șabloanele lui trebuie să rămână la fel ca în `genereaza.py`. Cele adăugate din aplicație se văd prin `utilaje/nou.html?id=…` și `consumabile/nou.html?id=…`.
