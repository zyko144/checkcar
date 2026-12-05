import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { carFrontArt as a, colors } from '@checkcar/design-tokens';
import { AccessibilityInfo, Animated, Easing, Image, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import brandSymbol from '../assets/veyro-logo.png';

/** Symbole identique au web avec arc lumineux discret et mouvement réduit respecté. */
export function Logo({ size = 28 }: { size?: number }) {
  const dimension = size * 1.8;
  const spin = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduceMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    if (reduceMotion) {
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 8000,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, spin]);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Veyro"
      style={{
        width: dimension,
        height: dimension,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Image
        source={brandSymbol}
        style={{ width: dimension * 0.8, height: dimension * 0.8 }}
        resizeMode="contain"
      />
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.45,
          transform: [
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
          ],
        }}
      >
        <Svg width={dimension} height={dimension} viewBox="0 0 64 64">
          <Circle
            cx={32}
            cy={32}
            r={29}
            fill="none"
            stroke={colors.primary}
            strokeWidth={4}
            strokeDasharray={[33, 149]}
            strokeLinecap="round"
            opacity={0.12}
          />
          <Circle
            cx={32}
            cy={32}
            r={29}
            fill="none"
            stroke={colors.primaryLight}
            strokeWidth={1.2}
            strokeDasharray={[33, 149]}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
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
