import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, ClipboardCheck, Users } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { get, queryString } from '../../shared/api';
import type { ListResult, Meeting, MeetingSummary } from '../../shared/contracts';
import { date, duration, label, time } from '../../shared/format';
import { useFilters } from '../../shared/queries';
import {
  Badge,
  Comments,
  Empty,
  ErrorState,
  IndicatorTable,
  Level,
  LevelSelect,
  Loading,
  PageHeading,
  Pagination,
  Panel,
  PlantSelect,
  Presence,
  RefreshButton,
} from '../../shared/ui';

export function MeetingsPage() {
  const filters = useFilters();
  const plant = filters.params.get('plantaId') || '';
  const level = filters.params.get('nivel') || '';
  const query = queryString({ plantaId: plant, nivel: level, pagina: filters.page, tamanho: 12 });
  const result = useQuery({
    queryKey: ['reunioes', query],
    queryFn: ({ signal }) => get<ListResult<Meeting>>(`/api/reunioes?${query}`, signal),
  });
  return (
    <>
      <PageHeading
        eyebrow="GOVERNANÇA DA ROTINA"
        title="Reuniões"
        description="Rituais que conectam pessoas, indicadores e compromissos."
      >
        <RefreshButton onClick={() => void result.refetch()} busy={result.isFetching} />
      </PageHeading>
      <div className="filters">
        <PlantSelect value={plant} onChange={(value) => filters.set('plantaId', value)} />
        <LevelSelect
          title="Nível da reunião"
          value={level}
          onChange={(value) => filters.set('nivel', value)}
        />
        <div className="filter-context">
          <CalendarDays size={17} />
          <span>Reuniões do N1 ao N5</span>
        </div>
      </div>
      {result.isPending ? (
        <Loading />
      ) : result.isError ? (
        <ErrorState error={result.error} retry={() => void result.refetch()} />
      ) : (
        <Panel
          title="Reuniões da operação"
          subtitle="Selecione uma reunião para consultar a síntese completa"
          action={<span className="count-label">Página {result.data.paginacao?.pagina || 1}</span>}
        >
          {!result.data.itens.length ? (
            <Empty />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Reunião</th>
                    <th>Unidade</th>
                    <th>Nível</th>
                    <th>Presença</th>
                    <th>PIAPS</th>
                    <th>Planos abertos</th>
                    <th>Situação</th>
                    <th>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.itens.map((meeting) => (
                    <tr key={meeting.id}>
                      <td>
                        <Link className="table-title" to={`/reunioes/${meeting.id}`}>
                          {date(meeting.data_reuniao)}
                        </Link>
                        <small>
                          #{meeting.id} · {time(meeting.inicio)}
                        </small>
                      </td>
                      <td>{meeting.planta_nome || meeting.planta?.nome || 'Não informada'}</td>
                      <td>
                        <Level value={meeting.nivel} />
                      </td>
                      <td>
                        <span className="with-icon">
                          <Users size={14} />
                          {meeting.total_presentes}/{meeting.total_participantes}
                        </span>
                      </td>
                      <td>{meeting.total_piaps}</td>
                      <td>
                        <span className={meeting.total_planos_abertos ? 'open-count' : 'muted'}>
                          {meeting.total_planos_abertos}
                        </span>
                      </td>
                      <td>
                        <Badge value={meeting.status} />
                      </td>
                      <td>
                        <Link
                          className="row-action"
                          to={`/reunioes/${meeting.id}`}
                          aria-label={`Abrir reunião ${meeting.id}`}
                        >
                          <ArrowRight size={17} />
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

export function MeetingPage() {
  const { id } = useParams();
  const result = useQuery({
    queryKey: ['reuniao', id],
    queryFn: ({ signal }) => get<MeetingSummary>(`/api/reunioes/${id}/resumo`, signal),
  });
  if (result.isPending) return <Loading />;
  if (result.isError)
    return <ErrorState error={result.error} retry={() => void result.refetch()} />;
  const data = result.data,
    meeting = data.reuniao;
  return (
    <>
      <Link
        className="back-link"
        to={`/reunioes${meeting.planta_id ? `?plantaId=${meeting.planta_id}` : ''}`}
      >
        <ArrowLeft size={15} />
        Voltar para reuniões
      </Link>
      <PageHeading
        eyebrow={`REUNIÃO #${meeting.id} · ${meeting.nivel}`}
        title={`Rotina de ${date(meeting.data_reuniao)}`}
        description={`${meeting.planta_nome || meeting.planta?.nome || 'Unidade não informada'} · ${time(meeting.inicio)} às ${time(meeting.fim)}`}
      >
        <Badge value={meeting.status} />
        <RefreshButton onClick={() => void result.refetch()} busy={result.isFetching} />
      </PageHeading>
      <div className="summary-stats">
        <div>
          <span className="stat-icon">
            <Users size={20} />
          </span>
          <div>
            <span>Presença confirmada</span>
            <strong>
              {data.participantes.filter((person) => person.presente).length}
              <small> / {data.participantes.length}</small>
            </strong>
          </div>
        </div>
        <div>
          <span className="stat-icon">
            <Clock3 size={20} />
          </span>
          <div>
            <span>Tempo dos pilares</span>
            <strong>{duration(data.tempo_total_pilares_segundos)}</strong>
          </div>
        </div>
        <div>
          <span className="stat-icon">
            <ClipboardCheck size={20} />
          </span>
          <div>
            <span>Planos de ação</span>
            <strong>
              {data.planos_acao.length}
              <small> registrados</small>
            </strong>
          </div>
        </div>
      </div>
      <Panel title="Síntese da reunião" subtitle="Registro dos assuntos e decisões">
        <p className="summary-text">{meeting.resumo_texto || 'Síntese não registrada.'}</p>
      </Panel>
      <div className="detail-grid">
        <Panel title="Participantes" subtitle="Presença e papéis no ritual">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Pessoa</th>
                  <th>Papel</th>
                  <th>Presença</th>
                </tr>
              </thead>
              <tbody>
                {data.participantes.map((person) => (
                  <tr key={person.pessoa_id}>
                    <td>
                      <strong>{person.nome || 'Não informado'}</strong>
                      <small>{person.cargo}</small>
                    </td>
                    <td>{label(person.papel)}</td>
                    <td>
                      <Presence present={person.presente} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.participantes.length && (
            <Empty title="Sem participantes" description="Nenhum participante registrado." />
          )}
        </Panel>
        <Panel title="Pilares da reunião" subtitle="Sequência e tempo registrado por tema">
          <ol className="pillars">
            {data.pilares.map((pillar) => (
              <li key={pillar.pilar_id}>
                <span className="pillar-number">{pillar.ordem.toString().padStart(2, '0')}</span>
                <div>
                  <strong>{pillar.descricao}</strong>
                  <p>{pillar.observacao || 'Sem observação.'}</p>
                </div>
                <span className="pillar-time">
                  <Clock3 size={13} />
                  {duration(pillar.timer_segundos)}
                </span>
              </li>
            ))}
          </ol>
          {!data.pilares.length && (
            <Empty title="Sem pilares" description="Nenhum pilar registrado." />
          )}
        </Panel>
      </div>
      <Panel
        title="Indicadores da reunião"
        subtitle="Valores apurados, overrides, metas e classificação"
      >
        <IndicatorTable items={data.indicadores} />
      </Panel>
      <Panel
        title="Planos de ação"
        subtitle="Compromissos e responsáveis definidos no encontro"
        action={<span className="count-label">{data.planos_acao.length} planos</span>}
      >
        {!data.planos_acao.length ? (
          <Empty
            title="Nenhum plano de ação"
            description="Não há planos vinculados a esta reunião."
          />
        ) : (
          <div className="action-plans">
            {data.planos_acao.map((plan) => (
              <article key={plan.id}>
                <div className="plan-heading">
                  <span className="reference-label">PLANO #{plan.id}</span>
                  <Badge value={plan.status} />
                </div>
                <h3>{plan.descricao}</h3>
                <div className="plan-meta">
                  <span>
                    <Users size={14} />
                    {plan.dono?.nome || 'Responsável não informado'}
                  </span>
                  <span>
                    <CalendarDays size={14} />
                    Prazo {date(plan.prazo)}
                  </span>
                  <Badge value={plan.semaforo} />
                </div>
                {plan.comentarios.length > 0 && (
                  <details>
                    <summary>{plan.comentarios.length} comentário(s)</summary>
                    <Comments comments={plan.comentarios} />
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
      </Panel>
      <Panel title="PIAPS identificados" subtitle="Problemas e contenções associados à reunião">
        {!data.piaps.length ? (
          <Empty
            title="Sem PIAPS vinculados"
            description="Nenhum problema registrado nesta reunião."
          />
        ) : (
          <div className="linked-piaps">
            {data.piaps.map((piap) => (
              <Link key={piap.id} to={`/piaps/${piap.id}`}>
                <div>
                  <span className="reference-label">PIAP #{piap.id}</span>
                  <h3>{piap.problema}</h3>
                  <p>{piap.acao_imediata}</p>
                </div>
                <Badge value={piap.status} />
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        )}
      </Panel>
      <Panel title="Comentários da reunião" subtitle="Contexto e observações dos participantes">
        <Comments comments={data.comentarios} />
      </Panel>
    </>
  );
}
