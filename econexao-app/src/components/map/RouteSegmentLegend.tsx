import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RouteGeometry } from '../../api/types';
import { theme } from '../../theme/theme';

export function RouteSegmentLegend({ geometry, compact = false }: {
  geometry?: RouteGeometry | null;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(!compact);
  const segments = geometry?.segments;
  if (!segments?.length) return null;
  const details = (
    <View style={styles.details}>
      {segments.map((segment, index) => {
        const ferry = segment.mode === 'ferry';
        const metrics = [
          segment.distance_m != null && `${(segment.distance_m / 1000).toFixed(1).replace('.', ',')} km`,
          segment.duration_s != null && `~${Math.round(segment.duration_s / 60)} min`,
        ].filter(Boolean).join(' · ');
        return (
          <View key={index} style={styles.row} accessible>
            <Ionicons name={ferry ? 'boat' : 'car'} size={17} color={ferry ? '#075985' : theme.colors.brandForest} />
            <Text style={styles.text}>
              <Text style={styles.strong}>{ferry ? 'Balsa' : 'Estrada'} · </Text>
              {segment.start_name} → {segment.end_name}{metrics ? ` · ${metrics}` : ''}
            </Text>
          </View>
        );
      })}
      <Text style={styles.text}>A balsa leva passageiros. Em Aninduba, troque de transporte para seguir até a vila. Confirme os horários antes de sair.</Text>
      <Text style={styles.text}>As linhas verdes mostram os trechos por estrada. Os marcadores azuis indicam o embarque e o desembarque da balsa.</Text>
    </View>
  );
  return (
    <View style={styles.container}>
      {compact ? (
        <TouchableOpacity
          style={styles.toggle}
          accessibilityRole="button"
          accessibilityLabel="Trechos da rota com balsa"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
        >
          <Ionicons name="boat" size={18} color="#075985" />
          <Text style={[styles.text, styles.strong]}>Travessia de balsa · {expanded ? 'Ocultar trechos' : 'Ver trechos'}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.brandDeep} />
        </TouchableOpacity>
      ) : null}
      {expanded && (compact ? <ScrollView style={styles.scroll}>{details}</ScrollView> : details)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: theme.colors.surfaceWhite, paddingHorizontal: 16 },
  toggle: { minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center' },
  details: { paddingVertical: 10, gap: 8 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  text: { ...theme.typography.bodySm, color: theme.colors.brandDeep, flexShrink: 1 },
  strong: { fontWeight: '700' },
  scroll: { maxHeight: 150 },
});
