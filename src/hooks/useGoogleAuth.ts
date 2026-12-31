import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { auth, db } from '../../config/firebase';
import {
  GOOGLE_ANDROID_CLIENT_ID,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_WEB_CLIENT_ID,
} from '../config/googleClientIds';
import { showAlert } from '../utils/alert';

export type UserRole = 'client' | 'partner';

if (Platform.OS === 'web') {
  try {
    WebBrowser.maybeCompleteAuthSession();
  } catch {
    // Abaikan jika dibuka di luar konteks popup OAuth
  }
}

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  'auth/account-exists-with-different-credential':
    'Email ini sudah terdaftar dengan email/password. Login dengan email Anda terlebih dahulu, lalu hubungkan akun Google dari halaman profil.',
  'auth/invalid-credential':
    'Token Google tidak valid. Pastikan Client ID di src/config/googleClientIds.ts cocok dengan Firebase Console dan Google Sign-In aktif.',
  'auth/operation-not-allowed':
    'Metode login Google belum diaktifkan di Firebase Console → Authentication → Sign-in method.',
  'auth/unauthorized-domain':
    'Domain ini belum diizinkan di Firebase Console → Authentication → Settings → Authorized domains (tambahkan localhost).',
  'auth/popup-blocked':
    'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.',
  'auth/configuration-not-found':
    'Konfigurasi Firebase Authentication belum selesai. Pastikan Authentication sudah diaktifkan di Firebase Console.',
  'auth/invalid-api-key':
    'API key Firebase tidak valid. Periksa konfigurasi di config/firebase.ts dan config/firebase.web.ts.',
  'auth/app-not-authorized':
    'Aplikasi tidak diizinkan menggunakan Firebase Authentication. Periksa Authorized domains / SHA-1 & package name.',
  'auth/network-request-failed':
    'Koneksi bermasalah. Periksa internet Anda.',
};

const SILENT_POPUP_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

async function syncGoogleUserProfile(user: User, role: UserRole) {
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: user.displayName ?? '',
        email: user.email ?? '',
        phone: '',
        photoURL: user.photoURL ?? '',
        role,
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
}

function isNativeClientConfigured(): boolean {
  if (Platform.OS === 'android') {
    return (
      GOOGLE_ANDROID_CLIENT_ID !== 'REPLACE_ME' &&
      GOOGLE_ANDROID_CLIENT_ID.trim().length > 0
    );
  }
  if (Platform.OS === 'ios') {
    return (
      GOOGLE_IOS_CLIENT_ID !== 'REPLACE_ME' &&
      GOOGLE_IOS_CLIENT_ID.trim().length > 0
    );
  }
  return true;
}

/**
 * Login/registrasi via Google:
 * - Web: menggunakan Firebase Auth signInWithPopup (otomatis memakai authDomain
 *   Firebase sehingga tidak bergantung pada redirect URI localhost:8081 manual).
 * - Android/iOS: menggunakan expo-auth-session (code flow + PKCE → id_token →
 *   signInWithCredential ke Firebase Authentication).
 * Setelah sukses, menyimpan/memperbarui dokumen users/{uid} di Firestore lalu
 * memanggil onSuccess.
 */
export function useGoogleAuth(
  onSuccess: () => void,
  defaultRole: UserRole = 'client'
) {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const roleRef = useRef(defaultRole);
  useEffect(() => {
    roleRef.current = defaultRole;
  }, [defaultRole]);

  const handledResponseRef = useRef<typeof response | null>(null);

  const androidRedirectUri =
    Platform.OS === 'android' && GOOGLE_ANDROID_CLIENT_ID !== 'REPLACE_ME'
      ? `com.googleusercontent.apps.${GOOGLE_ANDROID_CLIENT_ID.replace(
          /\.apps\.googleusercontent\.com$/,
          ''
        )}:/oauthredirect`
      : undefined;

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId:
      GOOGLE_WEB_CLIENT_ID !== 'REPLACE_ME' ? GOOGLE_WEB_CLIENT_ID : undefined,
    ...(androidRedirectUri ? { redirectUri: androidRedirectUri } : {}),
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

  useEffect(() => {
    if (__DEV__ && Platform.OS !== 'web' && request?.redirectUri) {
      console.log('[GoogleAuth] redirect URI:', request.redirectUri);
    }
  }, [request?.redirectUri]);

  // Proses hasil OAuth native setelah browser kembali ke app
  useEffect(() => {
    if (Platform.OS === 'web' || !response) {
      return;
    }
    if (handledResponseRef.current === response) {
      return;
    }
    handledResponseRef.current = response;

    if (response.type !== 'success') {
      if (response.type === 'error') {
        console.error(
          '[GoogleAuth] OAuth error response:',
          response.error ?? response.params
        );
        showAlert(
          'Login Google Gagal',
          'Terjadi kesalahan saat autentikasi Google. Pastikan SHA-1, Client ID, dan custom URI scheme sudah sesuai.'
        );
      }
      // Reset via microtask agar tidak setState sinkron di dalam effect
      void Promise.resolve().then(() => setIsGoogleLoading(false));
      return;
    }

    const idToken =
      response.params?.id_token || response.authentication?.idToken;
    if (!idToken) {
      console.error('[GoogleAuth] Missing id_token in response:', response);
      showAlert(
        'Login Google Gagal',
        'ID token Google tidak diterima. Coba lagi.'
      );
      void Promise.resolve().then(() => setIsGoogleLoading(false));
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const credential = GoogleAuthProvider.credential(idToken);
        const userCredential = await signInWithCredential(auth, credential);
        await syncGoogleUserProfile(userCredential.user, roleRef.current);

        if (isMounted) {
          setIsGoogleLoading(false);
          onSuccessRef.current();
        }
      } catch (error: any) {
        console.error('[GoogleAuth] Firebase signIn error:', error?.code, error);
        if (isMounted) {
          setIsGoogleLoading(false);
          const message =
            GOOGLE_ERROR_MESSAGES[error?.code] ??
            (error?.code
              ? `Login Google gagal (${error.code}). Silakan coba lagi.`
              : 'Login Google gagal. Silakan coba lagi.');
          showAlert('Login Google Gagal', message);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [response]);

  const signInWithGoogle = () => {
    if (Platform.OS === 'web') {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      setIsGoogleLoading(true);
      void signInWithPopup(auth, provider)
        .then(async (userCredential) => {
          await syncGoogleUserProfile(userCredential.user, roleRef.current);
          setIsGoogleLoading(false);
          onSuccessRef.current();
        })
        .catch((error: any) => {
          setIsGoogleLoading(false);
          if (SILENT_POPUP_CODES.has(error?.code)) {
            return;
          }
          console.error('[GoogleAuth] Web popup error:', error?.code, error);
          const message =
            GOOGLE_ERROR_MESSAGES[error?.code] ??
            (error?.code
              ? `Login Google gagal (${error.code}). Silakan coba lagi.`
              : 'Login Google gagal. Silakan coba lagi.');
          showAlert('Login Google Gagal', message);
        });
      return;
    }

    if (!isNativeClientConfigured()) {
      showAlert(
        'Google Login Belum Terkonfigurasi',
        Platform.OS === 'ios'
          ? 'Isi GOOGLE_IOS_CLIENT_ID di src/config/googleClientIds.ts terlebih dahulu.'
          : 'Isi GOOGLE_ANDROID_CLIENT_ID dan GOOGLE_WEB_CLIENT_ID di file src/config/googleClientIds.ts.'
      );
      return;
    }

    if (Constants.appOwnership === 'expo') {
      showAlert(
        'Perlu Development Build',
        'Login Google dengan custom scheme (projecthybrid:/oauthredirect) tidak dapat kembali ke Expo Go. ' +
          'Jalankan di web atau buat Development Build (npx expo run:android / eas build --profile development).'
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
        'Gagal membuka jendela login Google. Pastikan browser tersedia di perangkat.'
      );
    });
  };

  return { isGoogleLoading, signInWithGoogle };
}
