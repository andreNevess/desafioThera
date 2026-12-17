import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './app/Layout';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { MeetingsPage, MeetingPage } from './features/reunioes/MeetingsPage';
import { PiapsPage, PiapPage, EscalationsPage } from './features/ocorrencias/OccurrencesPages';
import { ErrorState } from './shared/ui';
import { ApiError } from './shared/api';
import './app/styles.css';

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 1,
      refetchOnWindowFocus: false,
    },
  },
});
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="reunioes" element={<MeetingsPage />} />
            <Route path="reunioes/:id" element={<MeetingPage />} />
            <Route path="piaps" element={<PiapsPage />} />
            <Route path="piaps/:id" element={<PiapPage />} />
            <Route path="escalonamentos" element={<EscalationsPage />} />
            <Route
              path="*"
              element={<ErrorState error={new ApiError(404, 'Página não encontrada')} />}
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
