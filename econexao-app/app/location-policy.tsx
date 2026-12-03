import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppHeader } from '../src/components/common/AppHeader';
import { locationPolicyText } from '../src/constants/locationPolicyText';
import { theme } from '../src/theme/theme';

export default function LocationPolicyScreen() {
  const lines = locationPolicyText.split('\n');
  return (
    <View style={styles.screen}>
      <AppHeader showBack fallbackHref="/(tabs)/(profile)/legal" title="Política de localização" />
      <ScrollView contentContainerStyle={styles.content}>
        {lines.map((line, index) => {
          const heading = /^#{1,3}\s/.test(line);
          const text = line.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
          if (!text.trim()) return <View key={index} style={styles.space} />;
          return <Text key={index} style={heading ? styles.heading : styles.paragraph} accessibilityRole={heading ? 'header' : undefined} selectable>{text}</Text>;
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.surfaceBackground },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 24, paddingBottom: 100 },
  heading: { ...theme.typography.headlineSm, color: theme.colors.brandDeep, marginTop: 14, marginBottom: 6 },
  paragraph: { ...theme.typography.bodyMd, color: theme.colors.onSurface, lineHeight: 24 },
  space: { height: 8 },
});
