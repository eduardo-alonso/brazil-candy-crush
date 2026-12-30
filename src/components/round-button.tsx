import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  icon: number;
  /** The glossy disc under the icon. Blue unless told otherwise. */
  disc?: number;
  label: string;
  size: number;
  onPress: () => void;
  /** Picked up and waiting to be used. */
  active?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  /** Only for buttons that turn something on and off. */
  checked?: boolean;
  /** Drawn over the icon. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function RoundButton({
  icon,
  disc = require('@/assets/images/game/botao.webp'),
  label,
  size,
  onPress,
  active,
  dimmed,
  disabled,
  checked,
  children,
  style,
}: Props) {
  const press = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!active) return;
    pulse.set(withRepeat(withTiming(1, { duration: 380 }), -1, true));
    return () => {
      cancelAnimation(pulse);
      pulse.set(withTiming(0, { duration: 120 }));
    };
  }, [active, pulse]);
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + press.get() * 0.06 }] }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - press.get() * 0.12 + pulse.get() * 0.2 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => press.set(withTiming(1, { duration: 70 }))}
      onPressOut={() => press.set(withSpring(0, { damping: 8, stiffness: 260 }))}
      disabled={disabled}
      accessibilityRole={checked === undefined ? 'button' : 'switch'}
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active, checked }}
      style={[{ width: size, height: size }, style]}>
      <Animated.View style={[styles.button, buttonStyle]}>
        <Image source={disc} style={StyleSheet.absoluteFill} />
        {active && (
          <View style={[styles.ring, { borderRadius: size, borderWidth: Math.max(2, size * 0.06) }]} />
        )}
        <Animated.View
          style={[{ width: size * 0.74, height: size * 0.74, opacity: dimmed ? 0.35 : 1 }, iconStyle]}>
          <Image source={icon} style={StyleSheet.absoluteFill} contentFit="contain" />
          {children}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    ...StyleSheet.absoluteFill,
    borderColor: '#FFE14A',
  },
});
