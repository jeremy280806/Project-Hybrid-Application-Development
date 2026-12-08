import { Alert, Platform } from 'react-native';

/**
 * Displays an alert dialog on both native (Alert.alert) and web (window.alert).
 * On react-native-web, Alert.alert is a no-op, so this ensures messages and
 * post-confirm callbacks (such as navigation) still execute on web.
 */
export function showAlert(
  title: string,
  message?: string,
  onConfirm?: () => void
): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(message ? `${title}\n\n${message}` : title);
    }
    onConfirm?.();
    return;
  }

  if (onConfirm) {
    Alert.alert(title, message, [{ text: 'OK', onPress: onConfirm }]);
  } else {
    Alert.alert(title, message);
  }
}
