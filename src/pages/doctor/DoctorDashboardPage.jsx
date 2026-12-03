import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listAppointments } from '../../services/appointmentService';
import { getMyProfile } from '../../services/doctorService';
import './DoctorDashboardPage.css';

function formatToday() {
  return new Date().toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getStatusClass(status) {
  switch (status) {
    case 'PENDING':
      return 'appointment-status--pending';
    case 'CONFIRMED':
      return 'appointment-status--confirmed';
    case 'COMPLETED':
      return 'appointment-status--completed';
    case 'CANCELLED':
      return 'appointment-status--cancelled';
    default:
      return '';
  }
}

function getStatusLabel(status) {
  switch (status) {
    case 'PENDING':
      return 'Pendiente';
    case 'CONFIRMED':
      return 'Confirmada';
    case 'COMPLETED':
      return 'Completada';
    case 'CANCELLED':
      return 'Cancelada';
    default:
      return status;
  }
}

/* ---------- Helpers solo de presentación ---------- */

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function getInitials(name = '') {
  const parts = name
    .replace('Dr. ', '')
    .replace('Dra. ', '')
    .split(' ')
    .filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'DR';
}

function getPatientInitials(name = '') {
  const parts = name.split(' ').filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '·';
}

function getDayAndMonth(isoDate) {
  return {
    day: isoDate.slice(8, 10),
    month: MONTHS_SHORT[Number(isoDate.slice(5, 7)) - 1] || '',
  };
}

function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const icons = {
  calendar: (
    <Icon>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </Icon>
  ),
  calendarPlus: (
    <Icon>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M8 3v4M16 3v4M3.5 10h17M12 13.5v4M10 15.5h4" />
    </Icon>
  ),
  clock: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  ),
  next: (
    <Icon>
      <path d="M4 12h14M13 6l6 6-6 6" />
    </Icon>
  ),
  clipboard: (
    <Icon>
      <rect x="5" y="4.5" width="14" height="16" rx="3" />
      <path d="M9 4.5h6v2.5H9zM8.5 12h7M8.5 16h4" />
    </Icon>
  ),
  list: (
    <Icon>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <circle cx="4.8" cy="7" r="0.9" />
      <circle cx="4.8" cy="12" r="0.9" />
      <circle cx="4.8" cy="17" r="0.9" />
    </Icon>
  ),
  users: (
    <Icon>
      <circle cx="9" cy="8.5" r="3.3" />
      <path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5" />
      <path d="M16 5.6a3.2 3.2 0 0 1 0 6M18 14.8c1.6.6 2.7 2.2 3 4.7" />
    </Icon>
  ),
  user: (
    <Icon>
      <circle cx="12" cy="8" r="3.7" />
      <path d="M4.5 20c.7-3.8 3.6-6 7.5-6s6.8 2.2 7.5 6" />
    </Icon>
  ),
};

export default function DoctorDashboardPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getMyProfile(), listAppointments()])
      .then(([doctor, appointmentItems]) => {
        setProfile({
          name: `${doctor.firstName} ${doctor.lastName}`,
          specialties: doctor.specialties,
        });
        setAppointments(
          appointmentItems.map((appointment) => ({
            ...appointment,
            date: appointment.startAt.slice(0, 10),
            time: appointment.startAt.slice(11, 16),
          }))
        );
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="doctor-dashboard">
        <p role="status" className="doctor-dashboard__feedback">
          Cargando panel médico...
        </p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="doctor-dashboard">
        <p role="alert" className="doctor-dashboard__feedback doctor-dashboard__feedback--error">
          {error || 'No se encontró el perfil médico.'}
        </p>
      </div>
    );
  }

  const today = getTodayISO();

  const todayAppointments = appointments
    .filter((appt) => appt.date === today && appt.status !== 'CANCELLED')
    .sort((a, b) => a.time.localeCompare(b.time));

  const upcomingAppointments = appointments
    .filter((appt) => appt.date > today && appt.status !== 'CANCELLED')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 5);

  const totalPending = appointments.filter((appt) => appt.status === 'PENDING').length;
  const totalConfirmed = appointments.filter((appt) => appt.status === 'CONFIRMED').length;
  const totalCompleted = appointments.filter((appt) => appt.status === 'COMPLETED').length;
  const totalCancelled = appointments.filter((appt) => appt.status === 'CANCELLED').length;
  const totalAll = appointments.length || 1;

  const statusBars = [
    { label: 'Pendientes', value: totalPending, color: '#d97706' },
    { label: 'Confirmadas', value: totalConfirmed, color: '#16a34a' },
    { label: 'Completadas', value: totalCompleted, color: '#2563eb' },
    { label: 'Canceladas', value: totalCancelled, color: '#dc2626' },
  ];

  /* Solo presentación: gradiente del gráfico de dona */
  let accumulated = 0;
  const donutStops = statusBars
    .filter((bar) => bar.value > 0)
    .map((bar) => {
      const start = accumulated;
      accumulated += (bar.value / totalAll) * 100;
      return `${bar.color} ${start}% ${accumulated}%`;
    });
  const donutBackground =
    appointments.length === 0
      ? 'conic-gradient(#e2e8f0 0 100%)'
      : `conic-gradient(${donutStops.join(', ')})`;

  const stats = [
    { value: todayAppointments.length, label: 'Citas de hoy', hint: 'Programadas', icon: icons.calendar, tone: 'blue' },
    { value: totalPending, label: 'Pendientes', hint: 'Por atender', icon: icons.clock, tone: 'amber' },
    { value: upcomingAppointments.length, label: 'Próximos turnos', hint: 'En agenda', icon: icons.next, tone: 'green' },
    { value: appointments.length, label: 'Total citas', hint: 'Registradas', icon: icons.clipboard, tone: 'cyan' },
  ];

  const quickActions = [
    { label: 'Agregar horario', icon: icons.calendarPlus, to: '/medico/agenda' },
    { label: 'Ver todas las citas', icon: icons.list, to: '/medico/citas' },
    { label: 'Ver pacientes', icon: icons.users, to: '/medico/pacientes' },
    { label: 'Editar perfil', icon: icons.user, to: '/medico/perfil' },
  ];

  return (
    <div className="doctor-dashboard">
      {error && <p role="alert">{error}</p>}

      <header className="doctor-dashboard__header">
        <div className="doctor-dashboard__avatar" aria-hidden="true">
          {getInitials(profile.name)}
        </div>
        <div className="doctor-dashboard__header-text">
          <p className="doctor-dashboard__subtitle">
            {profile.specialties
              .map((specialty) => `${specialty.name}${specialty.active ? '' : ' (Inactiva)'}`)
              .join(' · ')}
          </p>
          <h1>
            {getGreeting()}, {profile.name.replace('Dr. ', '').replace('Dra. ', '')}
          </h1>
        </div>
        <span className="doctor-dashboard__date">{formatToday()}</span>
      </header>

      {/* Acciones rápidas */}
      <section className="doctor-dashboard__quick-actions" aria-label="Acciones rápidas">
        {quickActions.map((action) => (
          <button
            key={action.to}
            type="button"
            className="quick-action"
            onClick={() => navigate(action.to)}
          >
            <span className="quick-action__icon">{action.icon}</span>
            <span className="quick-action__label">{action.label}</span>
          </button>
        ))}
      </section>

      <section className="doctor-dashboard__stats" aria-label="Resumen">
        {stats.map((stat) => (
          <div key={stat.label} className="stat-card">
            <span className={`stat-card__icon stat-card__icon--${stat.tone}`}>{stat.icon}</span>
            <span className="stat-card__label">{stat.label}</span>
            <span className="stat-card__value">{stat.value}</span>
            <span className="stat-card__hint">{stat.hint}</span>
          </div>
        ))}
      </section>

      <div className="doctor-dashboard__grid">
        <section className="doctor-dashboard__section">
          <div className="doctor-dashboard__section-header">
            <h2>Citas de hoy</h2>
            <Link to="/medico/citas">Ver todas</Link>
          </div>

          {todayAppointments.length === 0 ? (
            <p className="doctor-dashboard__empty">No tienes citas programadas para hoy.</p>
          ) : (
            <ul className="appointment-list">
              {todayAppointments.map((appt) => (
                <li key={appt.id} className="appointment-list__item">
                  <span className="appointment-list__time">{appt.time}</span>
                  <span className="appointment-list__avatar" aria-hidden="true">
                    {getPatientInitials(appt.patientName)}
                  </span>
                  <span className="appointment-list__info">
                    <span className="appointment-list__patient">{appt.patientName}</span>
                    <span className="appointment-list__reason">{appt.reason}</span>
                  </span>
                  <span className={`appointment-status ${getStatusClass(appt.status)}`}>
                    {getStatusLabel(appt.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="doctor-dashboard__section">
          <div className="doctor-dashboard__section-header">
            <h2>Estado de citas</h2>
            <span className="doctor-dashboard__total">Total: {appointments.length}</span>
          </div>

          <div className="status-chart">
            <div
              className="status-chart__donut"
              style={{ background: donutBackground }}
              role="img"
              aria-label={`Total de citas: ${appointments.length}`}
            >
              <div className="status-chart__donut-center">
                <strong>{appointments.length}</strong>
                <span>citas</span>
              </div>
            </div>

            <ul className="status-chart__legend">
              {statusBars.map((bar) => (
                <li key={bar.label} className="status-chart__row">
                  <span className="status-chart__dot" style={{ background: bar.color }} />
                  <span className="status-chart__label">{bar.label}</span>
                  <span className="status-chart__value">{bar.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="doctor-dashboard__section">
        <div className="doctor-dashboard__section-header">
          <h2>Próximos turnos</h2>
          <Link to="/medico/agenda">Ver agenda</Link>
        </div>

        {upcomingAppointments.length === 0 ? (
          <p className="doctor-dashboard__empty">No tienes próximos turnos.</p>
        ) : (
          <ul className="appointment-list">
            {upcomingAppointments.map((appt) => {
              const { day, month } = getDayAndMonth(appt.date);
              return (
                <li key={appt.id} className="appointment-list__item appointment-list__item--upcoming">
                  <span className="appointment-list__date" title={appt.date}>
                    <strong>{day}</strong>
                    <span>{month}</span>
                  </span>
                  <span className="appointment-list__info">
                    <span className="appointment-list__patient">{appt.patientName}</span>
                    <span className="appointment-list__reason">{appt.reason}</span>
                  </span>
                  <span className="appointment-list__time appointment-list__time--chip">{appt.time}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}