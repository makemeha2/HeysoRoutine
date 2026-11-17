import { StyleSheet, Text, View } from "react-native";

export default function DiaryScreen() {
  return (
    <View style={styles.container}>
      <Text>일기 목록</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
