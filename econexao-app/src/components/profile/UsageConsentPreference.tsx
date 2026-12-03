import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

import { hasUsageConsent, setUsageConsent, subscribeToUsageConsentStorageChange, usagePlatform } from '../../auth/usageConsent';
import { useAppTheme } from '../../theme/theme';
import { makeAccessibleButton, makeAccessibleHeader } from '../../utils/accessibility';

export function UsageConsentPreference() {
  const theme = useAppTheme();
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failedChange, setFailedChange] = useState<boolean | null>(null);

  useEffect(() => {
    if (!usagePlatform()) return;
    let mounted = true;
    const refresh = async () => {
      const consent = await hasUsageConsent();
      if (mounted) setAllowed(consent);
    };
    void refresh().finally(() => {
      if (mounted) setBusy(false);
    });
    const unsubscribe = subscribeToUsageConsentStorageChange(() => void refresh());
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const changeConsent = async (allow: boolean) => {
    setBusy(true);
    setFailedChange(null);
    if (!allow) setAllowed(false);
    const saved = await setUsageConsent(allow);
    setAllowed(allow && saved);
    setFailedChange(saved ? null : allow);
    setBusy(false);
    if (saved) {
      AccessibilityInfo.announceForAccessibility(
        allow ? 'Compartilhamento de dados de uso ativado.' : 'Compartilhamento de dados de uso desativado.'
      );
    }
  };

  if (!usagePlatform()) return null;

  return (
    <View style={styles.section}>
      <Text
        {...makeAccessibleHeader('Dados de uso', 3)}
        style={[theme.typography.titleMd, { color: theme.colors.brandDeep }]}
      >
        Dados de uso
      </Text>
      <Text style={[theme.typography.bodySm, { color: theme.colors.onSurfaceVariant }]}>
        Se você permitir, o ECOnexão contará as rotas que você consulta, os mapas carregados e os
        cliques em telefone, site ou mapa de estabelecimentos. Essas contagens ajudam a melhorar o
        app e ficam no painel interno por 90 dias. Você pode desativar o envio neste dispositivo a
        qualquer momento.
      </Text>
      <View style={styles.option}>
        <Text style={[styles.label, theme.typography.bodySm, { color: theme.colors.brandDeep }]}>
          Compartilhar dados de uso
        </Text>
        <Switch
          accessibilityRole="switch"
          accessibilityLabel="Compartilhar dados de uso"
          accessibilityHint="Você pode mudar esta preferência a qualquer momento neste dispositivo."
          accessibilityState={{ checked: allowed, busy, disabled: busy }}
          disabled={busy}
          value={allowed}
          onValueChange={(allow) => void changeConsent(allow)}
          trackColor={{ false: theme.colors.surfaceDim, true: theme.colors.brandForest }}
        />
      </View>
      {failedChange !== null && (
        <View>
          <Text accessibilityRole="alert" style={[theme.typography.bodySm, { color: theme.colors.error }]}>
            {failedChange
              ? 'Não foi possível salvar sua autorização. O compartilhamento segue desativado.'
              : 'O envio foi interrompido. Tente salvar a revogação para mantê-la depois de reabrir o app.'}
          </Text>
          <TouchableOpacity
            {...makeAccessibleButton('Tentar salvar preferência novamente')}
            onPress={() => void changeConsent(failedChange)}
            style={styles.retry}
          >
            <Text style={[theme.typography.bodySm, { color: theme.colors.brandForest }]}>
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginTop: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1 },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
