`cont.js` este sursa paginii „Contul meu”. După o schimbare:

    npm install firebase esbuild
    npx esbuild sursa/cont.js --bundle --minify --format=iife --target=es2020 --outfile=js/cont.js
