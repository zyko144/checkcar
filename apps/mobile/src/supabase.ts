import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

/**
 * Stockage de session chiffré (Keychain iOS / Keystore Android).
 * SecureStore limite chaque valeur à ~2 Ko : la session est découpée en morceaux.
 * Sur le web (aperçu Expo), repli sur localStorage.
 */
const CHUNK = 1800;
const secureStorage = {
  async getItem(key: string) {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
    const count = Number(await SecureStore.getItemAsync(`${key}.n`));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    return parts.some((p) => p == null) ? null : parts.join('');
  },
  async setItem(key: string, value: string) {
    if (Platform.OS === 'web') return globalThis.localStorage?.setItem(key, value);
    await secureStorage.removeItem(key);
    const parts = value.match(new RegExp(`.{1,${CHUNK}}`, 'gs')) ?? [];
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(`${key}.${i}`, p)));
    await SecureStore.setItemAsync(`${key}.n`, String(parts.length));
  },
  async removeItem(key: string) {
    if (Platform.OS === 'web') return globalThis.localStorage?.removeItem(key);
    const count = Number(await SecureStore.getItemAsync(`${key}.n`)) || 0;
    await Promise.all([
      ...Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)),
      SecureStore.deleteItemAsync(`${key}.n`),
    ]);
  },
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** `null` = Supabase non configuré : l'app reste utilisable en invité, sans fausse connexion. */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: secureStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

/** URL du site web (liens de confirmation et de réinitialisation envoyés par e-mail). */
export const WEB_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

// Rafraîchit le jeton seulement quand l'app est au premier plan (recommandation Supabase pour React Native)
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) =>
    s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(),
  );
}
