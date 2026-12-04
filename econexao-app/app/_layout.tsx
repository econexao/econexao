import React, { useContext, useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
  HankenGrotesk_800ExtraBold,
} from '@expo-google-fonts/hanken-grotesk';
import { AppContextProvider } from '../src/state/AppContext';
import { LoadingView, ErrorStateView } from '../src/components/common/UIStateViews';
import { SignedOutScreen } from '../src/components/auth/SignedOutScreen';
import { theme } from '../src/theme/theme';
import { AuthContext, AuthProvider } from '../src/auth/AuthProvider';
import { ServerStateProvider } from '../src/api/ServerStateProvider';
import { queryClient } from '../src/api/queryClient';
import { territorialQueries } from '../src/hooks/queries';
import { NetworkStatusBar } from '../src/components/common/NetworkStatusBar';
import { ErrorBoundary } from '../src/components/common/ErrorBoundary';

function LayoutContent() {
  return (
    <>
      <StatusBar style="dark" />
      <NetworkStatusBar />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.surfaceBackground },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="route/[routeId]/index" options={{ headerShown: false }} />
        <Stack.Screen name="route/[routeId]/map" options={{ headerShown: false }} />
        <Stack.Screen name="route/[routeId]/catalog" options={{ headerShown: false }} />
        <Stack.Screen name="rota/[routeSlug]" options={{ headerShown: false }} />
        <Stack.Screen name="actor/[actorId]" options={{ headerShown: false }} />
        <Stack.Screen
          name="admin/index"
          options={{ headerShown: false, title: 'Painel Editorial' }}
        />
      </Stack>
    </>
  );
}
function AuthGate({ children }: React.PropsWithChildren) {
  const auth = useContext(AuthContext);
  if (!auth || auth.status === 'initializing') {
    return <LoadingView message="Criando uma sessão segura..." />;
  }
  if (auth.status === 'signed_out') {
    return <SignedOutScreen onContinueAsGuest={auth.retry} />;
  }
  if (auth.status === 'error') {
    return (
      <ErrorStateView
        title="Erro de Conexão"
        message={auth.error?.message ?? 'Não foi possível iniciar sua sessão. Verifique sua conexão e tente novamente.'}
        onRetry={auth.retry}
      />
    );
  }
  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Allura_400Regular: require('../assets/fonts/allura/Allura-Regular.ttf'),
    MarckScript_400Regular: require('../assets/fonts/marckscript/MarckScript-Regular.ttf'),
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
  });

  useEffect(() => {
    if (process.env.NODE_ENV !== 'test') {
      void queryClient.prefetchQuery(territorialQueries.regions());
      void queryClient.prefetchQuery(territorialQueries.routes(undefined, { limit: 10 }));
    }
  }, []);

  if (!fontsLoaded) {
    return <LoadingView message="Carregando tipografia e recursos do ECOnexão..." />;
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AuthProvider>
          <ServerStateProvider>
            <AuthGate>
              <AppContextProvider>
                <LayoutContent />
              </AppContextProvider>
            </AuthGate>
          </ServerStateProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
