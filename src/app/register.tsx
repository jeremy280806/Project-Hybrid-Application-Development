import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';
import {
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { showAlert } from '../utils/alert';

export default function RegisterScreen() {
  const router = useRouter();

  const [role, setRole] = useState<'client' | 'partner'>('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const { isGoogleLoading, signInWithGoogle } = useGoogleAuth(() => {
    // Google sign-in dari register → arahkan ke login dulu
    router.replace('/login');
  }, role);
  const [isLoading, setIsLoading] = useState(false);

  const getFirebaseErrorMessage = (code: string): string => {
    switch (code) {
      case 'auth/email-already-in-use':
        return 'Email sudah terdaftar. Silakan login atau gunakan email lain.';
      case 'auth/invalid-email':
        return 'Format email tidak valid.';
      case 'auth/weak-password':
        return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.';
      case 'auth/operation-not-allowed':
        return 'Metode daftar Email/Password belum diaktifkan di Firebase Console → Authentication → Sign-in method.';
      case 'auth/configuration-not-found':
        return 'Konfigurasi Firebase Authentication belum selesai. Pastikan Authentication sudah diaktifkan di Firebase Console.';
      case 'auth/invalid-api-key':
        return 'API key Firebase tidak valid. Periksa config/firebase.ts dan config/firebase.web.ts.';
      case 'auth/app-not-authorized':
        return 'Aplikasi tidak diizinkan mengakses Firebase Authentication. Periksa konfigurasi project Firebase.';
      case 'auth/network-request-failed':
        return 'Koneksi bermasalah. Periksa internet Anda.';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan. Coba lagi nanti.';
      case 'permission-denied':
        return 'Akses ke database Firestore ditolak. Periksa Firestore Security Rules.';
      default:
        return code
          ? `Registrasi gagal (${code}). Silakan coba lagi.`
          : 'Registrasi gagal. Silakan coba lagi.';
    }
  };

  const handleRegister = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone || !password) {
      showAlert('Data Belum Lengkap', 'Mohon isi semua kolom pendaftaran.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showAlert('Email Tidak Valid', 'Masukkan format email yang benar.');
      return;
    }
    if (password.length < 8) {
      showAlert('Kata Sandi Lemah', 'Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      showAlert('Kata Sandi Tidak Cocok', 'Konfirmasi kata sandi tidak sama.');
      return;
    }

    setIsLoading(true);
    try {
      // 1. Buat akun di Firebase Authentication
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        trimmedEmail,
        password
      );
      const user = userCredential.user;

      // 2. Simpan nama ke profil auth
      await updateProfile(user, { displayName: trimmedName });

      // 3. Simpan data user ke Firestore (koleksi "users", dokumen = uid)
      // Jika Firestore belum dibuat atau rules menolak, akun Auth tetap sudah berhasil dibuat.
      let firestoreSaved = true;
      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          name: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          role, // 'client' | 'partner'
          createdAt: serverTimestamp(),
        });
      } catch (firestoreError: any) {
        firestoreSaved = false;
        console.warn(
          '[Register] Akun Auth dibuat, tetapi gagal menyimpan profil ke Firestore:',
          firestoreError?.code,
          firestoreError
        );
      }

      // createUserWithEmailAndPassword otomatis login — signOut agar alur kembali ke /login bersih
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.warn('[Register] signOut skipped:', signOutError);
      }

      showAlert(
        'Registrasi Berhasil',
        firestoreSaved
          ? 'Akun Anda berhasil dibuat. Silakan login.'
          : 'Akun Firebase Auth berhasil dibuat, tetapi profil belum tersimpan ke Firestore (periksa Firestore Database & Security Rules). Silakan login.',
        () => router.replace('/login')
      );
    } catch (error: any) {
      console.error('[Register] Error:', error?.code, error?.message, error);
      const message = getFirebaseErrorMessage(error?.code ?? '');
      showAlert('Registrasi Gagal', message);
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
            } else {
              router.replace('/login');
            }
          }}
        >
          <MaterialIcons name="arrow-back" size={24} color="#131b2e" />
        </TouchableOpacity>

        <View className="flex-row items-center gap-x-2">
          <Text className="text-xs font-semibold uppercase tracking-wider text-[#464555]">
            Daftar
          </Text>
          <View className="w-8 h-8 rounded-full bg-[#3525cd] items-center justify-center">
            <MaterialIcons name="person-add" size={18} color="#ffffff" />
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
        <View className="items-center mb-6 pt-2">
          <View className="mb-4 relative">
            <View className="w-20 h-20 rounded-2xl bg-white shadow-sm p-2 flex items-center justify-center border border-[#e2e7ff]">
              <View className="w-full h-full rounded-xl bg-[#3525cd] items-center justify-center">
                <MaterialIcons name="chat" size={32} color="#ffffff" />
              </View>
            </View>
            <View className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#006e4b] items-center justify-center shadow-sm border-2 border-white">
              <MaterialIcons name="verified" size={14} color="#ffffff" />
            </View>
          </View>

          <View className="flex-row items-center px-3 py-1 rounded-full bg-[#e2e7ff] mb-2">
            <View className="w-2 h-2 rounded-full bg-[#005338]" />
            <Text className="text-xs font-medium text-[#464555] ml-1.5">
              Gabung Komunitas Jasa
            </Text>
          </View>

          <Text className="font-bold text-2xl text-[#131b2e] text-center mb-1.5 tracking-tight">
            Buat Akun Baru ✨
          </Text>
          <Text className="text-sm text-[#464555] text-center leading-5 px-4">
            Daftar sekarang untuk mulai mencari atau menawarkan jasa profesional terpercaya.
          </Text>
        </View>

        <View className="bg-[#f2f3ff] p-1 rounded-xl flex-row items-center shadow-sm mb-6">
          <TouchableOpacity
            className={`flex-1 py-2.5 rounded-lg flex-row items-center justify-center gap-x-2 transition-all ${
              role === 'client' ? 'bg-white shadow-sm' : 'bg-transparent'
            }`}
            onPress={() => setRole('client')}
          >
            <MaterialIcons
              name="person-search"
              size={20}
              color={role === 'client' ? '#3525cd' : '#777587'}
            />
            <Text
              className={`font-semibold text-sm ${
                role === 'client' ? 'text-[#3525cd]' : 'text-[#777587]'
              }`}
            >
              Pencari Jasa
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 py-2.5 rounded-lg flex-row items-center justify-center gap-x-2 transition-all ${
              role === 'partner' ? 'bg-white shadow-sm' : 'bg-transparent'
            }`}
            onPress={() => setRole('partner')}
          >
            <MaterialIcons
              name="handyman"
              size={20}
              color={role === 'partner' ? '#3525cd' : '#777587'}
            />
            <Text
              className={`font-semibold text-sm ${
                role === 'partner' ? 'text-[#3525cd]' : 'text-[#777587]'
              }`}
            >
              Penyedia Jasa
            </Text>
          </TouchableOpacity>
        </View>

        <View className="bg-white rounded-2xl shadow-sm p-5 mb-6 gap-y-4 border border-[#f2f3ff]">
          
          <View className="gap-y-1.5">
            <Text className="text-xs font-semibold text-[#131b2e]">Nama Lengkap</Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="person" size={20} color="#777587" />
              </View>
              <TextInput
                value={name}
                onChangeText={setName}
                className="w-full h-12 pl-11 pr-4 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="cth. Reza Ramadhan"
                placeholderTextColor="#777587"
              />
            </View>
          </View>

          <View className="gap-y-1.5">
            <Text className="text-xs font-semibold text-[#131b2e]">Email Aktif</Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="mail" size={20} color="#777587" />
              </View>
              <TextInput
                value={email}
                onChangeText={setEmail}
                className="w-full h-12 pl-11 pr-4 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="contoh@email.com"
                placeholderTextColor="#777587"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View className="gap-y-1.5">
            <Text className="text-xs font-semibold text-[#131b2e]">No. Handphone / WhatsApp</Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="phone-iphone" size={20} color="#777587" />
              </View>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                className="w-full h-12 pl-11 pr-4 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="0812xxxxxxx"
                placeholderTextColor="#777587"
                keyboardType="phone-pad"
              />
            </View>
          </View>

          <View className="gap-y-1.5">
            <Text className="text-xs font-semibold text-[#131b2e]">Kata Sandi</Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="lock" size={20} color="#777587" />
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                className="w-full h-12 pl-11 pr-12 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="Minimal 8 karakter"
                placeholderTextColor="#777587"
                secureTextEntry={!showPassword}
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

          <View className="gap-y-1.5">
            <Text className="text-xs font-semibold text-[#131b2e]">Konfirmasi Kata Sandi</Text>
            <View className="relative justify-center">
              <View className="absolute left-3.5 z-10">
                <MaterialIcons name="verified-user" size={20} color="#777587" />
              </View>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                className="w-full h-12 pl-11 pr-12 bg-[#f2f3ff] text-[#131b2e] rounded-xl text-sm"
                placeholder="Ulangi kata sandi"
                placeholderTextColor="#777587"
                secureTextEntry={!showConfirmPassword}
              />
              <TouchableOpacity
                className="absolute right-2 w-9 h-9 items-center justify-center z-10"
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <MaterialIcons
                  name={showConfirmPassword ? 'visibility' : 'visibility-off'}
                  size={20}
                  color="#777587"
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            className="flex-row items-start mt-2"
            onPress={() => setAgreeTerms(!agreeTerms)}
            activeOpacity={0.8}
          >
            <View
              className={`w-4 h-4 mt-0.5 rounded border items-center justify-center mr-2.5 ${
                agreeTerms ? 'bg-[#3525cd] border-[#3525cd]' : 'border-[#777587]'
              }`}
            >
              {agreeTerms && <MaterialIcons name="check" size={12} color="#ffffff" />}
            </View>
            <Text className="text-xs text-[#464555] leading-snug flex-1">
              Saya menyetujui <Text className="font-bold text-[#3525cd]">Syarat & Ketentuan</Text> serta <Text className="font-bold text-[#3525cd]">Kebijakan Privasi</Text> ServiConnect.
            </Text>
          </TouchableOpacity>

          <View className="mt-3 gap-y-3">
            <TouchableOpacity
              className={`w-full h-12 rounded-xl items-center justify-center flex-row shadow-md active:scale-98 ${
                agreeTerms ? 'bg-[#3525cd]' : 'bg-[#a3a3a3]'
              }`}
              onPress={handleRegister}
              disabled={isLoading || isGoogleLoading || !agreeTerms}
            >
              {isLoading ? (
                <Text className="text-white font-bold text-sm">Memproses...</Text>
              ) : (
                <>
                  <Text className="text-white font-bold text-sm mr-2">Daftar Sekarang</Text>
                  <MaterialIcons name="arrow-forward" size={18} color="#ffffff" />
                </>
              )}
            </TouchableOpacity>

            <View className="flex-row items-center justify-center py-2.5 px-3 bg-[#f2f3ff] rounded-lg">
              <MaterialIcons name="lock" size={16} color="#006e4b" />
              <Text className="text-[11px] text-[#464555] ml-1.5">
                Data dan privasi Anda terenkripsi aman 256-bit
              </Text>
            </View>
          </View>
        </View>

        <View className="flex-row items-center justify-center mb-5 px-2">
          <View className="flex-1 h-px bg-[#dae2fd]" />
          <Text className="text-[11px] text-[#777587] mx-3 uppercase tracking-wider font-bold">
            Atau Daftar Dengan
          </Text>
          <View className="flex-1 h-px bg-[#dae2fd]" />
        </View>

        <TouchableOpacity
          className="w-full h-12 px-4 rounded-xl bg-white border border-[#e2e7ff] shadow-sm flex-row items-center justify-center active:scale-98"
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

        <View className="items-center flex-row justify-center mt-6">
          <Text className="text-sm text-[#464555]">
            Sudah punya akun ServiConnect?{' '}
          </Text>
          <TouchableOpacity onPress={() => router.replace('/login')}>
            <Text className="text-sm text-[#3525cd] font-bold">
              Masuk Sekarang
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}