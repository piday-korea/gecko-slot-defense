import { defineConfig } from 'vite';
import { cpSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// 빌드가 끝나면 참고용 prototype/ 폴더를 dist/prototype/ 으로 그대로 복사한다.
// 배포 결과에서 /prototype/ 주소로 바로 열리도록, 복사본에만 안내용 index.html을 만든다.
function copyPrototype ()
{
    return {
        name: 'copy-prototype',
        apply: 'build',
        closeBundle ()
        {
            const from = resolve(import.meta.dirname, 'prototype');
            const to = resolve(import.meta.dirname, 'dist/prototype');

            cpSync(from, to, { recursive: true });

            if (!existsSync(resolve(to, 'index.html')))
            {
                const pages = readdirSync(from).filter((f) => f.endsWith('.html')).sort();
                const latest = pages[pages.length - 1];
                const links = pages.map((p) => `<li><a href="${p}">${p}</a></li>`).join('\n');

                writeFileSync(resolve(to, 'index.html'), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>프로토타입</title>
<meta http-equiv="refresh" content="0; url=${latest}">
</head>
<body>
<p>최신 프로토타입으로 이동 중입니다. 자동으로 넘어가지 않으면 아래에서 골라 주세요.</p>
<ul>
${links}
</ul>
</body>
</html>
`);
            }
        }
    };
}

export default defineConfig({
    base: './',
    build: {
        outDir: 'dist',
        // Phaser 자체가 커서(약 1.5MB) 나오는 크기 경고를 끈다.
        chunkSizeWarningLimit: 2500 // 게임 코드가 늘어 2000을 넘음(#41 광고) → 여유 있게
    },
    plugins: [ copyPrototype() ]
});
