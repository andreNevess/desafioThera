import { startTransition, useOptimistic } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Flag,
  GitBranch,
  MapPin,
  UserRound,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { get, queryString } from '../../shared/api';
import type { Escalation, ListResult, Piap } from '../../shared/contracts';
import { date } from '../../shared/format';
import { useFilters, usePlants } from '../../shared/queries';
import {
  Badge,
  Comments,
  Empty,
  ErrorState,
  EscalationTrail,
  Level,
  LevelSelect,
  Loading,
  PageHeading,
  Pagination,
  Panel,
  PlantSelect,
  RefreshButton,
} from '../../shared/ui';

function PiapFlags({ piap }: { piap: Piap }) {
  return (
    <div className="flags">
      {piap.top3 && (
        <span className="flag priority">
          <Flag size={12} />
          Top 3
        </span>
      )}
      {piap.go_and_see && <span className="flag">Go & See</span>}
      {piap.suporte_solicitado && <span className="flag">Suporte solicitado</span>}
    </div>
  );
}

export function PiapsPage() {
  const filters = useFilters();
  const plants = usePlants();
  const plant = filters.params.get('plantaId') || '',
    status = filters.params.get('status') || '',
    top3 = filters.params.get('top3') || '';
  const [top3Checked, setTop3Checked] = useOptimistic(top3 === 'true');
  const query = queryString({ plantaId: plant, status, top3, pagina: filters.page, tamanho: 12 });
  const result = useQuery({
    queryKey: ['piaps', query],
    queryFn: ({ signal }) => get<ListResult<Piap>>(`/api/piaps?${query}`, signal),
  });
  return (
    <>
      <PageHeading
        eyebrow="GESTÃO DE DESVIOS"
        title="PIAPS"
        description="Problema, impacto e ação imediata. Clareza para tratar cada desvio."
      >
        <RefreshButton onClick={() => void result.refetch()} busy={result.isFetching} />
      </PageHeading>
      <div className="filters">
        <PlantSelect value={plant} onChange={(value) => filters.set('plantaId', value)} />
        <label className="field">
          <span>Situação</span>
          <select value={status} onChange={(e) => filters.set('status', e.target.value)}>
            <option value="">Todas as situações</option>
            <option value="ABERTO">Aberto</option>
            <option value="EM_ANALISE">Em análise</option>
            <option value="EM_TRATATIVA">Em tratativa</option>
            <option value="CONCLUIDO">Concluído</option>
          </select>
        </label>
        <label className="checkbox-filter">
          <input
            type="checkbox"
            checked={top3Checked}
            onChange={(e) => {
              const checked = e.target.checked;
              // Keep the control responsive while the URL navigation is transitioning.
              startTransition(() => {
                setTop3Checked(checked);
                filters.set('top3', checked ? 'true' : '');
              });
            }}
          />
          <Flag size={15} />
          <span>Apenas Top 3</span>
        </label>
      </div>
      {result.isPending ? (
        <Loading />
      ) : result.isError ? (
        <ErrorState error={result.error} retry={() => void result.refetch()} />
      ) : (
        <Panel
          title="Problemas da operação"
          subtitle="Acompanhe prioridades, contenções e a evolução de cada registro"
          action={<span className="count-label">Página {result.data.paginacao?.pagina || 1}</span>}
        >
          {!result.data.itens.length ? (
            <Empty />
          ) : (
            <div className="piap-list">
              {result.data.itens.map((piap) => (
                <article className="piap-row" key={piap.id}>
                  <div className="piap-row-main">
                    <div className="piap-row-top">
                      <span className="reference-label">PIAP #{piap.id}</span>
                      <PiapFlags piap={piap} />
                    </div>
                    <Link className="piap-title" to={`/piaps/${piap.id}`}>
                      {piap.problema}
                    </Link>
                    <p>{piap.impacto}</p>
                    <div className="piap-meta">
                      <span>
                        <MapPin size={13} />
                        {plants.data?.itens.find((p) => p.id === piap.planta_id)?.nome ||
                          `Unidade ${piap.planta_id ?? 'não informada'}`}
                      </span>
                      <span>
                        <UserRound size={13} />
                        {piap.criado_por?.nome || 'Autor não informado'}
                      </span>
                      <span>
                        <CalendarDays size={13} />
                        {date(piap.criado_em)}
                      </span>
                    </div>
                  </div>
                  <div className="piap-row-side">
                    <Badge value={piap.status} />
                    <span className="muted with-icon">
                      <GitBranch size={14} />
                      {piap.escalonamentos.length} escalonamento(s)
                    </span>
                    <Link className="text-link" to={`/piaps/${piap.id}`}>
                      Ver detalhes
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
          <Pagination
            page={result.data.paginacao}
            count={result.data.total}
            onChange={(value) => filters.set('pagina', value)}
          />
        </Panel>
      )}
    </>
  );
}

export function PiapPage() {
  const { id } = useParams();
  const plants = usePlants();
  const result = useQuery({
    queryKey: ['piap', id],
    queryFn: ({ signal }) => get<Piap>(`/api/piaps/${id}`, signal),
  });
  if (result.isPending) return <Loading />;
  if (result.isError)
    return <ErrorState error={result.error} retry={() => void result.refetch()} />;
  const piap = result.data;
  return (
    <>
      <Link className="back-link" to="/piaps">
        <ArrowLeft size={15} />
        Voltar para PIAPS
      </Link>
      <PageHeading
        eyebrow="REGISTRO DE ANOMALIA"
        title={`PIAP #${piap.id}`}
        description={`${plants.data?.itens.find((plant) => plant.id === piap.planta_id)?.nome || `Unidade ${piap.planta_id}`} · Registrado em ${date(piap.criado_em)}`}
      >
        <Badge value={piap.status} />
        <RefreshButton onClick={() => void result.refetch()} busy={result.isFetching} />
      </PageHeading>
      <div className="detail-grid piap-detail-grid">
        <div>
          <Panel title="Entenda o desvio" subtitle="Contexto e resposta imediata ao problema">
            <div className="problem-detail">
              <PiapFlags piap={piap} />
              <div>
                <span className="reference-label">PROBLEMA</span>
                <h3>{piap.problema || 'Não informado'}</h3>
              </div>
              <div>
                <span className="reference-label">IMPACTO</span>
                <p>{piap.impacto || 'Não informado'}</p>
              </div>
              <div className="containment">
                <span className="reference-label">AÇÃO IMEDIATA</span>
                <p>{piap.acao_imediata || 'Não informada'}</p>
              </div>
              <div className="problem-author">
                <UserRound size={18} />
                <span>
                  <strong>{piap.criado_por?.nome || 'Autor não informado'}</strong>
                  <small>{piap.criado_por?.cargo}</small>
                </span>
                {piap.reuniao_id && (
                  <Link className="text-link" to={`/reunioes/${piap.reuniao_id}`}>
                    Reunião #{piap.reuniao_id}
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            </div>
          </Panel>
          <Panel title="Comentários" subtitle="Acompanhamento e contexto da tratativa">
            <Comments comments={piap.comentarios} />
          </Panel>
        </div>
        <Panel
          title="Trilha de escalonamento"
          subtitle="Rastreabilidade entre os níveis de decisão"
          action={<GitBranch size={19} className="muted" />}
        >
          {piap.alertas_rastreabilidade.length > 0 && (
            <div className="notice warning" role="status">
              <strong>Atenção à rastreabilidade</strong>
              <ul>
                {piap.alertas_rastreabilidade.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}
          <EscalationTrail items={piap.escalonamentos} />
        </Panel>
      </div>
    </>
  );
}

export function EscalationsPage() {
  const filters = useFilters();
  const plant = filters.params.get('plantaId') || '',
    origin = filters.params.get('nivelOrigem') || '',
    destination = filters.params.get('nivelDestino') || '';
  const query = queryString({
    plantaId: plant,
    nivelOrigem: origin,
    nivelDestino: destination,
    pagina: filters.page,
    tamanho: 15,
  });
  const result = useQuery({
    queryKey: ['escalonamentos', query],
    queryFn: ({ signal }) => get<ListResult<Escalation>>(`/api/escalonamentos?${query}`, signal),
  });
  return (
    <>
      <PageHeading
        eyebrow="RASTREABILIDADE OPERACIONAL"
        title="Escalonamentos"
        description="Do chão de fábrica à liderança: acompanhe cada passagem de responsabilidade."
      >
        <RefreshButton onClick={() => void result.refetch()} busy={result.isFetching} />
      </PageHeading>
      <div className="filters">
        <PlantSelect value={plant} onChange={(value) => filters.set('plantaId', value)} />
        <LevelSelect
          title="Nível de origem"
          value={origin}
          onChange={(value) => filters.set('nivelOrigem', value)}
        />
        <LevelSelect
          title="Nível de destino"
          value={destination}
          onChange={(value) => filters.set('nivelDestino', value)}
        />
      </div>
      <div className="governance-strip" aria-label="Níveis de governança">
        {['Operação', 'Coordenação', 'Gerência', 'Gerência geral', 'Diretoria'].map(
          (name, index) => (
            <div key={name}>
              <Level value={`N${index + 1}`} />
              <span>{name}</span>
              {index < 4 && <ArrowRight size={15} />}
            </div>
          ),
        )}
      </div>
      {result.isPending ? (
        <Loading />
      ) : result.isError ? (
        <ErrorState error={result.error} retry={() => void result.refetch()} />
      ) : (
        <Panel
          title="Eventos de escalonamento"
          subtitle="Cada evento preserva o vínculo com o problema e o registro anterior"
        >
          {!result.data.itens.length ? (
            <Empty />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Evento</th>
                    <th>Fluxo</th>
                    <th>Problema e justificativa</th>
                    <th>Evento anterior</th>
                    <th>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.itens.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>#{item.id}</strong>
                        <small>{date(item.criado_em)}</small>
                      </td>
                      <td>
                        <span className="level-flow">
                          <Level value={item.nivel_origem} />
                          <ArrowRight size={14} />
                          <Level value={item.nivel_destino} />
                        </span>
                      </td>
                      <td className="wide-cell">
                        <Link className="table-title" to={`/piaps/${item.piap_id}`}>
                          PIAP #{item.piap_id}
                        </Link>
                        <p className="table-description">{item.motivo || 'Motivo não informado'}</p>
                        <small>{item.piap_resumo?.problema}</small>
                      </td>
                      <td>
                        {item.campo_escalonado_id ? (
                          <>
                            <strong>#{item.campo_escalonado_id}</strong>
                            <small>
                              {item.escalonamento_anterior
                                ? `${item.escalonamento_anterior.nivel_origem} → ${item.escalonamento_anterior.nivel_destino}`
                                : 'Vínculo indisponível'}
                            </small>
                          </>
                        ) : (
                          <span className="muted">Início da cadeia</span>
                        )}
                      </td>
                      <td>
                        <Link className="text-link no-wrap" to={`/piaps/${item.piap_id}`}>
                          Ver trilha
                          <ArrowRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={result.data.paginacao}
            count={result.data.total}
            onChange={(value) => filters.set('pagina', value)}
          />
        </Panel>
      )}
    </>
  );
}
