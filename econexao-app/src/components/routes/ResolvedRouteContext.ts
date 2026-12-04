import { createContext, useContext } from 'react';

export const ResolvedRouteContext = createContext<{ id: string; slug: string } | null>(null);

export function useResolvedRoute(legacyId: string) {
  return useContext(ResolvedRouteContext) ?? { id: legacyId, slug: undefined };
}
