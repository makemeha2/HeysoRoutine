import { ROUTINE_PALETTE, type RoutineColorKey } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet, View } from "react-native";

type Props = {
  value: RoutineColorKey;
  onChange: (color: RoutineColorKey) => void;
};

// Object.keys 는 string[] 을 돌려주므로 키 타입으로 한 번 알려준다
const COLOR_KEYS = Object.keys(ROUTINE_PALETTE) as RoutineColorKey[];

/** M2 의 팔레트 미리보기를 "고를 수 있는" 컴포넌트로 발전시킨 것 */
export function ColorPicker({ value, onChange }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      {COLOR_KEYS.map((key) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="button"
            accessibilityLabel={key}
            accessibilityState={{ selected }}
            style={[
              styles.ring,
              { borderColor: selected ? colors.text : "transparent" },
            ]}
          >
            <View
              style={[styles.dot, { backgroundColor: ROUTINE_PALETTE[key] }]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  ring: {
    padding: 3,
    borderWidth: 2,
    borderRadius: radius.full,
  },
  dot: { width: 32, height: 32, borderRadius: radius.full },
});
