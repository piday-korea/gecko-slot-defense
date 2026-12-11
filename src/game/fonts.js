// 글꼴: v4와 같은 도트 글꼴 Galmuri(SIL OFL 1.1). npm 패키지 파일을 게임과 함께 배포한다.
import galmuri11 from 'galmuri/dist/Galmuri11.woff2?url';
import galmuri14 from 'galmuri/dist/Galmuri14.woff2?url';

export const FONT = 'Galmuri11, sans-serif';
export const FONT_BIG = 'Galmuri14, Galmuri11, sans-serif';

// 글꼴을 다 불러올 때까지 기다린다(실패해도 기본 글꼴로 계속 진행).
export function loadFonts ()
{
    const faces = [ [ 'Galmuri11', galmuri11 ], [ 'Galmuri14', galmuri14 ] ].map(([ name, url ]) =>
    {
        const face = new FontFace(name, `url(${url})`);

        document.fonts.add(face);

        return face.load();
    });

    return Promise.all(faces).catch(() => {});
}
