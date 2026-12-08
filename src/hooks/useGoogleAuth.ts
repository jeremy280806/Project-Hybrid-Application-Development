import { Platform } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  GoogleAuthProvider,
  signInWithCredential,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { auth, db } from '../../config/firebase';
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
  GOOGLE_IDS_CONFIGURED,
} from '../config/googleClientIds';
import { showAlert } from '../utils/alert';

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  'auth/account-exists-with-different-credential':
    'Email ini sudah terdaftar dengan email/password. Login dengan email Anda terlebih dahulu, lalu hubungkan akun Google dari halaman profil.',
  'auth/invalid-credential':
    'Token Google tidak valid. Pastikan Client ID di src/config/googleClientIds.ts sudah benar dan Google Sign-In aktif di Firebase Console.',
  'auth/operation-not-allowed':
    'Metode login Google belum diaktifkan di Firebase Console → Authentication → Sign-in method.',
  'auth/network-request-failed':
    'Koneksi bermasalah. Periksa internet Anda.',
};

/**
 * Login/registrasi via Google:
 * 1. Buka browser (expo-auth-session, code flow + PKCE)
 * 2. Tukar code → id_token
 * 3. signInWithCredential ke Firebase Authentication
 * 4. Simpan/perbarui dokumen users/{uid} di Firestore
 * 5. Panggil onSuccess (biasanya navigasi ke dashboard)
 */
export function useGoogleAuth(onSuccess: () => void) {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Diperlukan agar browser OAuth menutup dengan benar di web/Expo Go
  try {
    WebBrowser.maybeCompleteAuthSession();
  } catch {
    // Ignore if called outside an active OAuth redirect popup
  }

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  // Redirect URI per-platform:
  //   Android native → projecthybrid:/oauthredirect (custom scheme)
  //   Web dev        → http://localhost:8081          (harus didaftarkan di Google Cloud Console)
  const redirectUri =
    Platform.OS === 'web'
      ? 'http://localhost:8081'
      : 'projecthybrid:/oauthredirect';

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID,
    redirectUri,
    ...(GOOGLE_ANDROID_CLIENT_ID !== 'REPLACE_ME' && {
      androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    }),
    ...(GOOGLE_IOS_CLIENT_ID !== 'REPLACE_ME' && {
      iosClientId: GOOGLE_IOS_CLIENT_ID,
    }),
    ...(GOOGLE_WEB_CLIENT_ID !== 'REPLACE_ME' && {
      webClientId: GOOGLE_WEB_CLIENT_ID,
    }),
    selectAccount: true,
  });

  // Redirect URI yang harus didaftarkan di Google Cloud Console
  // (Web client → Authorized redirect URIs).
  if (request?.redirectUri && __DEV__) {
    console.log('[GoogleAuth] redirect URI:', request.redirectUri);
  }

  // Proses hasil setelah browser kembali ke app
  useEffect(() => {
    if (!response) {
      return;
    }
    if (response.type !== 'success') {
      if (response.type === 'error') {
        console.error('[GoogleAuth] OAuth error response:', response.error ?? response.params);
        showAlert(
          'Login Google Gagal',
          'Terjadi kesalahan saat autentikasi Google. Coba lagi.'
        );
      }
      // Reset via microtask agar tidak set-state sinkron di dalam effect
      void Promise.resolve().then(() => setIsGoogleLoading(false));
      return;
    }

    const idToken =
      response.params?.id_token ?? response.authentication?.idToken;
    if (!idToken) {
      console.error('[GoogleAuth] Missing id_token in response:', response);
      showAlert(
        'Login Google Gagal',
        'ID token Google tidak diterima. Coba lagi.'
      );
      void Promise.resolve().then(() => setIsGoogleLoading(false));
      return;
    }

    (async () => {
      try {
        // Masuk ke Firebase dengan token Google
        const credential = GoogleAuthProvider.credential(idToken);
        const userCredential = await signInWithCredential(auth, credential);
        const user = userCredential.user;

        // Simpan / perbarui data user di Firestore (jangan blokir navigasi jika Firestore gagal)
        try {
          const userRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            // Registrasi baru via Google — role default pencari jasa
            await setDoc(userRef, {
              uid: user.uid,
              name: user.displayName ?? '',
              email: user.email ?? '',
              phone: '',
              photoURL: user.photoURL ?? '',
              role: 'client',
              provider: 'google',
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
            });
          } else {
            await setDoc(
              userRef,
              {
                name: user.displayName ?? snap.data().name ?? '',
                email: user.email ?? '',
                photoURL: user.photoURL ?? '',
                provider: 'google',
                lastLoginAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        } catch (firestoreError) {
          console.warn('[GoogleAuth] Firestore sync skipped:', firestoreError);
        }

        setIsGoogleLoading(false);
        onSuccessRef.current();
      } catch (error: any) {
        console.error('[GoogleAuth] Firebase signIn error:', error);
        setIsGoogleLoading(false);
        const message =
          GOOGLE_ERROR_MESSAGES[error?.code] ??
          'Login Google gagal. Silakan coba lagi.';
        showAlert('Login Google Gagal', message);
      }
    })();
  }, [response]);

  const signInWithGoogle = () => {
    if (!GOOGLE_IDS_CONFIGURED) {
      showAlert(
        'Google Login Belum Terkonfigurasi',
        'Isi GOOGLE_ANDROID_CLIENT_ID dan GOOGLE_WEB_CLIENT_ID di file src/config/googleClientIds.ts. ' +
          'Ambil dari Firebase Console → Project Settings → google-services.json ' +
          '(oauth_client: client_type 1 = Android, client_type 3 = Web). ' +
          'Aktifkan juga Google di Authentication → Sign-in method.'
      );
      return;
    }
    if (!request) {
      showAlert(
        'Mohon Tunggu',
        'Konfigurasi Google Login sedang dimuat. Silakan coba beberapa saat lagi.'
      );
      return;
    }
    setIsGoogleLoading(true);
    void promptAsync().catch((error: any) => {
      console.error('[GoogleAuth] promptAsync failed:', error);
      setIsGoogleLoading(false);
      showAlert(
        'Login Google Gagal',
        'Gagal membuka jendela login Google. Pastikan popup browser tidak diblokir.'
      );
    });
  };

  return { isGoogleLoading, signInWithGoogle };
}
