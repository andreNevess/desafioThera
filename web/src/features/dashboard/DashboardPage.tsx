import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Gauge,
  Info,
  Leaf,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router';
import { get, queryString } from '../../shared/api';
import type { Dashboard, Indicator, Snapshot } from '../../shared/contracts';
import { date, number } from '../../shared/format';
import { useFilters, usePlants } from '../../shared/queries';
import {
  Badge,
  Empty,
  ErrorState,
  IndicatorTable,
  Loading,
  PageHeading,
  Panel,
  PlantSelect,
  RefreshButton,
} from '../../shared/ui';

const indicatorIcons = [Clock3, Gauge, Leaf, Activity];
const indicatorDescriptions: Record<string, string> = {
  Delay: 'Atrasos operacionais',
  'Speed Loss': 'Perda de velocidade',
  Waste: 'Desperdício de materiais',
  OEE: 'Eficiência global',
};

function KpiCard({ item, index }: { item: Indicator; index: number }) {
  const Icon = indicatorIcons[index % indicatorIcons.length];
  return (
    <article className="kpi-card">
      <div className="kpi-top">
        <span className="kpi-icon">
          <Icon size={20} />
        </span>
        <span className="kpi-direction">
          {item.nome === 'OEE' ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
          {item.nome === 'OEE' ? 'Maior é melhor' : 'Menor é melhor'}
        </span>
      </div>
      <h2>{item.nome}</h2>
      <p>{indicatorDescriptions[item.nome] || 'Indicador operacional'}</p>
      <div className={`kpi-value ${!item.disponivel ? 'missing' : ''}`}>
        {item.disponivel ? number(item.valor_efetivo) : '—'}
        {item.disponivel && <span>{item.unidade}</span>}
      </div>
      <div className="kpi-bottom">
        <span>
          Meta{' '}
          <strong>
            {number(item.meta)}
            {item.meta != null ? item.unidade : ''}
          </strong>
        </span>
        <Badge value={item.semaforo} />
      </div>
      {item.override_valor != null && (
        <span className="override-note">Override aplicado · Original {number(item.real)}</span>
      )}
    </article>
  );
}

function HistoryChart({ snapshots }: { snapshots: Snapshot[] }) {
  const rows = [...snapshots].reverse();
  const values = rows.filter((row) => row.oee != null);
  if (!values.length)
    return (
      <Empty
        title="Histórico indisponível"
        description="Não há valores de OEE nos snapshots consultados."
      />
    );
  const width = 700,
    height = 190,
    top = 20,
    bottom = 145;
  const min = Math.min(0, ...values.map((row) => row.oee!));
  const max = Math.max(100, ...values.map((row) => row.oee!));
  const x = (index: number) => 48 + (index / Math.max(1, rows.length - 1)) * 620;
  const y = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - top);
  const points = rows.map((row, index) => (row.oee == null ? null : `${x(index)},${y(row.oee)}`));
  const segments: string[] = [];
  let segment: string[] = [];
  for (const point of points) {
    if (point) segment.push(point);
    else if (segment.length) {
      segments.push(segment.join(' '));
      segment = [];
    }
  }
  if (segment.length) segments.push(segment.join(' '));
  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="OEE dos snapshots, do mais antigo ao mais recente. Valores disponíveis na tabela de histórico abaixo."
      >
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#219780" stopOpacity=".15" />
            <stop offset="100%" stopColor="#219780" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line
              x1="48"
              y1={y(tick)}
              x2="668"
              y2={y(tick)}
              stroke="#e8eeee"
              strokeDasharray="4 4"
            />
            <text x="34" y={y(tick) + 4} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}
        {segments.map((points, i) => (
          <polyline
            key={i}
            points={points}
            fill="none"
            stroke="#178b75"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ))}
        {rows.map(
          (row, index) =>
            row.oee != null && (
              <circle
                key={row.id}
                cx={x(index)}
                cy={y(row.oee)}
                r="3.5"
                fill="#fff"
                stroke="#178b75"
                strokeWidth="2"
              >
                <title>
                  Snapshot #{row.id} · {date(row.periodo)}: {number(row.oee)}%
                </title>
              </circle>
            ),
        )}
        <text x="48" y="178">
          {date(rows[0]?.periodo)}
        </text>
        <text x="668" y="178" textAnchor="end">
          {date(rows[rows.length - 1]?.periodo)}
        </text>
      </svg>
    </div>
  );
}

export function DashboardPage() {
  const filters = useFilters();
  const plants = usePlants();
  const plantId = filters.params.get('plantaId') || String(plants.data?.itens[0]?.id || '');
  const days = filters.params.get('dias') || '10';
  const result = useQuery({
    queryKey: ['dashboard', plantId, days],
    queryFn: ({ signal }) =>
      get<Dashboard>(`/api/dashboard/${plantId}?${queryString({ dias: days })}`, signal),
    enabled: Boolean(plantId),
  });
  const snapshots = result.data?.snapshots ?? [];
  const selected =
    snapshots.find((item) => item.id === Number(filters.params.get('snapshot'))) ?? snapshots[0];
  return (
    <>
      <PageHeading
        eyebrow="PAINEL OPERACIONAL"
        title="Visão geral da operação"
        description="Consulte indicadores, metas e registros históricos por unidade industrial."
      >
        <RefreshButton
          onClick={() => {
            if (plantId) void result.refetch();
            else void plants.refetch();
          }}
          busy={result.isFetching || plants.isFetching}
        />
      </PageHeading>
      <div className="filters dashboard-filters">
        <PlantSelect
          value={plantId}
          onChange={(value) => filters.set('plantaId', value)}
          allowAll={false}
        />
        <label className="field">
          <span>Histórico consultado</span>
          <select value={days} onChange={(e) => filters.set('dias', e.target.value)}>
            <option value="5">Últimos 5 snapshots</option>
            <option value="10">Últimos 10 snapshots</option>
            <option value="30">Últimos 30 snapshots</option>
          </select>
        </label>
        <div className="filter-context">
          <CalendarDays size={16} />
          <span>
            {selected ? (
              <>
                Referência <strong>{date(selected.periodo)}</strong>
              </>
            ) : (
              'Selecione uma unidade'
            )}
          </span>
        </div>
      </div>
      {plants.isError ? (
        <ErrorState error={plants.error} retry={() => void plants.refetch()} />
      ) : plants.isSuccess && !plants.data.itens.length ? (
        <Empty
          title="Nenhuma unidade cadastrada"
          description="O catálogo não possui unidades disponíveis para consulta."
        />
      ) : result.isPending ? (
        <Loading />
      ) : result.isError ? (
        <ErrorState error={result.error} retry={() => void result.refetch()} />
      ) : !selected ? (
        <Empty
          title="Esta unidade ainda não possui snapshots"
          description="Selecione outra unidade para consultar seus indicadores."
        />
      ) : (
        <>
          <div className="section-label">
            <span>
              <span className="tiny-dot" />
              MEDIÇÕES DO PERÍODO
            </span>
            <span>
              {result.data.planta.nome} · {date(selected.periodo)}
            </span>
          </div>
          <div className="kpi-grid">
            {selected.kpis.map((item, index) => (
              <KpiCard key={item.indicador_id} item={item} index={index} />
            ))}
          </div>
          <div className="dashboard-middle">
            <Panel
              title="Histórico de eficiência"
              subtitle="OEE registrado nos snapshots da unidade"
              action={
                <span className="chart-legend">
                  <span />
                  OEE (%)
                </span>
              }
            >
              <HistoryChart snapshots={snapshots} />
              <div className="chart-note">
                <Info size={14} />
                Snapshots são registros independentes das medições detalhadas. Datas podem ter mais
                de um registro.
              </div>
            </Panel>
            <section className="routine-prompt">
              <span className="routine-symbol">
                <TrendingUp size={27} />
              </span>
              <span className="eyebrow">ACOMPANHAMENTO</span>
              <h2>Rotina da unidade</h2>
              <p>
                Consulte as decisões das reuniões, os responsáveis e os problemas registrados em{' '}
                {result.data.planta.nome}.
              </p>
              <Link className="button" to={`/reunioes?plantaId=${plantId}`}>
                Ver reuniões da unidade
                <ArrowRight size={16} />
              </Link>
              <Link className="text-link routine-piap-link" to={`/piaps?plantaId=${plantId}`}>
                Consultar PIAPS
                <ArrowRight size={14} />
              </Link>
              <div className="routine-foot">Governança do N1 ao N5</div>
            </section>
          </div>
          <Panel
            title="Detalhamento dos indicadores"
            subtitle={`Medições referentes a ${date(selected.periodo)} · snapshot #${selected.id}`}
          >
            <IndicatorTable items={selected.kpis} />
            <p className="panel-footnote">
              Valor efetivo considera o override válido. A meta e os limites de classificação são
              informações distintas.
            </p>
          </Panel>
          <Panel
            title="Histórico de snapshots"
            subtitle="Selecione um registro para inspecionar as medições do período"
            action={<span className="count-label">{snapshots.length} registros</span>}
          >
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Referência</th>
                    <th>Delay</th>
                    <th>Speed Loss</th>
                    <th>Waste</th>
                    <th>OEE</th>
                    <th>Apuração</th>
                    <th>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snapshots.map((snapshot) => (
                    <tr
                      key={snapshot.id}
                      className={snapshot.id === selected.id ? 'selected-row' : ''}
                    >
                      <td>
                        <strong>{date(snapshot.periodo)}</strong>
                        <small>Snapshot #{snapshot.id}</small>
                      </td>
                      <td>{number(snapshot.delay, '%')}</td>
                      <td>{number(snapshot.speed_loss, '%')}</td>
                      <td>{number(snapshot.waste, '%')}</td>
                      <td className="strong">{number(snapshot.oee, '%')}</td>
                      <td>
                        <span className="plain-tag">
                          {snapshot.recalculado ? 'Recalculado' : 'Original'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="text-link"
                          onClick={() => filters.set('snapshot', String(snapshot.id))}
                          aria-label={`${snapshot.id === selected.id ? 'Selecionado' : 'Detalhar'} snapshot ${snapshot.id}`}
                          aria-pressed={snapshot.id === selected.id}
                        >
                          {snapshot.id === selected.id ? 'Selecionado' : 'Detalhar'}
                          <ArrowRight size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
