import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { spacing } from '@checkcar/design-tokens';
import { fieldErrors, loginSchema } from '@checkcar/schemas';
import { Logo } from '@/art';
import { Button, Field, H1, Muted, Screen } from '@/ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit() {
    const r = loginSchema.safeParse({ email, password });
    if (!r.success) return setErrors(fieldErrors(r.error));
    setErrors({});
    Alert.alert(
      'Bientôt disponible',
      'La connexion sera branchée en phase 3. Aucun compte n’a été contacté.',
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen>
        <Logo />
        <View style={{ marginTop: spacing[6], gap: spacing[1] }}>
          <H1>Connexion</H1>
          <Muted>Retrouvez vos dossiers véhicules.</Muted>
        </View>
        <Field
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          error={errors.password}
        />
        <Button label="Se connecter" onPress={submit} />
        <Button
          label="Continuer sans compte"
          variant="tertiary"
          onPress={() => router.replace('/home')}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
