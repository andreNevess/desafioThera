import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ApiError, get, queryString } from '../shared/api';
import { Badge, ErrorState, Pagination } from '../shared/ui';
import { date, duration, number } from '../shared/format';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { PiapsPage } from '../features/ocorrencias/OccurrencesPages';

afterEach(() => vi.unstubAllGlobals());

function renderPage(component: ReactNode, route = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{component}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Presentation preserves the meaning of data', () => {
  it('does not shift a calendar date into the previous day', () => {
    expect(date('2026-01-01')).toBe('01/01/2026');
    expect(date('2026-01-01T00:00:00')).toBe('01/01/2026');
  });
  it('distinguishes zero from unavailable values', () => {
    expect(number(0, '%')).toBe('0%');
    expect(number(null)).toBe('Não disponível');
    expect(number(Number.NaN)).toBe('Não disponível');
  });
  it('formats actual timer seconds without losing the remainder', () => {
    expect(duration(125)).toBe('2 min 5s');
    expect(duration(0)).toBe('0 min');
  });
  it('uses text as well as color for status and missing measurements', () => {
    const { rerender } = render(<Badge value="VERMELHO" />);
    expect(screen.getByText('Fora da faixa')).toBeInTheDocument();
    rerender(<Badge value="INDISPONIVEL" />);
    expect(screen.getByText('Indisponível')).toBeInTheDocument();
    expect(screen.queryByText('Dentro da faixa')).not.toBeInTheDocument();
  });
});

describe('Navigation and failures', () => {
  it('only enables pagination actions available on the server', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Pagination
        count={12}
        page={{ pagina: 1, tamanho: 12, tem_proxima: true }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(onChange).toHaveBeenCalledWith('2');
    rerender(
      <Pagination
        count={2}
        page={{ pagina: 2, tamanho: 12, tem_proxima: false }}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled();
  });
  it('offers recovery on server errors', () => {
    const retry = vi.fn();
    renderPage(
      <ErrorState
        error={new ApiError(503, 'Serviço temporariamente indisponível.')}
        retry={retry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Serviço temporariamente indisponível.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(retry).toHaveBeenCalledOnce();
  });
  it('presents a useful 404 without an ineffective retry action', () => {
    renderPage(<ErrorState error={new ApiError(404, 'Ausente')} retry={vi.fn()} />);
    expect(screen.getByText('Registro não encontrado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).not.toBeInTheDocument();
  });
});

describe('HTTP queries and server filters', () => {
  it('preserves false and zero while omitting empty filters', () => {
    expect(queryString({ top3: false, plantaId: '', pagina: 0, nivel: undefined })).toBe(
      'top3=false&pagina=0',
    );
  });
  it('propagates cancellation and safely handles non-JSON error responses', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('Unavailable', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const controller = new AbortController();
    await expect(get('/api/plantas', controller.signal)).rejects.toMatchObject({ status: 503 });
    expect(fetch).toHaveBeenCalledWith(
      '/api/plantas',
      expect.objectContaining({ signal: controller.signal }),
    );
  });
  it('finishes loading when the plant catalog is empty without requesting a blank dashboard', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ itens: [], total: 0 }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    renderPage(<DashboardPage />);
    expect(await screen.findByText('Nenhuma unidade cadastrada')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/plantas');
  });
  it('shows a recoverable dashboard error when the plant catalog fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ detail: 'Banco indisponível' }), { status: 503 }),
        ),
    );
    renderPage(<DashboardPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Banco indisponível');
    expect(screen.queryByText('Carregando dados da operação')).not.toBeInTheDocument();
  });
  it('sends Top 3 to the API and resets pagination rather than filtering the loaded page', async () => {
    const fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            itens: [],
            total: 0,
            paginacao: { pagina: 1, tamanho: 12, tem_proxima: false },
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    renderPage(<PiapsPage />, '/piaps?pagina=3&plantaId=2');
    await screen.findByText('Nenhum registro encontrado');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Apenas Top 3' }));
    expect(screen.getByRole('checkbox', { name: 'Apenas Top 3' })).toBeChecked();
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(
          ([path]) => path === '/api/piaps?plantaId=2&top3=true&pagina=1&tamanho=12',
        ),
      ).toBe(true),
    );
  });
});
