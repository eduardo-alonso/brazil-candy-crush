import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Curtain } from '@/components/curtain/curtain';

export default function RootLayout() {
  return (
    <View style={styles.root}>
      {/* The curtain does the transition: behind it, the screens just switch.
          A swipe from the edge would skip it, and in a level it moves a candy. */}
      <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }} />
      <Curtain />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
