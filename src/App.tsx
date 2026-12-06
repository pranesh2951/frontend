import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppRouter } from '@/routes/AppRouter';
import { sentinelWs } from '@/services/websocket';
import { useSentinelStore } from '@/stores/sentinelStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const App: React.FC = () => {
  const autoConnectWebSocket = useSentinelStore((s) => s.settings.autoConnectWebSocket);

  useEffect(() => {
    sentinelWs.bindQueryClient(queryClient);
    if (autoConnectWebSocket) {
      sentinelWs.connect();
    }
    return () => {
      sentinelWs.disconnect();
    };
  }, [autoConnectWebSocket]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#0c1220',
            border: '1px solid #2c3f66',
            color: '#e6edf7',
            fontSize: '12px',
          },
        }}
      />
    </QueryClientProvider>
  );
};

export default App;
