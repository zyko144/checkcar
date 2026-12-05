import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fontSize, radius, spacing } from '@checkcar/design-tokens';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Screen({
  children,
  scroll = true,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: ViewStyle;
}) {
  const content = <View style={[{ padding: spacing[5], gap: spacing[4] }, style]}>{children}</View>;
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: spacing[10] }}>{content}</ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: React.ReactNode }) {
  return (
    <Text accessibilityRole="header" style={s.h1}>
      {children}
    </Text>
  );
}

export function Muted({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[s.muted, style]}>{children}</Text>;
}

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'tertiary';
  loading?: boolean;
  disabled?: boolean;
};

/** Bouton : hauteur 52 pour une utilisation en extérieur, au pouce. */
export function Button({ label, onPress, variant = 'primary', loading, disabled }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        s.btn,
        s[`btn_${variant}`],
        pressed && { opacity: 0.85 },
        off && { opacity: 0.5 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onAction} />
      ) : (
        <Text
          style={[
            s.btnText,
            variant !== 'primary' && {
              color: variant === 'tertiary' ? colors.primaryLight : colors.text,
            },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  onPress,
  label,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  label?: string;
}) {
  if (!onPress) return <View style={[s.card, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.card, style, pressed && { borderColor: colors.primary }]}
    >
      {children}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        style={[s.input, error ? { borderColor: colors.danger } : null]}
        {...props}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: fontSize.sm }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <MaterialCommunityIcons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      {description ? <Muted style={{ textAlign: 'center' }}>{description}</Muted> : null}
      {action ? (
        <View style={{ marginTop: spacing[3], alignSelf: 'stretch' }}>{action}</View>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  h1: { color: colors.text, fontSize: fontSize['2xl'], fontWeight: '700', letterSpacing: -0.5 },
  muted: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 22 },
  label: { color: colors.text, fontSize: fontSize.sm, fontWeight: '500' },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgElevated,
    color: colors.text,
    paddingHorizontal: spacing[4],
    fontSize: fontSize.md,
  },
  btn: {
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[5],
  },
  btn_primary: { backgroundColor: colors.action },
  btn_secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  btn_tertiary: { backgroundColor: 'transparent' },
  btnText: { color: colors.onAction, fontSize: fontSize.md, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
  },
  empty: {
    alignItems: 'center',
    gap: spacing[2],
    padding: spacing[8],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  emptyIcon: {
    backgroundColor: colors.surface,
    padding: spacing[3],
    borderRadius: radius.full,
    marginBottom: spacing[1],
  },
  emptyTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: '600', textAlign: 'center' },
});
