import type { ReactNode } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDashed,
  Inbox,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from './api';
import type { Comment, Escalation, Indicator, Page } from './contracts';
import { date, label, number } from './format';
import { usePlants } from './queries';

export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function RefreshButton({ onClick, busy }: { onClick: () => void; busy?: boolean }) {
  return (
    <button className="button secondary" onClick={onClick} disabled={busy}>
      <RefreshCw size={15} className={busy ? 'spin' : ''} />
      Atualizar
    </button>
  );
}
export function Loading() {
  return (
    <div className="loading-area" role="status" aria-live="polite">
      <div className="loading-mark">
        <RefreshCw size={23} className="spin" />
      </div>
      <strong>Carregando dados da operação</strong>
      <p>Preparando as informações da sua consulta.</p>
    </div>
  );
}
export function ErrorState({ error, retry }: { error: Error; retry?: () => void }) {
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <div className="empty-state error-state" role="alert">
      <AlertCircle size={32} />
      <h2>{missing ? 'Registro não encontrado' : 'Não foi possível carregar os dados'}</h2>
      <p>{missing ? 'Este registro não existe ou não está disponível.' : error.message}</p>
      {retry && !missing && (
        <button className="button" onClick={retry}>
          <RefreshCw size={15} />
          Tentar novamente
        </button>
      )}
      <Link className="text-link" to="/dashboard">
        Voltar ao dashboard
      </Link>
    </div>
  );
}
export function Empty({
  title = 'Nenhum registro encontrado',
  description = 'Experimente ajustar os filtros para consultar outros registros.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="empty-state">
      <Inbox size={32} />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
const colorLabels: Record<string, [string, string]> = {
  VERDE: ['green', 'Dentro da faixa'],
  AMARELO: ['amber', 'Em atenção'],
  VERMELHO: ['red', 'Fora da faixa'],
  INDISPONIVEL: ['neutral', 'Indisponível'],
  CONCLUIDA: ['green', 'Concluída'],
  CONCLUIDO: ['green', 'Concluído'],
  ABERTO: ['amber', 'Aberto'],
  ABERTA: ['amber', 'Aberta'],
  EM_ANALISE: ['blue', 'Em análise'],
  EM_TRATATIVA: ['blue', 'Em tratativa'],
  EM_ANDAMENTO: ['blue', 'Em andamento'],
  CANCELADO: ['neutral', 'Cancelado'],
  CANCELADA: ['neutral', 'Cancelada'],
  ATRASADO: ['red', 'Em atraso'],
  EM_ATRASO: ['red', 'Em atraso'],
  NO_PRAZO: ['green', 'No prazo'],
  EM_ATENCAO: ['amber', 'Em atenção'],
};
export function Badge({ value }: { value: string | null | undefined }) {
  const [color, text] = colorLabels[value ?? ''] ?? ['neutral', label(value)];
  return (
    <span className={`badge ${color}`}>
      <span className="badge-dot" aria-hidden="true" />
      {text}
    </span>
  );
}
export function Level({ value }: { value: string | null }) {
  return <span className="level">{value || '—'}</span>;
}
export function PlantSelect({
  value,
  onChange,
  allowAll = true,
}: {
  value: string;
  onChange: (value: string) => void;
  allowAll?: boolean;
}) {
  const plants = usePlants();
  return (
    <label className="field">
      <span>Unidade industrial</span>
      <select
        aria-label="Unidade industrial"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={plants.isPending}
      >
        {allowAll && <option value="">Todas as unidades</option>}
        {!allowAll && !plants.data && <option value="">Carregando unidades…</option>}
        {plants.data?.itens.map((plant) => (
          <option key={plant.id} value={plant.id}>
            {plant.nome}
          </option>
        ))}
      </select>
      {plants.isError && (
        <span className="field-error">
          Não foi possível carregar as unidades.{' '}
          <button type="button" className="inline-button" onClick={() => void plants.refetch()}>
            Tentar novamente
          </button>
        </span>
      )}
    </label>
  );
}
export function LevelSelect({
  title,
  value,
  onChange,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{title}</span>
      <select aria-label={title} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos os níveis</option>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n}>N{n}</option>
        ))}
      </select>
    </label>
  );
}
export function Pagination({
  page,
  count,
  onChange,
}: {
  page?: Page;
  count: number;
  onChange: (page: string) => void;
}) {
  if (!page) return null;
  return (
    <div className="pagination">
      <span>
        {count} {count === 1 ? 'registro nesta página' : 'registros nesta página'}
      </span>
      <div>
        <button
          className="button secondary compact"
          disabled={page.pagina <= 1}
          onClick={() => onChange(String(page.pagina - 1))}
          aria-label="Página anterior"
        >
          <ArrowLeft size={15} />
          Anterior
        </button>
        <span className="page-number">Página {page.pagina}</span>
        <button
          className="button secondary compact"
          disabled={!page.tem_proxima}
          onClick={() => onChange(String(page.pagina + 1))}
          aria-label="Próxima página"
        >
          Próxima
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Comments({ comments }: { comments: Comment[] }) {
  if (!comments.length) return <p className="quiet-note">Nenhum comentário registrado.</p>;
  return (
    <ul className="comments">
      {comments.map((comment) => (
        <li key={comment.id}>
          <div className="avatar">{comment.autor?.slice(0, 1) || '?'}</div>
          <div>
            <div className="comment-heading">
              <strong>{comment.autor || 'Autor não informado'}</strong>
              <time>{date(comment.criado_em)}</time>
            </div>
            <p>{comment.texto}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
export function EscalationTrail({ items }: { items: Escalation[] }) {
  if (!items.length)
    return (
      <Empty
        title="Sem escalonamentos"
        description="Nenhum escalonamento foi registrado para este problema."
      />
    );
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={item.id}>
          <span className="timeline-marker" aria-hidden="true">
            <ArrowRight size={14} />
          </span>
          <div className="timeline-content">
            <div className="timeline-top">
              <span>
                <Level value={item.nivel_origem} />
                <ArrowRight size={14} />
                <Level value={item.nivel_destino} />
              </span>
              <time>{date(item.criado_em)}</time>
            </div>
            <p>{item.motivo || 'Motivo não informado'}</p>
            <small>
              Evento #{item.id}
              {item.campo_escalonado_id
                ? ` · Vinculado ao evento #${item.campo_escalonado_id}`
                : ' · Início da cadeia'}
            </small>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function IndicatorTable({ items }: { items: Indicator[] }) {
  if (!items.length)
    return (
      <Empty
        title="Sem indicadores disponíveis"
        description="Não há medições associadas a esta consulta."
      />
    );
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Indicador / período</th>
            <th>Realizado</th>
            <th>Valor efetivo</th>
            <th>Meta</th>
            <th>Acumulado</th>
            <th>Situação</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={`${item.medicao_id ?? item.indicador_id}-${index}`}>
              <td>
                <strong>{item.nome}</strong>
                <small>
                  {date(item.periodo)} · {label(item.tipo_periodo)}
                </small>
                {item.override_valor != null && (
                  <span className="sub-label">
                    Override: {number(item.override_valor)}
                    {item.justificativa_override ? ` · ${item.justificativa_override}` : ''}
                  </span>
                )}
                {item.override_situacao === 'INVALIDO' && (
                  <span className="field-error">Override inválido; realizado preservado</span>
                )}
              </td>
              <td>{number(item.real, item.unidade === '%' ? '%' : '')}</td>
              <td className="numeric strong">
                {number(item.valor_efetivo, item.unidade === '%' ? '%' : '')}
              </td>
              <td>{number(item.meta)}</td>
              <td>{number(item.acumulado)}</td>
              <td>
                <Badge value={item.semaforo} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Presence({ present }: { present: boolean }) {
  return (
    <span className={`presence ${present ? 'present' : ''}`}>
      {present ? <Check size={14} /> : <CircleDashed size={14} />}
      {present ? 'Presente' : 'Ausente'}
    </span>
  );
}
