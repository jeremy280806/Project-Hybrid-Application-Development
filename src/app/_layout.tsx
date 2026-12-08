import { Stack } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../../global.css";

try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Ignore if opened outside an active OAuth popup context
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}