import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { ApiClientError } from '../../api/client';
import {
  type AdminTelemetry,
  type TelemetryDays,
  type TelemetryPlatform,
  useAdminTelemetry,
} from '../../hooks/useAdminTelemetry';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const timestamp = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

const platforms = [
  { value: 'all', label: 'Todas' },
  { value: 'web', label: 'Web' },
  { value: 'android', label: 'Android' },
] as const;
const periods = [
  { value: 7, label: '7 dias' },
  { value: 30, label: '30 dias' },
  { value: 90, label: '90 dias' },
] as const;

const eventLabels: Record<string, string> = {
  route_detail_opened: 'Aberturas de detalhes',
  route_map_loaded: 'Mapas carregados',
  contact_phone_clicked: 'Cliques em telefone',
  contact_website_clicked: 'Cliques em site',
  contact_map_clicked: 'Cliques em mapa externo',
};
const channelLabels: Record<string, string> = {
  phone: 'Telefone',
  website: 'Site',
  map: 'Mapa externo',
};
const platformLabel = (key: string) => platforms.find((platform) => platform.value === key)?.label ?? key;
const latency = (ms: number | null) => ms === null ? 'Sem amostras' : `${number.format(Math.round(ms))} ms`;
const latest = (value: string | null) => value ? timestamp.format(new Date(value)) : 'Sem registros';
const dayLabel = (value: string) => date.format(new Date(`${value}T00:00:00Z`));

function Filter<T extends string | number>({ title, options, selected, onSelect }: {
  title: string;
  options: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.filter}>
      <Text style={styles.filterLabel}>{title}</Text>
      <View style={styles.options} accessibilityLabel={title}>
        {options.map(({ value, label }) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${label}${Platform.OS === 'web' && selected === value ? ', selecionado' : ''}`}
            accessibilityState={{ selected: selected === value }}
            onPress={() => onSelect(value)}
            style={[styles.option, selected === value && styles.optionSelected]}
          >
            <Text style={[styles.optionText, selected === value && styles.optionTextSelected]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

type TableRow = { key: string; cells: string[] };

function DataTable({ title, columns, rows }: { title: string; columns: string[]; rows: TableRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 600;
  return (
    <View style={styles.tableSection}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => setExpanded(!expanded)}
        style={styles.tableToggle}
      >
        <Text style={styles.textButton}>{expanded ? 'Recolher' : 'Ver'} {title}</Text>
      </Pressable>
      {expanded && (
        <View role="table" aria-label={title}>
          <View style={[styles.tableRow, styles.tableHeader, compact && styles.visuallyHidden]} role="row">
            {columns.map((column) => (
              <Text key={column} role="columnheader" style={[styles.tableCell, styles.tableHeading]}>{column}</Text>
            ))}
          </View>
          {rows.map(({ key, cells }) => (
            <View
              key={key}
              style={[styles.tableRow, compact && styles.compactRow]}
              role="row"
              accessible={Platform.OS !== 'web'}
              accessibilityLabel={Platform.OS !== 'web' ? cells.map((cell, index) => `${columns[index]}: ${cell}`).join(', ') : undefined}
            >
              {cells.map((cell, index) => (
                <Text key={columns[index]} role="cell" style={[styles.tableCell, compact && styles.compactCell]}>
                  {compact && <Text aria-hidden style={styles.tableHeading}>{columns[index]}{' · '}</Text>}
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function ActivityChart({ points }: { points: { key: string; label: string; value: number }[] }) {
  const maximum = Math.max(1, ...points.map((point) => point.value));
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={styles.chartBody}>
        <View style={styles.chartScale}>
          <Text style={styles.meta}>{number.format(maximum)}</Text>
          <Text style={styles.meta}>0</Text>
        </View>
        <View style={styles.chart}>
          {points.map(({ key, value }) => (
            <View key={key} style={styles.chartColumn}>
              <View style={[styles.chartBar, { height: value === 0 ? 0 : Math.max(2, (value / maximum) * 92) }]} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.chartAxis}>
        <Text style={styles.meta}>{points[0]?.label}</Text>
        {points.length > 1 && <Text style={styles.meta}>{points[points.length - 1].label}</Text>}
      </View>
    </View>
  );
}

function HealthSection({ health }: { health: AdminTelemetry['health'] }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Saúde da API</Text>
        <Text style={[styles.status, health.database_ready ? styles.statusReady : styles.statusUnavailable]}>
          {health.database_ready ? 'Banco e PostGIS prontos' : 'Banco sem prontidão PostGIS'}
        </Text>
      </View>
      <Text style={styles.meta}>Última requisição registrada · {latest(health.latest_at)}</Text>
      <View style={styles.metrics}>
        <Metric label="Requisições" value={number.format(health.requests)} />
        <Metric label="Taxa de erros 5xx" value={health.requests ? percent.format(health.server_errors / health.requests) : 'Sem amostras'} />
        <Metric label="Limites acionados (429)" value={number.format(health.rate_limited)} />
        <Metric label="Latência p95" value={latency(health.p95_ms)} />
      </View>
      <Text accessibilityRole="header" style={styles.subheading}>Requisições por dia</Text>
      {health.requests === 0 ? (
        <Text style={styles.meta}>Nenhuma requisição registrada neste período.</Text>
      ) : (
        <>
          <ActivityChart points={health.daily.map(({ date: key, requests: value }) => ({ key, label: dayLabel(key), value }))} />
          <DataTable
            title="dados diários da API"
            columns={['Data', 'Requisições', 'Erros 5xx', 'Limites 429', 'Latência p95']}
            rows={health.daily.map((row) => ({
              key: row.date,
              cells: [dayLabel(row.date), number.format(row.requests), number.format(row.server_errors), number.format(row.rate_limited), latency(row.p95_ms)],
            }))}
          />
          <DataTable
            title="dados por operação"
            columns={['Operação', 'Requisições', 'Erros 5xx', 'Limites 429', 'Latência p95']}
            rows={health.operations.map((row) => ({
              key: row.operation,
              cells: [row.operation, number.format(row.requests), number.format(row.server_errors), number.format(row.rate_limited), latency(row.p95_ms)],
            }))}
          />
        </>
      )}
    </View>
  );
}

function UsageSection({ usage, days }: {
  usage: AdminTelemetry['usage'];
  days: string[];
}) {
  const countsByDay = new Map<string, number>();
  const totals = { details: 0, maps: 0, contacts: 0 };
  for (const row of usage.daily) {
    countsByDay.set(row.date, (countsByDay.get(row.date) ?? 0) + row.count);
    if (row.event_type === 'route_detail_opened') totals.details += row.count;
    if (row.event_type === 'route_map_loaded') totals.maps += row.count;
    if (row.event_type.startsWith('contact_')) totals.contacts += row.count;
  }
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Uso do aplicativo</Text>
      <Text style={styles.meta}>Eventos consentidos · Último registro · {latest(usage.latest_at)}</Text>
      {countsByDay.size === 0 ? (
        <Text style={styles.empty}>Nenhum evento registrado neste período e plataforma.</Text>
      ) : (
        <>
          <View style={styles.metrics}>
            <Metric label="Aberturas de detalhes" value={number.format(totals.details)} />
            <Metric label="Mapas carregados" value={number.format(totals.maps)} />
            <Metric label="Cliques em contatos" value={number.format(totals.contacts)} />
          </View>
          <Text accessibilityRole="header" style={styles.subheading}>Eventos por dia</Text>
          <ActivityChart points={days.map((key) => ({ key, label: dayLabel(key), value: countsByDay.get(key) ?? 0 }))} />
          <DataTable
            title="dados diários de uso"
            columns={['Data', 'Plataforma', 'Evento', 'Total']}
            rows={usage.daily.map((row) => ({
              key: `${row.date}-${row.platform}-${row.event_type}`,
              cells: [dayLabel(row.date), platformLabel(row.platform), eventLabels[row.event_type] ?? row.event_type, number.format(row.count)],
            }))}
          />
          {usage.routes.length > 0 && (
            <DataTable
              title="dados por rota"
              columns={['Rota', 'Plataforma', 'Detalhes', 'Mapas']}
              rows={usage.routes.map((row) => ({
                key: `${row.route_id}-${row.platform}`,
                cells: [row.route_name, platformLabel(row.platform), number.format(row.detail_opened), number.format(row.map_loaded)],
              }))}
            />
          )}
          {usage.contacts.length > 0 && (
            <DataTable
              title="dados por canal de contato"
              columns={['Canal', 'Plataforma', 'Cliques']}
              rows={usage.contacts.map((row) => ({
                key: `${row.channel}-${row.platform}`,
                cells: [channelLabels[row.channel] ?? row.channel, platformLabel(row.platform), number.format(row.count)],
              }))}
            />
          )}
        </>
      )}
    </View>
  );
}

export function TelemetryDashboard() {
  const [days, setDays] = useState<TelemetryDays>(7);
  const [platform, setPlatform] = useState<TelemetryPlatform>('all');
  const { data, error, isError, isFetching, isPending, refetch } = useAdminTelemetry(days, platform);
  const accessDenied = error instanceof ApiClientError && (error.status === 401 || error.status === 403);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={styles.title}>Telemetria do app</Text>
        <Text style={styles.meta}>Acompanhe a saúde da API e os eventos de uso consentidos.</Text>
        <View style={styles.controls}>
          <Filter title="Período" selected={days} options={periods} onSelect={setDays} />
          <Filter title="Plataforma de uso" selected={platform} options={platforms} onSelect={setPlatform} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isFetching }}
            onPress={() => void refetch()}
            disabled={isFetching}
            style={[styles.refresh, isFetching && styles.refreshDisabled]}
          >
            <Text style={styles.refreshText}>{isFetching ? 'Atualizando…' : 'Atualizar painel'}</Text>
          </Pressable>
        </View>
        {data && !isError && (
          <Text accessibilityLiveRegion="polite" role="status" style={styles.meta}>
            Consulta atualizada em {latest(data.generated_at)} · Dias agrupados em UTC
          </Text>
        )}
      </View>
      {isPending && (
        <View accessibilityRole="progressbar" accessibilityLabel="Carregando telemetria" style={styles.notice}>
          <ActivityIndicator color="#12665A" />
          <Text style={styles.meta}>Carregando telemetria…</Text>
        </View>
      )}
      {isError && (
        <View accessibilityRole="alert" style={[styles.section, styles.error]}>
          <Text style={styles.subheading}>{accessDenied ? 'Acesso à telemetria negado' : 'Não foi possível carregar a telemetria'}</Text>
          <Text style={styles.meta}>{accessDenied ? 'Entre novamente com uma conta administradora global autorizada.' : 'Verifique sua conexão e tente atualizar o painel.'}</Text>
          {!accessDenied && (
            <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.tableToggle}>
              <Text style={styles.textButton}>Tentar novamente</Text>
            </Pressable>
          )}
        </View>
      )}
      {data && !isError && (
        <>
          <HealthSection key={days} health={data.health} />
          <UsageSection key={`${days}-${platform}`} usage={data.usage} days={data.health.daily.map((row) => row.date)} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 24, width: '100%', maxWidth: 1120, alignSelf: 'center' },
  hero: { paddingTop: 4, paddingBottom: 4, gap: 8 },
  title: { color: '#102B29', fontSize: 34, fontWeight: '800' },
  meta: { color: '#465E5B', fontSize: 14, lineHeight: 20 },
  empty: { color: '#465E5B', backgroundColor: '#EFF6F4', padding: 12, borderRadius: 8, fontSize: 14 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end', marginVertical: 8 },
  filter: { gap: 5 },
  filterLabel: { fontWeight: '700', color: '#163633', fontSize: 13 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  option: { borderWidth: 1, borderColor: '#A8BCB8', borderRadius: 8, paddingHorizontal: 11, minHeight: 44, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  optionSelected: { backgroundColor: '#12665A', borderColor: '#12665A' },
  optionText: { color: '#163633', fontSize: 14, fontWeight: '600' },
  optionTextSelected: { color: '#FFFFFF' },
  refresh: { backgroundColor: '#143E39', borderRadius: 8, paddingHorizontal: 13, minHeight: 44, justifyContent: 'center' },
  refreshDisabled: { opacity: 0.7 },
  refreshText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  section: { backgroundColor: '#FFFFFF', borderColor: '#D8E5E1', borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: '#102B29' },
  subheading: { fontSize: 16, fontWeight: '700', color: '#102B29' },
  status: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, fontWeight: '700', fontSize: 12 },
  statusReady: { backgroundColor: '#E4F4EE', color: '#175849' },
  statusUnavailable: { backgroundColor: '#FBE8E4', color: '#8B2F24' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, flexBasis: 135, backgroundColor: '#EFF6F4', padding: 12, borderRadius: 8, gap: 4 },
  metricLabel: { fontSize: 13, color: '#465E5B' },
  metricValue: { fontSize: 23, color: '#153B35', fontWeight: '800' },
  chartBody: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  chartScale: { height: 106, paddingTop: 4, justifyContent: 'space-between' },
  chart: { flex: 1, height: 106, flexDirection: 'row', alignItems: 'flex-end', gap: 1, paddingHorizontal: 3, borderBottomWidth: 1, borderBottomColor: '#A8BCB8' },
  chartColumn: { flex: 1, alignItems: 'center' },
  chartBar: { width: '100%', maxWidth: 42, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: '#16806D' },
  chartAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  tableSection: { borderTopColor: '#D8E5E1', borderTopWidth: 1 },
  tableToggle: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  textButton: { color: '#12665A', textDecorationLine: 'underline', fontSize: 14, fontWeight: '700' },
  tableRow: { flexDirection: 'row', flexWrap: 'nowrap', borderBottomColor: '#D8E5E1', borderBottomWidth: 1 },
  tableHeader: { backgroundColor: '#EFF6F4' },
  tableCell: { flex: 1, paddingHorizontal: 4, paddingVertical: 8, color: '#263D39', fontSize: 13 },
  tableHeading: { fontWeight: '800' },
  compactRow: { flexDirection: 'column', paddingVertical: 6 },
  compactCell: { paddingVertical: 3 },
  visuallyHidden: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 8 },
  error: { borderColor: '#C7877C' },
});
