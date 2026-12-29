// Firebase(구글 로그인 + 저장 공간)와 이야기하는 부분만 모은 파일. 언제 올리고 내려받을지는 cloudSave.js가 정한다.
// 크기가 있어서 로그인을 쓰는 사람에게만 따로 내려받게 한다(cloudSave.js가 필요할 때 import).
// 저장 공간 모양: saves/{구글 계정 고유번호} = { code 저장 코드, rev 몇 번째 저장인지, lv, device 올린 기기, at 올린 시각 }
import { initializeApp } from 'firebase/app';
import {
    initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver,
    GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged, connectAuthEmulator
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore/lite';

export function connect (config, onUser, emulator = false)
{
    const app = initializeApp(config);
    const auth = initializeAuth(app, {
        persistence: [ indexedDBLocalPersistence, browserLocalPersistence ],
        popupRedirectResolver: browserPopupRedirectResolver
    });
    const db = getFirestore(app);
    const ref = (uid) => doc(db, 'saves', uid);

    if (emulator)
    {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }

    auth.languageCode = 'ko';
    onAuthStateChanged(auth, (u) => onUser(u ? { uid: u.uid, email: u.email || '' } : null));

    return {
        // 누른 그 순간에 불러야 브라우저가 로그인 창을 막지 않는다
        signIn ()
        {
            const p = new GoogleAuthProvider();

            p.setCustomParameters({ prompt: 'select_account' });

            return signInWithPopup(auth, p);
        },

        // 확인용(에뮬레이터에서만 통한다): 로그인 창 없이 로그인
        signInTest: (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true }))),

        signOut: () => signOut(auth),

        async read (uid)
        {
            const s = await getDoc(ref(uid));

            return s.exists() ? toRemote(s.data()) : null;
        },

        // 구글에 있는 저장이 baseRev 그대로일 때만 바꾼다. 그사이 다른 기기가 올렸으면 아무것도 안 쓰고 null
        write (uid, data, baseRev)
        {
            return runTransaction(db, async (t) =>
            {
                const s = await t.get(ref(uid));
                const cur = s.exists() ? s.data().rev : 0;

                if (cur !== baseRev) return null;
                t.set(ref(uid), { ...data, rev: cur + 1, at: serverTimestamp() });

                return cur + 1;
            });
        }
    };
}

const toRemote = (d) => ({ code: d.code, rev: d.rev, lv: d.lv, device: d.device, at: d.at && d.at.toMillis ? d.at.toMillis() : 0 });
