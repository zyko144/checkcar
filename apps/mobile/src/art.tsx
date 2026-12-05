import Svg, {
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { carFrontArt as a, colors, logoArt } from '@checkcar/design-tokens';
import { Text, View } from 'react-native';

/** Logo : silhouette en trait bleu + wordmark (cf. maquette). */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <View accessibilityRole="header" accessibilityLabel="CheckCar">
      <Svg width={size * 2.6} height={size * 1.05} viewBox={logoArt.viewBox}>
        <Defs>
          <LinearGradient id="lg" x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor={colors.primaryLight} />
            <Stop offset="1" stopColor={colors.primary} />
          </LinearGradient>
        </Defs>
        <Path
          d={logoArt.roof}
          fill="none"
          stroke="url(#lg)"
          strokeWidth={4.5}
          strokeLinecap="round"
        />
        <Path
          d={logoArt.window}
          fill="none"
          stroke={colors.primary}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
        />
      </Svg>
      <Text
        style={{
          color: colors.text,
          fontSize: size * 1.25,
          fontWeight: '700',
          marginTop: -size * 0.35,
          letterSpacing: -0.5,
        }}
      >
        Check<Text style={{ color: colors.primaryLight }}>Car</Text>
      </Text>
    </View>
  );
}

/** Illustration générée : voiture de face, phares LED (aucune marque réelle). */
export function CarArt({ width = 340 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * 220) / 400} viewBox={a.viewBox}>
      <Defs>
        <LinearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1A2433" />
          <Stop offset="1" stopColor="#06080C" />
        </LinearGradient>
        <RadialGradient id="glow">
          <Stop offset="0" stopColor={colors.primary} stopOpacity={0.55} />
          <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse {...a.glow} fill="url(#glow)" />
      <Path d={a.wheelL} fill="#05070A" />
      <Path d={a.wheelR} fill="#05070A" />
      <Path d={a.cabin} fill="#0B1018" stroke={colors.border} />
      <Path d={a.windshield} fill="#101826" />
      <Path d={a.body} fill="url(#body)" stroke={colors.border} />
      <Path d={a.hood} fill="#ffffff" opacity={0.05} />
      <G opacity={0.35}>
        <Path d={a.lightL} fill={colors.primary} stroke={colors.primary} strokeWidth={8} />
        <Path d={a.lightR} fill={colors.primary} stroke={colors.primary} strokeWidth={8} />
      </G>
      <Path d={a.lightL} fill="#0E1A2E" stroke={colors.primaryLight} strokeWidth={1.5} />
      <Path d={a.lightR} fill="#0E1A2E" stroke={colors.primaryLight} strokeWidth={1.5} />
      <Path d={a.drlL} fill="none" stroke="#DCEBFF" strokeWidth={3} strokeLinecap="round" />
      <Path d={a.drlR} fill="none" stroke="#DCEBFF" strokeWidth={3} strokeLinecap="round" />
      <Path d={a.grille} fill="#05070A" stroke={colors.border} />
      <Path d={a.intake} fill="#05070A" stroke="#1C2634" />
    </Svg>
  );
}
