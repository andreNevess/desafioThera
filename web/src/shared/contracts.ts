/** Public API DTOs mirror CrDigital.Core/Contracts.cs under snake_case JSON naming. */
export interface Page {
  pagina: number;
  tamanho: number;
  tem_proxima: boolean;
}
export interface ListResult<T> {
  total: number;
  tempo_ms: number;
  consultas_sql: number;
  itens: T[];
  paginacao?: Page;
  total_registros?: number | null;
}
export interface Plant {
  id: number;
  nome: string;
  codigo: string;
  ativa: boolean;
}
export interface Person {
  id: number;
  nome: string | null;
  cargo: string | null;
  email: string | null;
  planta_id: number | null;
}
export interface Meeting {
  id: number;
  planta_id: number | null;
  planta_nome: string | null;
  planta: Plant | null;
  nivel: string;
  data_reuniao: string;
  dia_semana: string | null;
  inicio: string | null;
  fim: string | null;
  status: string | null;
  campo_timer_segundos: number;
  resumo_texto: string | null;
  total_participantes: number;
  total_presentes: number;
  total_piaps: number;
  total_planos_abertos: number;
}
export interface Participant {
  pessoa_id: number;
  nome: string | null;
  email: string | null;
  cargo: string | null;
  presente: boolean;
  papel: string | null;
}
export interface Pillar {
  pilar_id: number;
  descricao: string;
  ordem: number;
  timer_segundos: number;
  observacao: string | null;
}
export interface Comment {
  id: number;
  autor: string | null;
  texto: string | null;
  criado_em: string | null;
}
export interface Indicator {
  id: number | null;
  medicao_id: number | null;
  indicador_id: number;
  nome: string;
  unidade: string | null;
  periodo: string | null;
  real: number | null;
  acumulado: number | null;
  override_valor: number | null;
  override_original: string | null;
  justificativa_override: string | null;
  override_situacao: string | null;
  valor_efetivo: number | null;
  meta: number | null;
  tipo_periodo: string;
  limite_verde: number | null;
  limite_amarelo: number | null;
  origem: string | null;
  semaforo: string;
  disponivel: boolean;
}
export interface ActionPlan {
  id: number;
  dono: Person | null;
  descricao: string | null;
  prazo: string | null;
  status: string | null;
  semaforo: string | null;
  concluido: boolean;
  comentarios: Comment[];
}
export interface Escalation {
  id: number;
  piap_id: number;
  nivel_origem: string | null;
  nivel_destino: string | null;
  campo_escalonado_id: number | null;
  escalonamento_anterior: {
    id: number;
    nivel_origem: string | null;
    nivel_destino: string | null;
    campo_escalonado_id: number | null;
  } | null;
  motivo: string | null;
  criado_em: string | null;
  piap_resumo: {
    id: number;
    problema: string | null;
    status: string | null;
    planta_id: number | null;
  } | null;
}
export interface Piap {
  id: number;
  planta_id: number | null;
  reuniao_id: number | null;
  criado_por_id: number | null;
  criado_por: Person | null;
  problema: string | null;
  impacto: string | null;
  acao_imediata: string | null;
  top3: boolean;
  go_and_see: boolean;
  suporte_solicitado: boolean;
  status: string | null;
  criado_em: string | null;
  escalonamentos: Escalation[];
  comentarios: Comment[];
  alertas_rastreabilidade: string[];
}
export interface Snapshot {
  id: number;
  planta_id: number;
  periodo: string;
  delay: number | null;
  speed_loss: number | null;
  waste: number | null;
  oee: number | null;
  tendencia: string | null;
  recalculado: boolean;
  kpis: Indicator[];
}
export interface Dashboard {
  planta: Plant;
  snapshots: Snapshot[];
  tempo_ms: number;
  consultas_sql: number;
}
export interface MeetingSummary {
  reuniao: Meeting;
  tempo_total_pilares_segundos: number;
  participantes: Participant[];
  pilares: Pillar[];
  indicadores: Indicator[];
  planos_acao: ActionPlan[];
  piaps: Piap[];
  comentarios: Comment[];
  tempo_ms: number;
  consultas_sql: number;
}
