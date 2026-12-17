const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function number(value: number | null | undefined, suffix = ''): string {
  return value == null || !Number.isFinite(value)
    ? 'Não disponível'
    : `${decimal.format(value)}${suffix}`;
}

/** Period dates are calendar dates, not UTC instants. Do not convert them to local time. */
export function date(value: string | null | undefined): string {
  if (!value) return 'Não informado';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export function time(value: string | null | undefined): string {
  if (!value) return '—';
  return /T(\d{2}:\d{2})/.exec(value)?.[1] ?? value;
}

export function duration(seconds: number | null | undefined): string {
  if (seconds == null) return 'Não disponível';
  return `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60}s` : ''}`;
}

export function label(value: string | null | undefined): string {
  if (!value) return 'Não informado';
  const normalized = value.toLowerCase().replaceAll('_', ' ');
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}
