/**
 * Google OAuth Client IDs — ambil dari project Firebase Anda.
 *
 * Cara mendapatkan (dua langkah):
 *
 * 1. Firebase Console → Project Settings → "Google services" tab →
 *    download `google-services.json`. Di dalamnya, bagian `oauth_client` berisi:
 *      - client_type 1  (Android)  → ANDROID_CLIENT_ID
 *      - client_type 3  (Web)      → WEB_CLIENT_ID
 *    iOS ID ada di GoogleService-Info.plist (atau Google Cloud Console).
 *
 * 2. Alternatif tanpa download: Google Cloud Console → APIs & Services →
 *    Credentials → "OAuth 2.0 Client IDs".
 */
// Android client (client_type 1) dari android/app/google-services.json
export const GOOGLE_ANDROID_CLIENT_ID: string =
  '413226212493-cnlfrh66p0betlbl1akm4bqr6g231hcr.apps.googleusercontent.com';
export const GOOGLE_IOS_CLIENT_ID: string = 'REPLACE_ME';
// Web client (client_type 3) dari android/app/google-services.json
export const GOOGLE_WEB_CLIENT_ID: string =
  '413226212493-u48qrjodddc23mj5jg0ms9p00po4e1d9.apps.googleusercontent.com';

export const GOOGLE_IDS_CONFIGURED =
  GOOGLE_WEB_CLIENT_ID !== 'REPLACE_ME' &&
  (GOOGLE_ANDROID_CLIENT_ID !== 'REPLACE_ME' ||
    GOOGLE_IOS_CLIENT_ID !== 'REPLACE_ME');
