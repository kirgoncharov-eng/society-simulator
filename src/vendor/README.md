# Локальная библиотека 3D

`three-r170.bundle.mjs.gz` — исходный Three.js r170 (npm 0.170.0) и его
OrbitControls, GLTFLoader и RoomEnvironment, собранные в один ES-модуль.
Лицензия MIT из пакета — рядом и внутри выпущенного HTML.
В репозитории хранится уже упакованная копия, чтобы байты выпущенного HTML не зависели от версии zlib на машине.
Обычная сборка проекта не устанавливает npm-зависимости и не ходит в сеть.

Чтобы пересобрать этот файл (в отдельной пустой временной папке):

```sh
npm install --no-save --no-audit --no-fund three@0.170.0 esbuild@0.25.11
cat > three-entry.mjs <<'ENTRY'
export * from 'three';
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
ENTRY
./node_modules/.bin/esbuild three-entry.mjs --bundle --minify --format=esm --target=es2022 --platform=browser --legal-comments=eof --outfile=three-r170.bundle.mjs
# Remove trailing whitespace left inside the bundled shader strings.
node -e 'const fs=require("node:fs"),p="three-r170.bundle.mjs";fs.writeFileSync(p,fs.readFileSync(p,"utf8").replace(/[ \t]+$/gm,""))'
node -e 'const fs=require("node:fs"),z=require("node:zlib"),p="three-r170.bundle.mjs";fs.writeFileSync(p+".gz",z.gzipSync(fs.readFileSync(p),{level:9}));'
```

При обновлении версии сверить шаблон importmap, её замену в tools/build.mjs,
README, лицензию и автономный браузерный тест. Шрифты Google необязательны:
если сеть недоступна, интерфейс использует системные шрифты.
