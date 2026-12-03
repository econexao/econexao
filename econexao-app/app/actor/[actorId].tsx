import { DeveloperCredits } from '../../src/components/common/DeveloperCredits';
import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppHeader } from '../../src/components/common/AppHeader';
import { Badge } from '../../src/components/common/Badge';
import { EmptyStateView, ErrorStateView, LoadingView } from '../../src/components/common/UIStateViews';
import { GooglePlacePhoto } from '../../src/components/common/GooglePlacePhoto';
import { useActorDetailQuery } from '../../src/hooks/queries';
import { useMyFavoriteActorsQuery } from '../../src/hooks/queries';
import { useOptimisticFavoriteActor } from '../../src/hooks/useOptimisticFavoriteActor';
import { useAuth } from '../../src/hooks/useAuth';
import { theme } from '../../src/theme/theme';
import { makeAccessibleButton } from '../../src/utils/accessibility';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import type { ActorSummary } from '../../src/api/types';
import { recordUsageEvent } from '../../src/api/usageTelemetry';
import { MotionBlock } from '../../src/components/common/MotionBlock';

export default function ActorDetailScreen() {
  const router = useRouter();
  const { actorId = '', originId } = useLocalSearchParams<{
    actorId: string;
    originId?: string;
  }>();

  const actorQuery = useActorDetailQuery(actorId);
  const galleryRef = useRef<ScrollView>(null);
  const [galleryScrollX, setGalleryScrollX] = useState(0);
  const [galleryContentWidth, setGalleryContentWidth] = useState(0);
  const [galleryContainerWidth, setGalleryContainerWidth] = useState(0);
  const [loadedGalleryImages, setLoadedGalleryImages] = useState<Record<string, boolean>>({});
  const reducedMotion = useReducedMotion();
  const { user } = useAuth();
  const favoriteActorsQuery = useMyFavoriteActorsQuery(user?.id);
  const { toggleFavorite, isPending: isFavPending } = useOptimisticFavoriteActor();

  const actor = actorQuery.data;

  const openExternalLink = async (url: string, label: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Link Indisponível', `Não foi possível abrir o link de ${label}: ${url}`);
      }
    } catch {
      Alert.alert('Erro ao Abrir Link', `Ocorreu um erro ao tentar abrir ${label}.`);
    }
  };

  const handlePhoneCall = () => {
    if (!actor?.phone) return;
    const cleanPhone = actor.phone.replace(/[^\d+]/g, '');
    if (!cleanPhone) {
      Alert.alert('Telefone Inválido', 'O número de telefone informado não é válido.');
      return;
    }
    recordUsageEvent({ event_type: 'contact_phone_clicked' });
    openExternalLink(`tel:${cleanPhone}`, 'telefone');
  };

  const handleOpenWebsite = () => {
    if (!actor?.website) return;
    const url = actor.website.startsWith('http') ? actor.website : `https://${actor.website}`;
    recordUsageEvent({ event_type: 'contact_website_clicked' });
    openExternalLink(url, 'website');
  };

  const handleOpenInstagram = () => {
    if (!actor?.instagram) return;
    const handle = actor.instagram.replace(/^@/, '');
    const url = `https://instagram.com/${handle}`;
    openExternalLink(url, 'Instagram');
  };

  const handleOpenMap = () => {
    if (!actor?.latitude || !actor?.longitude) return;
    const lat = actor.latitude;
    const lng = actor.longitude;
    const label = encodeURIComponent(actor.name);
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${actor.google_place_id || ''}`;
    recordUsageEvent({ event_type: 'contact_map_clicked' });
    openExternalLink(url, 'mapa');
  };

  const handleSendEmail = () => {
    if (!actor?.email) return;
    const cleanEmail = actor.email.trim();
    if (!cleanEmail) return;
    openExternalLink(`mailto:${cleanEmail}`, 'e-mail');
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/(routes)');
    }
  };

  if (actorQuery.isPending) {
    return (
      <View style={styles.container}>
        <AppHeader
          showBack
          fallbackHref="/(tabs)/(routes)"
          onBackPress={handleBack}
          title="Detalhes do Local"
        />
        <LoadingView message="Carregando detalhes do estabelecimento..." />
      </View>
    );
  }

  if (actorQuery.isError || !actor) {
    return (
      <View style={styles.container}>
        <AppHeader
          showBack
          fallbackHref="/(tabs)/(routes)"
          onBackPress={handleBack}
          title="Detalhes do Local"
        />
        <ErrorStateView
          title="Local não encontrado"
          message="Não foi possível carregar as informações deste estabelecimento."
          onRetry={() => void actorQuery.refetch()}
        />
      </View>
    );
  }

  const greenSeal = actor.green_badge_status === 'verified';
  const categoryLabel = actor.category?.label || (actor as any).category_label || (actor as any).category_slug || 'Geral';
  const categorySlug = actor.category?.slug || (actor as any).category_slug || 'outros';
  const isFavorite = actor.is_favorite
    || (favoriteActorsQuery.data?.some((favorite) => favorite.id === actor.id) ?? false);
  const actorSummary: ActorSummary = {
    id: actor.id,
    slug: actor.slug,
    name: actor.name,
    category_slug: categorySlug,
    category_label: categoryLabel,
    address: actor.address,
    latitude: actor.latitude,
    longitude: actor.longitude,
    green_badge_status: actor.green_badge_status,
    verification_status: actor.verification_status,
    google_rating: actor.google_rating,
    cover_image_url: actor.cover_image_url,
    cover_media: actor.cover_media,
    is_favorite: isFavorite,
  };
  const coverImageUrl = actor.cover_media?.url ?? actor.cover_image_url;

  const hasAnyAction = Boolean(
    actor.phone ||
    (actor.latitude && actor.longitude) ||
    actor.instagram ||
    actor.website ||
    actor.email
  );

  return (
    <View style={styles.container}>
      <AppHeader
        showBack
        fallbackHref="/(tabs)/(routes)"
        onBackPress={handleBack}
        title={actor.name}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <MotionBlock staggerIndex={0}>
        {/* Cover / Image Banner */}
        <View style={styles.bannerContainer}>
          {coverImageUrl ? (
            <Image
              source={{ uri: coverImageUrl }}
              style={styles.bannerImage}
              resizeMode="cover"
              accessibilityLabel={actor.cover_media?.alt_text ?? `Imagem de ${actor.name}`}
            />
          ) : actor.id ? (
            <GooglePlacePhoto actorId={actor.id} alt={`Foto de ${actor.name}`} />
          ) : (
            <View style={styles.bannerPlaceholder} accessibilityLabel="Imagem não disponível">
              <Ionicons name="storefront-outline" size={48} color={theme.colors.brandSage} />
            </View>
          )}
          <View style={styles.bannerOverlay}>
            <View style={styles.badgeRow}>
              {greenSeal && <Badge type="greenSeal" label="Selo Verde Consciente" />}
              {actor.verification_status === 'verified' && (
                <Badge type="semturInventory" label="Inventário SEMTUR" />
              )}
            </View>

            {favoriteActorsQuery.isSuccess ? (
              <TouchableOpacity
                style={styles.favFloatingButton}
                onPress={() => toggleFavorite(actorSummary, isFavorite)}
                disabled={isFavPending}
                {...makeAccessibleButton(
                  isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'
                )}
              >
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={22}
                  color={isFavorite ? theme.colors.error : theme.colors.onSurface}
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Main Info */}
        <View style={styles.cardSection}>
          <View style={styles.categoryRatingRow}>
            <Text style={styles.categoryTag}>{categoryLabel.toUpperCase()}</Text>
            {actor.google_rating != null && (
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={14} color={theme.colors.brandSun} />
                <Text style={styles.ratingText}>
                  {actor.google_rating.toFixed(1)} Google
                  {actor.google_review_count ? ` (${actor.google_review_count})` : ''}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.title}>{actor.name}</Text>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={16} color={theme.colors.brandSage} />
            <Text style={styles.addressText}>
              {[actor.address, actor.city, actor.state_code].filter(Boolean).join(', ') ||
                'Endereço não informado'}
            </Text>
          </View>

          {/* Quick Actions (Ligar, Mapa, Instagram, Web, Email) */}
          {hasAnyAction && (
            <View style={styles.actionsContainer}>
              {Boolean(actor.phone) && (
                <TouchableOpacity
                  style={styles.actionChip}
                  onPress={handlePhoneCall}
                  {...makeAccessibleButton('Ligar para o local', `Abre o discador com o número ${actor.phone}`)}
                >
                  <Ionicons name="call" size={15} color={theme.colors.brandForest} />
                  <Text style={styles.actionChipText}>Ligar</Text>
                  <Ionicons name="open-outline" size={13} color={theme.colors.brandSage} style={styles.externalIcon} />
                </TouchableOpacity>
              )}

              {Boolean(actor.latitude && actor.longitude) && (
                <TouchableOpacity
                  style={[styles.actionChip, styles.actionChipPrimary]}
                  onPress={handleOpenMap}
                  {...makeAccessibleButton('Ver no mapa', 'Abre o Google Maps em aplicativo externo')}
                >
                  <Ionicons name="map" size={15} color={theme.colors.surfaceWhite} />
                  <Text style={[styles.actionChipText, styles.actionChipTextPrimary]}>Ver no mapa</Text>
                  <Ionicons name="open-outline" size={13} color={theme.colors.surfaceWhite} style={styles.externalIcon} />
                </TouchableOpacity>
              )}

              {Boolean(actor.instagram) && (
                <TouchableOpacity
                  style={styles.actionChip}
                  onPress={handleOpenInstagram}
                  {...makeAccessibleButton('Abrir Instagram', 'Abre o perfil no Instagram em aplicativo externo')}
                >
                  <Ionicons name="logo-instagram" size={15} color={theme.colors.brandForest} />
                  <Text style={styles.actionChipText}>Instagram</Text>
                  <Ionicons name="open-outline" size={13} color={theme.colors.brandSage} style={styles.externalIcon} />
                </TouchableOpacity>
              )}

              {Boolean(actor.website) && (
                <TouchableOpacity
                  style={styles.actionChip}
                  onPress={handleOpenWebsite}
                  {...makeAccessibleButton('Abrir Website', 'Abre o site oficial no navegador externo')}
                >
                  <Ionicons name="globe-outline" size={15} color={theme.colors.brandForest} />
                  <Text style={styles.actionChipText}>Website</Text>
                  <Ionicons name="open-outline" size={13} color={theme.colors.brandSage} style={styles.externalIcon} />
                </TouchableOpacity>
              )}

              {Boolean(actor.email) && (
                <TouchableOpacity
                  style={styles.actionChip}
                  onPress={handleSendEmail}
                  {...makeAccessibleButton('Enviar e-mail', `Abre o aplicativo de e-mail para ${actor.email}`)}
                >
                  <Ionicons name="mail-outline" size={15} color={theme.colors.brandForest} />
                  <Text style={styles.actionChipText}>E-mail</Text>
                  <Ionicons name="open-outline" size={13} color={theme.colors.brandSage} style={styles.externalIcon} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {hasAnyAction && Boolean(actor.description) && <View style={styles.cardDivider} />}

          {actor.description && (
            <Text style={styles.description}>{actor.description}</Text>
          )}
        </View>

        {/* SEMTUR Institutional Provenance Note (ADR 0014 §2.6) */}
        {actor.verification_status === 'verified' && (
          <View
            style={styles.semturSection}
            accessible
            accessibilityRole="text"
            accessibilityLabel="Origem dos dados: Inventário SEMTUR"
          >
            <View style={styles.semturHeader}>
              <Ionicons name="bookmark-outline" size={16} color="#334155" />
              <Text style={styles.semturTitle}>Inventário SEMTUR</Text>
            </View>
            <Text style={styles.semturDescription}>
              Este estabelecimento consta no Inventário Turístico divulgado pela Secretaria Municipal de Turismo de Santarém (SEMTUR). As informações refletem o registro público catalogado e estão sujeitas a alterações pelos responsáveis.
            </Text>
          </View>
        )}

        {/* Media Gallery */}
        {Boolean(actor.gallery && actor.gallery.length > 0) && (
          <View style={styles.cardSection}>
            <View style={styles.galleryHeader}>
              <Text style={styles.sectionTitle}>Galeria de Fotos</Text>
              {(actor.gallery?.length ?? 0) > 1 && (
                <View style={styles.galleryControls}>
                  <TouchableOpacity
                    disabled={galleryScrollX <= 4}
                    onPress={() => galleryRef.current?.scrollTo({ x: Math.max(0, galleryScrollX - 220), animated: !reducedMotion })}
                    style={[styles.galleryControl, galleryScrollX <= 4 && styles.galleryControlDisabled]}
                    {...makeAccessibleButton('Foto anterior do local', 'Mostra as fotos anteriores', galleryScrollX <= 4)}
                  ><Ionicons name="chevron-back" size={18} color={galleryScrollX > 4 ? theme.colors.brandDeep : theme.colors.outlineVariant} /></TouchableOpacity>
                  <TouchableOpacity
                    disabled={galleryScrollX >= Math.max(0, galleryContentWidth - galleryContainerWidth - 4)}
                    onPress={() => galleryRef.current?.scrollTo({ x: Math.min(Math.max(0, galleryContentWidth - galleryContainerWidth), galleryScrollX + 220), animated: !reducedMotion })}
                    style={[styles.galleryControl, galleryScrollX >= Math.max(0, galleryContentWidth - galleryContainerWidth - 4) && styles.galleryControlDisabled]}
                    {...makeAccessibleButton('Próxima foto do local', 'Mostra as próximas fotos', galleryScrollX >= Math.max(0, galleryContentWidth - galleryContainerWidth - 4))}
                  ><Ionicons name="chevron-forward" size={18} color={galleryScrollX < galleryContentWidth - galleryContainerWidth - 4 ? theme.colors.brandDeep : theme.colors.outlineVariant} /></TouchableOpacity>
                </View>
              )}
            </View>
            <ScrollView
              ref={galleryRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryScroller}
              onScroll={(event) => setGalleryScrollX(event.nativeEvent.contentOffset.x)}
              onLayout={(event) => setGalleryContainerWidth(event.nativeEvent.layout.width)}
              onContentSizeChange={(width) => setGalleryContentWidth(width)}
              scrollEventThrottle={16}
              accessibilityLabel={`Galeria com ${actor.gallery!.length} fotos de ${actor.name}`}
            >
              {actor.gallery!.map((item, index) => (
                <View key={item.url || index} style={styles.galleryItem}>
                  <Image
                    source={{ uri: item.derivatives?.card ?? item.url }}
                    resizeMode="cover"
                    onLoad={() => setLoadedGalleryImages((current) => ({ ...current, [item.url || String(index)]: true }))}
                    onError={() => setLoadedGalleryImages((current) => ({ ...current, [item.url || String(index)]: true }))}
                    style={[styles.galleryImage, loadedGalleryImages[item.url || String(index)] && styles.galleryImageLoaded]}
                    accessible
                    accessibilityLabel={item.alt_text || `Foto ${index + 1} de ${actor.name}`}
                  />
                  {item.credit ? (
                    <Text style={styles.galleryCredit} numberOfLines={1}>
                      Foto: {item.credit}
                    </Text>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {actor.cover_media?.credit ? (
          <Text style={styles.mediaCredit}>Crédito da imagem principal: {actor.cover_media.credit}</Text>
        ) : null}
        </MotionBlock>
        <DeveloperCredits />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surfaceBackground,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  bannerContainer: {
    height: 200,
    width: '100%',
    position: 'relative',
    backgroundColor: theme.colors.surfaceContainerLow,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceContainerLow,
  },
  bannerOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  favFloatingButton: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.card,
  },
  cardSection: {
    backgroundColor: theme.colors.surfaceWhite,
    marginTop: 12,
    marginHorizontal: theme.spacing.marginMobile,
    padding: theme.spacing.marginMobile,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(117, 155, 113, 0.15)',
    ...theme.shadows.card,
  },
  categoryRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
  },
  ratingText: {
    ...theme.typography.labelSm,
    color: '#92400E',
    fontWeight: '700',
    fontSize: 12,
  },
  categoryTag: {
    ...theme.typography.labelSm,
    color: theme.colors.brandForest,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  title: {
    ...theme.typography.headlineMd,
    color: theme.colors.brandDeep,
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  addressText: {
    ...theme.typography.bodySm,
    color: theme.colors.onSurfaceVariant,
    flex: 1,
  },
  description: {
    ...theme.typography.bodyMd,
    color: theme.colors.onSurface,
    lineHeight: 22,
  },
  semturSection: {
    backgroundColor: '#F8FAFC',
    marginTop: 12,
    marginHorizontal: theme.spacing.marginMobile,
    padding: 14,
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  semturHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  semturTitle: {
    ...theme.typography.labelMd,
    color: '#334155',
    fontWeight: '700',
  },
  semturDescription: {
    ...theme.typography.bodySm,
    color: '#475569',
    lineHeight: 18,
    fontSize: 12,
  },
  galleryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  galleryControls: { flexDirection: 'row', gap: 6 },
  galleryControl: { width: 36, height: 36, borderRadius: theme.radii.full, borderWidth: 1, borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surfaceWhite, alignItems: 'center', justifyContent: 'center' },
  galleryControlDisabled: { opacity: 0.4 },
  galleryScroller: {
    paddingVertical: 6,
    gap: 12,
  },
  galleryItem: {
    width: 220,
    backgroundColor: theme.colors.surfaceContainerLow,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(117, 155, 113, 0.15)',
  },
  galleryImage: {
    width: '100%',
    height: 140,
    opacity: 0.35,
  },
  galleryImageLoaded: { opacity: 1 },
  galleryCredit: {
    ...theme.typography.labelSm,
    color: theme.colors.onSurfaceVariant,
    fontSize: 11,
    padding: 6,
    backgroundColor: theme.colors.surfaceWhite,
  },
  sectionTitle: {
    ...theme.typography.headlineSm,
    color: theme.colors.brandForest,
    marginBottom: 12,
  },
  actionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.surfaceContainerLow,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: 'rgba(117, 155, 113, 0.25)',
    minHeight: theme.spacing.touchMin,
  },
  actionChipPrimary: {
    backgroundColor: theme.colors.brandForest,
    borderColor: theme.colors.brandForest,
  },
  actionChipText: {
    ...theme.typography.labelSm,
    color: theme.colors.brandForest,
    fontWeight: '600',
    fontSize: 13,
  },
  actionChipTextPrimary: {
    color: theme.colors.surfaceWhite,
  },
  externalIcon: {
    marginLeft: 2,
    opacity: 0.8,
  },
  cardDivider: {
    height: 1,
    backgroundColor: 'rgba(117, 155, 113, 0.12)',
    marginVertical: 12,
  },
  mediaCredit: {
    marginHorizontal: theme.spacing.marginMobile,
    marginTop: 8,
    ...theme.typography.labelSm,
    color: theme.colors.onSurfaceVariant,
    fontSize: 12,
  },
});
