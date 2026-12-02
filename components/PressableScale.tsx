import { ReactNode, useRef } from "react";
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";

type Props = Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children: ReactNode; scaleTo?: number };

/** A pressable that shrinks slightly and dims while pressed. */
export function PressableScale({ style, children, scaleTo = 0.97, disabled, ...rest }: Props) {
  const value = useRef(new Animated.Value(0)).current;
  const animate = (to: number) => Animated.spring(value, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
  return (
    <Pressable {...rest} disabled={disabled} onPressIn={e => { animate(1); rest.onPressIn?.(e); }} onPressOut={e => { animate(0); rest.onPressOut?.(e); }}>
      <Animated.View style={[style, {
        opacity: disabled ? 0.5 : value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }),
        transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) }],
      }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
