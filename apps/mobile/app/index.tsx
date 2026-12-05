import { Redirect } from 'expo-router';

/** Pas encore de session (phase 3) : on démarre sur l'onboarding. */
export default function Index() {
  return <Redirect href="/onboarding" />;
}
