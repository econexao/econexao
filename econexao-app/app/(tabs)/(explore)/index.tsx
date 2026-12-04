import { routeHref } from '../../../src/components/routes/routeLinks';
import { DeveloperCredits } from '../../../src/components/common/DeveloperCredits';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ImageBackground,
  Image,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { RegionSelectorModal } from '../../../src/components/common/RegionSelectorModal';
import { EmptyStateView, ErrorStateView, LoadingView } from '../../../src/components/common/UIStateViews';
import { MotionBlock } from '../../../src/components/common/MotionBlock';
import { ButtonSheen } from '../../../src/components/common/ButtonSheen';
import { RouteCarouselSection } from '../../../src/components/routes/RouteCarouselSection';
import { useApp } from '../../../src/hooks/useApp';
import { useAuth } from '../../../src/hooks/useAuth';
import { useResponsiveLayout } from '../../../src/hooks/useResponsiveLayout';
import { prefetchRouteData, prefetchRouteDetailOnly, useRegionsQuery, useRoutesQuery } from '../../../src/hooks/queries';
import { useOptimisticFavoriteRoute } from '../../../src/hooks/useOptimisticFavoriteRoute';
import { theme } from '../../../src/theme/theme';
import { makeAccessibleButton } from '../../../src/utils/accessibility';
import { isRouteAvailable, mergeRoutesWithPreviews } from '../../../src/constants/previewRoutes';
import { getRegionDisplayName } from '../../../src/components/routes/routeCoverImage';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useApp();
  const { user } = useAuth();
  const { isDesktop, isWide } = useResponsiveLayout();
  const [isRegionModalOpen, setIsRegionModalOpen] = useState(false);

  const regionsQuery = useRegionsQuery();

  const isAllRegions = !state.activeRegionId || state.activeRegionId === 'all';
  const activeRegion = isAllRegions
    ? null
    : regionsQuery.data?.find((r) => r.id === state.activeRegionId);
  const regionName = isAllRegions ? 'Todas as regiões' : (activeRegion ? getRegionDisplayName(activeRegion) : 'Região');
  const isAltamiraRegion = activeRegion?.slug === 'altamira-xingu';
  const hasNoRegions = regionsQuery.isSuccess && (regionsQuery.data?.length ?? 0) === 0;

  const queryRegionId = isAllRegions ? undefined : state.activeRegionId;
  const featuredQuery = useRoutesQuery(queryRegionId, { limit: 10 });
  const savedQuery = useRoutesQuery(queryRegionId, { saved: true }, user?.id);

  const { toggleFavorite } = useOptimisticFavoriteRoute();

  const savedRouteIds = new Set(savedQuery.data?.data.map((r) => r.id));

  const queryClient = useQueryClient();
  const featuredRoutes = useMemo(
    () => (featuredQuery.data ? mergeRoutesWithPreviews(featuredQuery.data.data ?? [], { isAltamiraRegion }) : []),
    [featuredQuery.data, isAltamiraRegion]
  );

  useEffect(() => {
    if (!featuredQuery.data?.data?.length || !queryClient) return;
    const availableRoutes = featuredRoutes.filter((r) => isRouteAvailable(r)).slice(0, 3);
    if (availableRoutes.length === 0) return;
    const timer = setTimeout(() => {
      for (const route of availableRoutes) {
        prefetchRouteDetailOnly(queryClient, route.id);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [featuredQuery.data?.data, featuredRoutes, queryClient]);

  return (
    <View style={styles.screenContainer}>
      <ImageBackground
        source={require('../../../assets/images/econexao-fundo-B.webp')}
        style={styles.fullScreenBackground}
        resizeMode="cover"
        accessible={false}
      >
        {/* Scrim Overlay contínuo com escurecimento progressivo para legibilidade AAA */}
        <View style={[styles.scrimOverlay, isDesktop && styles.scrimOverlayDesktop]} />

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isDesktop && styles.scrollContentDesktop,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Espaçamento superior com respeito a safe-area para respiro no banner */}
          <View style={[styles.heroTopSpacer, { height: Math.max(insets.top + 20, isDesktop ? 44 : 32) }]} />

          {/* Bloco do Hero com MotionBlock */}
          <MotionBlock style={[styles.heroBlock, isDesktop && styles.heroBlockDesktop]}>
            <View style={[styles.heroLogoContainer, isDesktop && styles.heroLogoContainerDesktop]}>
              <Image
                source={require('../../../assets/images/logo-horizontal.png')}
                style={[styles.heroLogo, isDesktop && styles.heroLogoDesktop]}
                resizeMode="contain"
                accessibilityLabel="ECOnexão Turismo de Experiência"
                accessible={true}
              />
            </View>

            <View style={[styles.heroTextContainer, isDesktop && styles.heroTextContainerDesktop]}>
              <View accessible accessibilityRole="header" accessibilityLabel="Descubra destinos, viva experiências.">
                <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>Descubra destinos,</Text>
                <Text style={[styles.heroScript, isDesktop && styles.heroScriptDesktop]}>viva experiências.</Text>
              </View>
            </View>

            <View style={[styles.heroControls, isDesktop && styles.heroControlsDesktop]}>
              {/* Pílula de seleção de região */}
              <TouchableOpacity
                style={[styles.regionSelectorPill, isDesktop && styles.regionSelectorPillDesktop]}
                onPress={() => setIsRegionModalOpen(true)}
                {...makeAccessibleButton(
                  `Região atual: ${regionName}`,
                  'Toque para selecionar outra região'
                )}
              >
                <Ionicons
                  name={isAllRegions ? 'globe-outline' : 'location-sharp'}
                  size={17}
                  color={theme.colors.surfaceWhite}
                />
                <Text style={styles.regionPillText} numberOfLines={1}>
                  {regionName}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.surfaceWhite} />
              </TouchableOpacity>

              {/* Botão de ação primário CTA */}
              <TouchableOpacity
                style={[styles.ctaButton, isDesktop && styles.ctaButtonDesktop]}
                onPress={() => router.push('/(tabs)/(routes)')}
                {...makeAccessibleButton('Descobrir rotas', 'Navega para o catálogo de rotas')}
              >
                <ButtonSheen />
                <Text style={styles.ctaButtonText}>Descobrir Rotas</Text>
                <Ionicons name="arrow-forward" size={18} color={theme.colors.onPrimary} />
              </TouchableOpacity>
            </View>
          </MotionBlock>

          {/* Seção 1: Rotas em Destaque */}
          {featuredRoutes.length > 0 ? (
            <RouteCarouselSection
              title="Rotas em Destaque"
              variant="onImage"
              routes={featuredRoutes}
              savedRouteIds={savedRouteIds}
              onSelectRoute={(route) => {
                if (isRouteAvailable(route)) {
                  router.push(routeHref(route.id, route.slug));
                }
              }}
              onToggleFavorite={(route, currentFav) => {
                if (isRouteAvailable(route)) {
                  toggleFavorite(route, currentFav);
                }
              }}
              onPrefetchRoute={(routeId) => {
                if (queryClient) {
                  prefetchRouteData(queryClient, routeId);
                }
              }}
            />
          ) : (
            <View style={styles.carouselSection}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitleOnImage}>Rotas em Destaque</Text>
              </View>
              {featuredQuery.isPending && !featuredQuery.data ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <LoadingView message="Carregando rotas em destaque..." />
                </View>
              ) : featuredQuery.isError && !featuredQuery.data ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <ErrorStateView
                    message="Não foi possível carregar as rotas em destaque."
                    onRetry={() => void featuredQuery.refetch()}
                  />
                </View>
              ) : regionsQuery.isError ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <ErrorStateView
                    message="Não foi possível carregar as regiões disponíveis."
                    onRetry={() => void regionsQuery.refetch()}
                  />
                </View>
              ) : hasNoRegions ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <EmptyStateView
                    title="Nenhuma região disponível"
                    message="O ambiente ainda não possui regiões cadastradas."
                  />
                </View>
              ) : (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <EmptyStateView
                    title="Nenhuma rota em destaque"
                    message="Não há rotas cadastradas para a região selecionada."
                  />
                </View>
              )}
            </View>
          )}

          {/* Seção 2: Rotas Salvas */}
          {savedQuery.data?.data && savedQuery.data.data.length > 0 ? (
            <RouteCarouselSection
              title="Rotas Salvas"
              variant="onImage"
              routes={savedQuery.data.data}
              savedRouteIds={savedRouteIds}
              seeAllLink={{
                label: 'Ver todas',
                hint: 'Navega para a lista de rotas salvas no perfil',
                onPress: () => router.push('/(tabs)/(profile)/favorite-routes'),
              }}
              onSelectRoute={(route) => {
                router.push(routeHref(route.id, route.slug));
              }}
              onToggleFavorite={(route) => {
                toggleFavorite(route, true);
              }}
              onPrefetchRoute={(routeId) => {
                if (queryClient) {
                  prefetchRouteData(queryClient, routeId);
                }
              }}
            />
          ) : (
            <View style={styles.carouselSection}>
              <View style={[styles.sectionHeaderRow, isDesktop && styles.sectionHeaderRowDesktop]}>
                <Text style={styles.sectionTitleOnImage}>Rotas Salvas</Text>
              </View>
              {savedQuery.isPending ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <LoadingView message="Carregando rotas salvas..." />
                </View>
              ) : savedQuery.isError ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <ErrorStateView
                    message="Não foi possível carregar suas rotas salvas."
                    onRetry={() => void savedQuery.refetch()}
                  />
                </View>
              ) : regionsQuery.isError ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <ErrorStateView
                    message="Não foi possível carregar as regiões disponíveis."
                    onRetry={() => void regionsQuery.refetch()}
                  />
                </View>
              ) : hasNoRegions ? (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <EmptyStateView
                    title="Nenhuma região disponível"
                    message="Cadastre uma região para explorar e salvar rotas."
                  />
                </View>
              ) : (
                <View style={[styles.stateWrapper, isDesktop && styles.stateWrapperDesktop]}>
                  <EmptyStateView
                    title="Nenhuma rota salva"
                    message="Explore as rotas e toque no marcador para salvar seus destinos preferidos."
                    illustration={require('../../../assets/images/saved-routes-empty.png')}
                  />
                </View>
              )}
            </View>
          )}
          <DeveloperCredits />
        </ScrollView>
      </ImageBackground>

      <RegionSelectorModal
        visible={isRegionModalOpen}
        onClose={() => setIsRegionModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: theme.colors.surfaceBackground,
  },
  fullScreenBackground: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  scrimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 33, 8, 0.48)',
  },
  scrollContent: {
    paddingBottom: 72,
  },
  heroTopSpacer: {
    height: 24,
  },
  heroBlock: {
    paddingHorizontal: theme.spacing.marginMobile,
    gap: 16,
    marginBottom: 36,
  },
  heroLogoContainer: {
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 16,
    width: '100%',
    maxWidth: 340,
    position: 'relative',
  },
  heroLogo: {
    width: '100%',
    height: 110,
  },
  heroTextContainer: {
    gap: 10,
  },
  heroTitle: {
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
    color: theme.colors.surfaceWhite,
    fontWeight: '700',
    fontSize: 32,
    lineHeight: 39,
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  heroScript: {
    color: theme.colors.surfaceWhite,
    fontFamily: 'MarckScript_400Regular',
    fontSize: 40,
    lineHeight: 48,
    marginTop: -8,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  heroSubtitle: {
    ...theme.typography.bodyMd,
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 15,
    lineHeight: 22,
    maxWidth: '90%',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroControls: {
    gap: 14,
    marginTop: 16,
  },
  regionSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  regionPillText: {
    ...theme.typography.labelSm,
    color: theme.colors.surfaceWhite,
    fontWeight: '600',
    fontSize: 14,
  },
  regionSelectorPillDesktop: { alignSelf: 'center' },
  ctaButton: {
    position: 'relative',
    backgroundColor: theme.colors.brandForest,
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: theme.radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  ctaButtonText: {
    ...theme.typography.titleMd,
    color: theme.colors.onPrimary,
    fontWeight: '700',
    fontSize: 16,
  },
  carouselSection: {
    marginBottom: 32,
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.marginMobile,
  },
  sectionTitleOnImage: {
    ...theme.typography.headlineMd,
    color: theme.colors.surfaceWhite,
    fontWeight: '700',
    fontSize: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  seeAllLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllTextOnImage: {
    ...theme.typography.labelSm,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
    fontSize: 13,
  },
  carouselScroll: {
    paddingHorizontal: theme.spacing.marginMobile,
    paddingVertical: 4,
  },
  stateWrapper: {
    marginHorizontal: theme.spacing.marginMobile,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: theme.radii.xl,
    padding: 16,
  },
  scrimOverlayDesktop: {
    backgroundColor: 'rgba(8, 22, 6, 0.68)',
  },
  scrollContentDesktop: {
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 32,
    paddingBottom: 140,
  },
  heroBlockDesktop: {
    paddingHorizontal: 0,
    marginBottom: 44,
    alignItems: 'center',
    alignSelf: 'center',
  },
  heroLogoContainerDesktop: {
    maxWidth: 420,
    marginBottom: 20,
    alignItems: 'center',
    alignSelf: 'center',
  },
  heroLogoDesktop: {
    width: '100%',
    height: 135,
  },
  heroTextContainerDesktop: {
    alignItems: 'center',
  },
  heroTitleDesktop: {
    fontSize: 44,
    lineHeight: 54,
    maxWidth: 720,
    textAlign: 'center',
  },
  heroScriptDesktop: { fontSize: 55, lineHeight: 65, textAlign: 'center', marginTop: -10 },
  heroControlsDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 20,
    marginTop: 20,
  },
  ctaButtonDesktop: {
    maxWidth: 320,
    paddingVertical: 16,
    paddingHorizontal: 28,
  },
  sectionHeaderRowDesktop: {
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 0,
  },
  stateWrapperDesktop: {
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
    marginHorizontal: 0,
    padding: 28,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
});
