import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { colors } from '@checkcar/design-tokens';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
const tab = (title: string, icon: Icon, active: Icon) => ({
  title,
  tabBarIcon: ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons name={focused ? active : icon} color={color as string} size={size} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <Tabs.Screen name="home" options={tab('Accueil', 'home-outline', 'home')} />
      <Tabs.Screen
        name="vehicles"
        options={tab('Mes voitures', 'car-sport-outline', 'car-sport')}
      />
      <Tabs.Screen name="favorites" options={tab('Favoris', 'heart-outline', 'heart')} />
      <Tabs.Screen name="profile" options={tab('Profil', 'person-outline', 'person')} />
    </Tabs>
  );
}
