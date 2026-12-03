import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme/theme';
import type { RouteSummary } from '../../api/types';
import { Badge } from '../common/Badge';
import { makeAccessibleButton } from '../../utils/accessibility';
import { getRouteCoverImage, getRouteDisplayName, getRouteCity } from './routeCoverImage';
import { getRouteAvailability } from '../../constants/previewRoutes';

interface RouteCardProps {
  route: RouteSummary;
  onPress?: () => void;
  onPrefetch?: () => void;
  onToggleFavorite?: () => void;
  isFavorite?: boolean;
}

export const RouteCard: React.FC<RouteCardProps> = ({
  route,
  onPress,
  onPrefetch,
  onToggleFavorite,
  isFavorite = false,
}) => {
  const coverImage = getRouteCoverImage(route);
  const displayTitle = getRouteDisplayName(route);
  const displayCity = getRouteCity(route);

  const availability = getRouteAvailability(route);
  const isAvailable = availability === 'available' && Boolean(onPress);
  const isUpcoming = availability === 'upcoming';
  const isUnavailable = availability === 'temporarily_unavailable';

  const accessibilityLabel = isUpcoming
    ? `Rota ${displayTitle}, ${displayCity}, ${route.state_code}. Em breve: conteúdo ainda não publicado, não disponível para navegação.`
    : isUnavailable
    ? `Rota ${displayTitle}, ${displayCity}, ${route.state_code}. Temporariamente indisponível para navegação.`
    : `Rota ${displayTitle}, ${displayCity}, ${route.state_code}`;

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.cardPressable}
        onPress={isAvailable ? onPress : undefined}
        onPressIn={isAvailable ? onPrefetch : undefined}
        onHoverIn={isAvailable ? onPrefetch : undefined}
        disabled={!isAvailable}
        accessibilityRole={isAvailable ? 'button' : 'none'}
        {...(isAvailable
          ? makeAccessibleButton(
              `Rota ${displayTitle}`,
              `${displayCity}, ${route.state_code}. Toque para ver os detalhes.`
            )
          : {
              accessible: true,
              accessibilityLabel,
            })}
      >
        <View style={styles.imageContainer}>
          {coverImage ? (
            <Image
              source={coverImage}
              style={styles.image}
              resizeMode="cover"
              accessibilityLabel={`Imagem da rota ${displayTitle}`}
            />
          ) : (
            <View style={styles.imagePlaceholder} accessibilityLabel="Imagem da rota não disponível">
              <Ionicons name="map-outline" size={44} color={theme.colors.brandSage} />
            </View>
          )}
          <View style={styles.gradientOverlay} />

          <View style={styles.topRow}>
            <View style={styles.badgesContainer}>
              {route.is_verified && <Badge type="verified" label="Verificada" />}
              {isUpcoming && <Badge type="upcoming" label="Em breve" />}
              {isUnavailable && <Badge type="temporarilyUnavailable" label="Temporariamente indisponível" />}
            </View>
          </View>

          <View style={styles.bottomOverlayContent}>
            <View style={styles.locationRow}>
              <Ionicons name="location-sharp" size={14} color={theme.colors.onPrimaryContainer} />
              <Text style={styles.locationText}>
                {[displayCity, route.state_code].filter(Boolean).join(', ')}
              </Text>
            </View>
            <Text style={styles.title}>{displayTitle}</Text>
          </View>
        </View>
      </Pressable>

      {isAvailable && onToggleFavorite && (
        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          {...makeAccessibleButton(
            isFavorite ? 'Remover dos favoritos' : 'Salvar rota nos favoritos'
          )}
        >
          <Ionicons
            name={isFavorite ? 'bookmark' : 'bookmark-outline'}
            size={20}
            color={isFavorite ? theme.colors.brandForest : theme.colors.onSurface}
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surfaceWhite,
    borderRadius: theme.radii.xl,
    overflow: 'hidden',
    marginBottom: theme.spacing.stackMd,
    position: 'relative',
    ...theme.shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(117, 155, 113, 0.15)',
  },
  cardPressable: {
    width: '100%',
  },
  imageContainer: {
    height: 220,
    width: '100%',
    position: 'relative',
    justifyContent: 'space-between',
    padding: theme.spacing.marginMobile,
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceContainerLow,
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(28, 59, 15, 0.45)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  badgesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  favoriteButton: {
    position: 'absolute',
    top: theme.spacing.marginMobile,
    right: theme.spacing.marginMobile,
    width: 38,
    height: 38,
    borderRadius: theme.radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  bottomOverlayContent: {
    zIndex: 10,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  locationText: {
    ...theme.typography.labelSm,
    color: theme.colors.onPrimaryContainer,
    fontWeight: '700',
  },
  title: {
    ...theme.typography.headlineMd,
    color: theme.colors.surfaceWhite,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...theme.typography.labelSm,
    color: 'rgba(255, 255, 255, 0.9)',
  },
});
