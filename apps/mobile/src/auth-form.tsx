import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, fontSize, spacing } from '@checkcar/design-tokens';
import { errorMessage } from '@checkcar/domain';
import { fieldErrors, forgotPasswordSchema, loginSchema, signupSchema } from '@checkcar/schemas';
import { Logo } from './art';
import { supabase, WEB_URL } from './supabase';
import { Button, Field, H1, Muted, Screen } from './ui';

type Mode = 'login' | 'signup' | 'forgot';
const TITLES: Record<Mode, [string, string]> = {
  login: ['Connexion', 'Retrouvez vos dossiers véhicules.'],
  signup: ['Créer un compte', 'Gratuit pour commencer.'],
  forgot: ['Mot de passe oublié', 'Nous vous envoyons un lien de réinitialisation.'],
};

export function AuthForm({ mode }: { mode: Mode }) {
  const [v, setV] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
    accountType: 'individual' as 'individual' | 'professional',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof v) => (t: string) => setV((s) => ({ ...s, [k]: t }));

  async function submit() {
    setFormError(null);
    const schema =
      mode === 'login' ? loginSchema : mode === 'signup' ? signupSchema : forgotPasswordSchema;
    const parsed = schema.safeParse(v);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    if (!supabase) return setFormError(errorMessage({ code: 'not_configured' }));
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: v.email.trim(),
          password: v.password,
        });
        if (error) throw error;
        router.replace('/home');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: v.email.trim(),
          password: v.password,
          options: {
            data: { display_name: v.displayName.trim(), account_type: v.accountType },
            emailRedirectTo: `${WEB_URL}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) router.replace('/home');
        else
          setSent(
            `Un e-mail de confirmation a été envoyé à ${v.email.trim()}. Confirmez votre adresse puis connectez-vous.`,
          );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(v.email.trim(), {
          redirectTo: `${WEB_URL}/auth/callback?next=/reset-password`,
        });
        if (error && error.code !== 'user_not_found') throw error;
        setSent(
          `Si un compte existe pour ${v.email.trim()}, vous allez recevoir un lien de réinitialisation.`,
        );
      }
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen>
        <Logo />
        <View style={{ marginTop: spacing[4], gap: spacing[1] }}>
          <H1>{TITLES[mode][0]}</H1>
          <Muted>{TITLES[mode][1]}</Muted>
        </View>

        {!supabase && (
          <Text accessibilityRole="alert" style={{ color: colors.warning }}>
            Mode non configuré : renseignez EXPO_PUBLIC_SUPABASE_URL et
            EXPO_PUBLIC_SUPABASE_ANON_KEY.
          </Text>
        )}

        {sent ? (
          <View
            accessibilityRole="summary"
            style={{ alignItems: 'center', gap: spacing[3], paddingVertical: spacing[6] }}
          >
            <MaterialCommunityIcons name="email-check-outline" size={44} color={colors.primary} />
            <Muted style={{ textAlign: 'center' }}>{sent}</Muted>
            <Button
              label="Retour à la connexion"
              variant="secondary"
              onPress={() => router.replace('/login')}
            />
          </View>
        ) : (
          <>
            {formError && (
              <Text
                accessibilityRole="alert"
                style={{ color: colors.danger, fontSize: fontSize.sm }}
              >
                {formError}
              </Text>
            )}
            {mode === 'signup' && (
              <Field
                label="Nom affiché"
                value={v.displayName}
                onChangeText={set('displayName')}
                autoComplete="name"
                error={errors.displayName}
              />
            )}
            <Field
              label="E-mail"
              value={v.email}
              onChangeText={set('email')}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              error={errors.email}
            />
            {mode !== 'forgot' && (
              <Field
                label="Mot de passe"
                value={v.password}
                onChangeText={set('password')}
                secureTextEntry
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                error={errors.password}
              />
            )}
            {mode === 'signup' && (
              <>
                <Field
                  label="Confirmer le mot de passe"
                  value={v.confirmPassword}
                  onChangeText={set('confirmPassword')}
                  secureTextEntry
                  error={errors.confirmPassword}
                />
                <View style={{ flexDirection: 'row', gap: spacing[2] }}>
                  {(['individual', 'professional'] as const).map((t) => (
                    <Pressable
                      key={t}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: v.accountType === t }}
                      onPress={() => setV((s) => ({ ...s, accountType: t }))}
                      style={{
                        flex: 1,
                        height: 48,
                        borderRadius: 12,
                        borderWidth: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderColor: v.accountType === t ? colors.primary : colors.border,
                        backgroundColor: colors.surface,
                      }}
                    >
                      <Text style={{ color: colors.text }}>
                        {t === 'individual' ? 'Particulier' : 'Professionnel'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: v.acceptTerms }}
                  onPress={() => setV((s) => ({ ...s, acceptTerms: !s.acceptTerms }))}
                  style={{ flexDirection: 'row', gap: spacing[2], alignItems: 'center' }}
                >
                  <MaterialCommunityIcons
                    name={v.acceptTerms ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={24}
                    color={v.acceptTerms ? colors.primary : colors.textMuted}
                  />
                  <Muted style={{ flex: 1, fontSize: fontSize.sm }}>
                    J’accepte les conditions d’utilisation et la politique de confidentialité
                  </Muted>
                </Pressable>
                {errors.acceptTerms && (
                  <Text style={{ color: colors.danger, fontSize: fontSize.sm }}>
                    {errors.acceptTerms}
                  </Text>
                )}
              </>
            )}
            <Button
              label={
                mode === 'login'
                  ? 'Se connecter'
                  : mode === 'signup'
                    ? 'Créer mon compte'
                    : 'Envoyer le lien'
              }
              onPress={submit}
              loading={loading}
            />
            {mode === 'login' && (
              <>
                <Button
                  label="Mot de passe oublié ?"
                  variant="tertiary"
                  onPress={() => router.push('/forgot-password')}
                />
                <Button
                  label="Créer un compte"
                  variant="secondary"
                  onPress={() => router.push('/signup')}
                />
              </>
            )}
            <Button
              label="Continuer sans compte"
              variant="tertiary"
              onPress={() => router.replace('/home')}
            />
          </>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
