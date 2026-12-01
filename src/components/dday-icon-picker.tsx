import { DDAY_ICONS, type DdayIconKey } from "@/dday/dday-icons";
import { ROUTINE_PALETTE, type RoutineColorKey } from "@/theme/colors";
import { radius, spacing } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

type Props = {
  value: DdayIconKey;
  /** 고른 아이콘 뒤에 깔 색 (미리보기) */
  color: RoutineColorKey;
  onChange: (icon: DdayIconKey) => void;
};

const ICON_KEYS = Object.keys(DDAY_ICONS) as DdayIconKey[];

/** 디데이 아이콘 고르기. ColorPicker 와 같은 모양(테두리 링으로 선택 표시) */
export function DdayIconPicker({ value, color, onChange }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      {ICON_KEYS.map((key) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="button"
            accessibilityLabel={key}
            accessibilityState={{ selected }}
            style={[styles.ring, { borderColor: selected ? colors.text : "transparent" }]}
          >
            <View
              style={[
                styles.circle,
                { backgroundColor: selected ? ROUTINE_PALETTE[color] : colors.surface },
              ]}
            >
              <ThemedText style={styles.emoji}>{DDAY_ICONS[key]}</ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  ring: { padding: 2, borderRadius: radius.full, borderWidth: 2 },
  circle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 18 },
});
