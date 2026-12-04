import React from 'react';
import { Slot, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient, ApiClientError } from '../../../src/api/client';
import { queryKeys } from '../../../src/api/queryKeys';
import { AppHeader } from '../../../src/components/common/AppHeader';
import { EmptyStateView, ErrorStateView, LoadingView } from '../../../src/components/common/UIStateViews';
import { ResolvedRouteContext } from '../../../src/components/routes/ResolvedRouteContext';
import { routeSlugFromSegment } from '../../../src/components/routes/routeLinks';

export default function PublicRouteLayout() {
  const router = useRouter();
  const { routeSlug } = useLocalSearchParams<{ routeSlug: string }>();
  const slug = routeSlugFromSegment(routeSlug ?? '');
  const queryClient = useQueryClient();
  const route = useQuery({
    queryKey: queryKeys.routes.bySlug(slug),
    queryFn: async ({ signal }) => {
      const response = await apiClient.getRouteDetailBySlug(slug, signal);
      queryClient.setQueryData(queryKeys.routes.detail(response.data.id), response);
      return { id: response.data.id, slug: response.data.slug };
    },
    staleTime: 5 * 60 * 1000,
  });

  if (route.isPending) return <LoadingView message="Carregando rota..." />;

  const missing = route.error instanceof ApiClientError && route.error.status === 404;
  if (!route.data || missing) {
    return (
      <>
        <AppHeader
          showBack
          title="Detalhes da rota"
          fallbackHref="/(tabs)/(routes)"
          onBackPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/(routes)')}
        />
        {missing ? (
          <EmptyStateView title="Rota não encontrada" message="Confira o endereço ou volte à lista de rotas." />
        ) : (
          <ErrorStateView message="Não foi possível carregar a rota." onRetry={() => void route.refetch()} />
        )}
      </>
    );
  }

  return (
    <ResolvedRouteContext.Provider value={route.data}>
      <Slot />
    </ResolvedRouteContext.Provider>
  );
}
