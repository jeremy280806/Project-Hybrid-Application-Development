import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../config/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { showAlert } from '../utils/alert';

export default function LoginScreen() {
  const router = useRouter();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { isGoogleLoading, signInWithGoogle } = useGoogleAuth(() => {
    router.replace('/tabs/dashboard');
  });

  const getFirebaseErrorMessage = (code: string): string => {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Email atau kata sandi salah. Silakan coba lagi.';
      case 'auth/invalid-email':
        return 'Format email tidak valid.';
      case 'auth/network-request-failed':
        return 'Koneksi bermasalah. Periksa internet Anda.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan. Coba lagi nanti.';
      case 'auth/user-disabled':
        return 'Akun ini telah dinonaktifkan.';
      case 'auth/operation-not-allowed':
        return 'Metode login Email/Password belum diaktifkan di Firebase Console → Authentication → Sign-in method.';
      case 'auth/configuration-not-found':
        return 'Konfigurasi Firebase Authentication belum selesai. Pastikan Authentication sudah diaktifkan di Firebase Console.';
      case 'auth/invalid-api-key':
        return 'API key Firebase tidak valid. Periksa config/firebase.ts dan config/firebase.web.ts.';
      case 'auth/app-not-authorized':
        return 'Aplikasi tidak diizinkan mengakses Firebase Authentication. Periksa konfigurasi project Firebase.';
      default:
        return code
          ? `Login gagal (${code}). Silakan coba lagi.`
          : 'Login gagal. Silakan coba lagi.';
    }
  };

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      showAlert('Data Belum Lengkap', 'Mohon isi email dan kata sandi.');
      return;
    }
    if (!identifier.trim().includes('@')) {
      showAlert(
        'Gunakan Email',
        'Saat ini login hanya mendukung email. Silakan masukkan email terdaftar.'
      );
      return;
    }

    setIsLoading(true);
    try {
      await signInWithEmailAndPassword(
        auth,
        identifier.trim(),
        password
      );
      // Login sukses — sesi tersimpan otomatis oleh persistence AsyncStorage
      router.replace('/tabs/dashboard');
    } catch (error: any) {
      console.error('[Login] Error:', error?.code, error?.message, error);
      const message = getFirebaseErrorMessage(error?.code ?? '');
      showAlert('Login Gagal', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#faf8ff]">
      <View className="h-16 px-4 flex-row items-center justify-between bg-[#faf8ff]">
        <TouchableOpacity
          className="w-11 h-11 items-center justify-center rounded-full active:bg-[#e2e7ff]"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            }
          }}
        >
          <MaterialIcons name="arrow-back" size={24} color="#131b2e" />
        </TouchableOpacity>

        <View className="flex-row items-center gap-x-2">
          <Text className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
            Login
          </Text>
          <View className="w-8 h-8 rounded-full bg-[#3525cd] items-center justify-center">
            <MaterialIcons name="person" size={18} color="#ffffff" />
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >

        <View className="items-center mb-6 relative pt-2">
          <View className="mb-4 relative">
            <View className="w-20 h-20 rounded-2xl bg-white shadow-md items-center justify-center p-2">
              <View className="w-16 h-16 rounded-xl bg-[#3525cd] items-center justify-center">
                <MaterialIcons name="chat" size={32} color="#ffffff" />
              </View>
            </View>
            <View className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#006e4b] items-center justify-center shadow-sm">
              <MaterialIcons name="verified" size={14} color="#ffffff" />
            </View>
          </View>

          <View className="flex-row items-center px-3 py-1 rounded-full bg-[#e2e7ff] mb-3">
            <View className="w-2 h-2 rounded-full bg-[#005338]" />
            <Text className="text-xs font-medium text-[#464555] ml-1.5">
              Komunitas Jasa Terpercaya
            </Text>
          </View>

          <Text className="font-bold text-2xl text-[#131b2e] text-center mb-1.5 tracking-tight">
            Selamat Datang Kembali! 
          </Text>
          <Text
            className="text-sm text-[#464555] text-center leading-5"
            style={{ maxWidth: 280 }}
          >
            Masuk ke akun ServiConnect Anda untuk terhubung dengan ribuan
            penyedia jasa dan klien.
          </Text>
        </View>

        <View className="bg-white rounded-2xl shadow-sm p-5 mb-6 gap-y-4">
          <View className="gap-y-1">
            <Text className="text-xs font-semibold text-[#464555]">
              Email / No. Handphone
            </Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="alternate-email" size={20} color="#777587" />
              </View>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                className="w-full h-12 pl-11 pr-4 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="contoh@email.com atau 0812xxxx"
                placeholderTextColor="#777587"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />
            </View>
          </View>

          <View className="gap-y-1">
            <Text className="text-xs font-semibold text-[#464555]">
              Kata Sandi
            </Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="lock" size={20} color="#777587" />
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                className="w-full h-12 pl-11 pr-12 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="Masukkan kata sandi"
                placeholderTextColor="#777587"
                secureTextEntry={!showPassword}
                autoCorrect={false}
              />
              <TouchableOpacity
                className="absolute right-2 w-9 h-9 items-center justify-center z-10"
                onPress={() => setShowPassword(!showPassword)}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility' : 'visibility-off'}
                  size={20}
                  color="#777587"
                />
              </TouchableOpacity>
            </View>
          </View>

          <View className="flex-row items-center justify-between pt-1">
            <TouchableOpacity
              className="flex-row items-center"
              onPress={() => setRememberMe(!rememberMe)}
            >
              <View
                className={`w-4 h-4 rounded border items-center justify-center mr-2 ${
                  rememberMe
                    ? 'bg-[#3525cd] border-[#3525cd]'
                    : 'border-[#777587]'
                }`}
              >
                {rememberMe && (
                  <MaterialIcons name="check" size={12} color="#ffffff" />
                )}
              </View>
              <Text className="text-xs text-[#464555]">Ingat Saya</Text>
            </TouchableOpacity>

            <TouchableOpacity>
              <Text className="text-xs font-semibold text-[#3525cd]">
                Lupa Kata Sandi?
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            className="w-full h-12 rounded-xl bg-[#3525cd] items-center justify-center flex-row shadow-md active:scale-98"
            onPress={handleLogin}
            disabled={isLoading || isGoogleLoading}
          >
            {isLoading ? (
              <Text className="text-white font-bold text-sm">
                Memverifikasi...
              </Text>
            ) : (
              <>
                <Text className="text-white font-bold text-sm mr-2">
                  Masuk Sekarang
                </Text>
                <MaterialIcons name="arrow-forward" size={18} color="#ffffff" />
              </>
            )}
          </TouchableOpacity>

          <View className="flex-row items-center justify-center py-2 px-3 bg-[#f2f3ff] rounded-lg">
            <MaterialIcons name="lock-clock" size={16} color="#005338" />
            <Text className="text-[11px] text-[#464555] ml-1.5">
              Koneksi terenkripsi standar industri 256-bit
            </Text>
          </View>
        </View>

        <View className="flex-row items-center justify-center mb-5 px-2">
          <View className="flex-1 h-px bg-[#dae2fd]" />
          <Text className="text-xs text-[#777587] mx-4 uppercase tracking-wider font-semibold">
            atau masuk dengan
          </Text>
          <View className="flex-1 h-px bg-[#dae2fd]" />
        </View>

        <TouchableOpacity
          className="w-full h-12 px-4 rounded-xl bg-white border border-[#e2e7ff] shadow-sm flex-row items-center justify-center mb-3 active:scale-98"
          onPress={signInWithGoogle}
          disabled={isLoading || isGoogleLoading}
        >
          <Image
            source={{ uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/120px-Google_%22G%22_logo.svg.png' }}
            style={{ width: 20, height: 20 }}
            resizeMode="contain"
          />
          <Text className="text-[#131b2e] font-semibold text-sm ml-3">
            {isGoogleLoading ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}
          </Text>
        </TouchableOpacity>

        <View className="mt-8 items-center">
          <View className="flex-row mb-2 flex-wrap justify-center">
            <Text className="text-sm text-[#131b2e]">
              Belum punya akun ServiConnect?{' '}
            </Text>
            <TouchableOpacity onPress={() => router.replace('/register')}>
              <Text className="text-sm text-[#3525cd] font-semibold">
                Daftar Sekarang
              </Text>
            </TouchableOpacity>
          </View>
          <Text
            className="text-xs text-[#777587] text-center leading-relaxed"
            style={{ maxWidth: 280 }}
          >
            Dengan masuk, Anda menyetujui{' '}
            <Text className="underline">Ketentuan Layanan</Text> &amp;{' '}
            <Text className="underline">Kebijakan Privasi</Text> ServiConnect.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}