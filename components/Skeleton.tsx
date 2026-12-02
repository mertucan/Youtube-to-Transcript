import { useEffect, useRef } from "react";
import { Animated, DimensionValue, StyleSheet, View } from "react-native";
import { colors, space } from "./theme";

/** Grey placeholder lines that gently pulse while the text is being fetched. */
export function TextSkeleton({ lines = 9 }: { lines?: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]));
    loop.start(); return () => loop.stop();
  }, [pulse]);
  const widths: DimensionValue[] = ["96%", "88%", "92%", "70%", "0%", "94%", "86%", "90%", "58%", "0%", "91%", "80%"];
  return (
    <Animated.View style={{ opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), gap: space.md }} accessibilityElementsHidden>
      {widths.slice(0, lines).map((width, i) => width === "0%" ? <View key={i} style={styles.gap} /> : <View key={i} style={[styles.line, { width }]} />)}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { height: 14, borderRadius: 7, backgroundColor: colors.line },
  gap: { height: 4 },
});
