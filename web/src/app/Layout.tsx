import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChevronRight,
  GitBranch,
  LayoutDashboard,
  Menu,
  PanelsTopLeft,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { get } from '../shared/api';

const navigation = [
  { to: '/dashboard', text: 'Visão geral', icon: LayoutDashboard },
  { to: '/reunioes', text: 'Reuniões', icon: CalendarDays },
  { to: '/piaps', text: 'PIAPS', icon: Activity },
  { to: '/escalonamentos', text: 'Escalonamentos', icon: GitBranch },
];

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const current = navigation.find((item) => location.pathname.startsWith(item.to));
  useEffect(() => {
    document.title = `${current?.text || 'Consulta'} · CR Digital`;
  }, [current?.text]);
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => get<{ status: string }>('/health', signal),
    refetchInterval: 60_000,
    retry: 1,
  });
  return (
    <div className="app-shell">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      {open && (
        <button
          className="nav-overlay"
          aria-label="Fechar navegação"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <Link to="/dashboard" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-icon">
            <PanelsTopLeft size={24} />
          </span>
          <span>
            CR<span className="brand-light">Digital</span>
            <small>EXCELÊNCIA OPERACIONAL</small>
          </span>
        </Link>
        <button
          className="mobile-close icon-button"
          aria-label="Fechar navegação"
          onClick={() => setOpen(false)}
        >
          <X size={20} />
        </button>
        <div className="workspace-label">
          <Building2 size={15} />
          <span>Operação industrial</span>
          <span className="workspace-dot" />
        </div>
        <p className="nav-label">ACOMPANHAMENTO</p>
        <nav aria-label="Navegação principal">
          {navigation.map(({ to, text, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)}>
              <Icon size={19} />
              <span>{text}</span>
              <ChevronRight size={14} className="nav-chevron" />
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="operation-card">
            <ShieldCheck size={21} />
            <strong>Acompanhamento da rotina</strong>
            <p>Consulte as reuniões, os responsáveis e os compromissos registrados.</p>
            <Link to="/reunioes">
              Consultar reuniões
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="sidebar-footer">
            <span
              className={`status-dot ${health.isSuccess ? 'online' : health.isError ? 'offline' : ''}`}
            />
            <span>
              {health.isSuccess
                ? 'Sistema conectado'
                : health.isError
                  ? 'Conexão indisponível'
                  : 'Verificando conexão'}
            </span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Abrir navegação"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{current?.text || 'Consulta'}</strong>
          </div>
          <div className="topbar-right">
            <span className="environment-label">Ambiente de demonstração</span>
            <div className="workspace-avatar" aria-label="CR Digital">
              CR
            </div>
          </div>
        </header>
        <main id="conteudo" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="page-footer">
          <span>CR Digital · Gestão de rotinas industriais</span>
          <span>Dados sintéticos para avaliação técnica</span>
        </footer>
      </div>
    </div>
  );
}
