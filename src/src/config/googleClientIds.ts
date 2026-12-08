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
export const GOOGLE_ANDROID_CLIENT_ID = 'REPLACE_ME';
export const GOOGLE_IOS_CLIENT_ID = 'REPLACE_ME';
export const GOOGLE_WEB_CLIENT_ID = 'REPLACE_ME';

export const GOOGLE_IDS_CONFIGURED =
  GOOGLE_WEB_CLIENT_ID !== 'REPLACE_ME' &&
  (GOOGLE_ANDROID_CLIENT_ID !== 'REPLACE_ME' ||
    GOOGLE_IOS_CLIENT_ID !== 'REPLACE_ME');
