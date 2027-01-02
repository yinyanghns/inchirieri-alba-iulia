`cont.js` este sursa paginii „Contul meu”, `admin.js` a paginii firmei (`admin.html`), `comun.js` ce folosesc amândouă. După o schimbare:

    npm install firebase esbuild
    npx esbuild sursa/cont.js sursa/admin.js --bundle --minify --format=iife --target=es2020 --outdir=js

`firestore.rules` sunt regulile bazei de date (Firebase > Firestore Database > Reguli). Comenzile stau în `comenzi/<numar>`, datele clienților în `clienti/<id>`.
Cine poate vedea toate comenzile: un document gol `admini/<id-ul contului>`, adăugat de mână în Firebase.
