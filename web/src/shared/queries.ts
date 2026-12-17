import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { get } from './api';
import type { ListResult, Plant } from './contracts';

export function usePlants() {
  return useQuery({
    queryKey: ['plantas'],
    queryFn: ({ signal }) => get<ListResult<Plant>>('/api/plantas', signal),
    staleTime: 300_000,
  });
}

export function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'pagina') next.delete('pagina');
    if (key === 'plantaId' || key === 'dias') next.delete('snapshot');
    setParams(next);
  };
  const page = Number(params.get('pagina') || '1');
  return { params, set, page: Number.isSafeInteger(page) && page > 0 ? page : 1 };
}
