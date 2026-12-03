import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import ConfirmModal from '../../components/common/ConfirmModal';
import { cancelAppointment, getAppointment } from '../../services/appointmentService';
import './AppointmentDetailPage.css';

const statusLabels = {
  CONFIRMED: 'Confirmada',
  PENDING: 'Pendiente',
  CANCELLED: 'Cancelada',
  COMPLETED: 'Completada',
};

export default function AppointmentDetailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const returnTo = ['/paciente', '/paciente/historial'].includes(location.state?.returnTo)
    ? location.state.returnTo
    : '/paciente/mis-citas';
  const [appointment, setAppointment] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    getAppointment(id)
      .then(setAppointment)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCancel = () => setConfirmCancel(true);

  const confirmCancellation = async () => {
    if (!appointment || isCancelling) return;
    setIsCancelling(true);
    try {
      setAppointment(await cancelAppointment(appointment.id));
      setConfirmCancel(false);
      await Swal.fire({
        title: 'Cita cancelada',
        text: 'Tu cita ha sido cancelada correctamente.',
        icon: 'success',
        confirmButtonText: 'Ver mis citas',
        confirmButtonColor: '#2563eb',
      });
      navigate('/paciente/mis-citas');
    } catch (requestError) {
      setError(requestError.message);
      setConfirmCancel(false);
    } finally {
      setIsCancelling(false);
    }
  };

  if (loading) {
    return <main className="appointment-detail-page"><p role="status">Cargando cita...</p></main>;
  }

  if (!appointment) {
    return (
      <main className="appointment-detail-page">
        <section className="appointment-detail-container">
          <button type="button" className="back-detail-button" onClick={() => navigate(returnTo)}>
            ← Volver
          </button>
          <div className="appointment-detail-header">
            <div>
              <h1>Cita no encontrada</h1>
              <p role="alert">{error || 'No se encontró la cita solicitada.'}</p>
            </div>
          </div>
        </section>
        <ConfirmModal
          open={confirmCancel}
          title="¿Cancelar esta cita?"
          message={<>La cita con <strong>{appointment.doctorName}</strong> pasará al estado «Cancelada». Su historial se conservará.</>}
          variant="danger"
          confirmLabel="Cancelar cita"
          loading={isCancelling}
          onCancel={() => !isCancelling && setConfirmCancel(false)}
          onConfirm={confirmCancellation}
        />
      </main>
    );
  }

  const statusClass = `status-${appointment.status.toLowerCase()}`;

  return (
    <main className="appointment-detail-page">
      <section className="appointment-detail-container">
        <button type="button" className="back-detail-button" onClick={() => navigate(returnTo)}>
          ← Volver
        </button>

        <div className="appointment-detail-header">
          <div>
            <h1>Detalle de cita</h1>
            <p>Información registrada para tu cita médica.</p>
          </div>
          <span className={`detail-status ${statusClass}`}>
            {statusLabels[appointment.status] ?? appointment.status}
          </span>
        </div>

        {error && <p role="alert">{error}</p>}

        <section className="doctor-section">
          <div className="doctor-avatar" aria-hidden="true">🩺</div>
          <div>
            <h2>{appointment.doctorName}</h2>
            <p>{appointment.specialty}</p>
          </div>
        </section>

        <section className="appointment-detail-info">
          <div className="detail-item">
            <span>Fecha</span>
            <strong>{appointment.startAt.slice(0, 10)}</strong>
          </div>
          <div className="detail-item">
            <span>Hora</span>
            <strong>{appointment.startAt.slice(11, 16)}</strong>
          </div>
          <div className="detail-item">
            <span>Paciente</span>
            <strong>{appointment.patientName}</strong>
          </div>
        </section>

        <section className="reason-section">
          <h3>Motivo de la consulta</h3>
          <p>{appointment.reason}</p>
        </section>

        {['PENDING', 'CONFIRMED'].includes(appointment.status) && (
          <div className="detail-actions">
            <button
              type="button"
              className="reschedule-button"
              onClick={() => navigate(`/paciente/cita/${appointment.id}/reprogramar`, {
                state: { returnTo },
              })}
            >
              Reprogramar cita
            </button>
            <button type="button" className="cancel-button" onClick={handleCancel}>
              Cancelar cita
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
