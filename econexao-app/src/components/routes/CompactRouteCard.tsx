import { View, Text, StyleSheet, TouchableOpacity, Pressable, Image, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../theme/theme';
import type { RouteSummary } from '../../api/types';
import { Badge } from '../common/Badge';
import { makeAccessibleButton } from '../../utils/accessibility';
import { getRouteCoverImage, getRouteDisplayName, getRouteCity } from './routeCoverImage';
import { getRouteAvailability } from '../../constants/previewRoutes';

interface CompactRouteCardProps {
  route: RouteSummary;
  onPress?: () => void;
  onPrefetch?: () => void;
  onToggleFavorite?: () => void;
  isFavorite?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const CompactRouteCard: React.FC<CompactRouteCardProps> = ({
  route,
  onPress,
  onPrefetch,
  onToggleFavorite,
  isFavorite = false,
  style,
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
    <View style={[styles.card, style]}>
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
            <View style={styles.imagePlaceholder}>
              <Ionicons name="map-outline" size={36} color={theme.colors.brandSage} />
            </View>
          )}
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.88)']} locations={[0.35, 0.65, 1]} style={styles.gradientOverlay} pointerEvents="none" />

          <View style={styles.topRow}>
            <View style={styles.badgesContainer}>
              {route.is_verified && <Badge type="verified" label="Verificada" />}
              {isUpcoming && <Badge type="upcoming" label="Em breve" />}
              {isUnavailable && <Badge type="temporarilyUnavailable" label="Temporariamente indisponível" />}
            </View>
          </View>
        <View style={styles.contentContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {displayTitle}
          </Text>

          <View style={styles.footerRow}>
            <View style={styles.infoBadge}>
              <Ionicons name="location-sharp" size={14} color={theme.colors.onPrimaryContainer} />
              <Text style={styles.infoText} numberOfLines={1}>
                {[displayCity, route.state_code].filter(Boolean).join(', ')}
              </Text>
            </View>
          </View>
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
            size={18}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 240,
    backgroundColor: theme.colors.surfaceWhite,
    borderRadius: theme.radii.xl,
    overflow: 'hidden',
    position: 'relative',
    ...theme.shadows.card,
    borderWidth: 1,
    borderColor: 'rgba(117, 155, 113, 0.2)',
    marginRight: theme.spacing.stackMd,
  },
  cardPressable: {
    width: '100%',
  },
  imageContainer: {
    height: 206,
    width: '100%',
    position: 'relative',
    backgroundColor: theme.colors.brandDeep,
    justifyContent: 'space-between',
    padding: 8,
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
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.brandForest,
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 5,
  },
  badgesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  favoriteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: theme.radii.full,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  contentContainer: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 2,
  },
  title: {
    ...theme.typography.titleMd,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    lineHeight: 20,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoText: {
    ...theme.typography.labelSm,
    color: theme.colors.onPrimaryContainer,
    fontSize: 12,
    fontWeight: '700',
  },
});
