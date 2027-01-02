`cont.js` este sursa paginii „Contul meu”, `admin.js` a paginii firmei (`admin.html`), `comun.js` ce folosesc amândouă. După o schimbare:

    npm install firebase esbuild
    npx esbuild sursa/cont.js sursa/admin.js --bundle --minify --format=iife --target=es2020 --outdir=js

`firestore.rules` sunt regulile bazei de date (Firebase > Firestore Database > Reguli). Comenzile stau în `comenzi/<numar>`, datele clienților în `clienti/<id>`.
Cine poate vedea toate comenzile: un document gol `admini/<id-ul contului>`, adăugat de mână în Firebase.
Zilele ocupate stau în `ocupat/toate` (public, fără numele clienților) și se schimbă când firma confirmă, finalizează sau anulează o comandă.
Dacă firma are mai multe utilaje la fel, se pune `"bucati": 2` la utilaj, în `utilaje.json`.

Consumabilele sunt în `consumabile.json`: `null` la preț înseamnă „Preț la cerere”, `pentru` spune la ce utilaje apar.
Cât timp sunt doar exemple, `CONSUMABILE_PROVIZORII = True` în `genereaza.py` afișează avertismentul.
Fiecare consumabil are pagina lui în `consumabile/`, făcută de `genereaza.py`. Fotografiile: `foto/consumabile/<id>.jpg` (mică) și `foto/consumabile/mari/<id>.jpg`, `-2`, `-3`, `-4` (întreagă și trei detalii, descrise la `detalii`).
