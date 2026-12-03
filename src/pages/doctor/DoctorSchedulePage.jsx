import { useEffect, useState } from 'react';
import ScheduleCalendar from '../../components/ScheduleCalendar';
import ScheduleForm from '../../components/ScheduleForm';
import ConfirmModal from '../../components/common/ConfirmModal';
import { getMySchedule, replaceMySchedule } from '../../services/doctorService';
import { dayToWeekday, weekdayToDay } from './doctorScheduleConstants';
import DoctorLayout from './DoctorLayout';
import './DoctorSchedulePage.css';

function mapScheduleEntry(entry) {
  return {
    id: entry.id,
    day: weekdayToDay[entry.dayOfWeek],
    startTime: entry.startTime.slice(0, 5),
    endTime: entry.endTime.slice(0, 5),
    slotMinutes: entry.slotMinutes,
  };
}

function toApiSchedule(slots) {
  return slots.map((slot) => ({
    dayOfWeek: dayToWeekday[slot.day],
    startTime: `${slot.startTime}:00`,
    endTime: `${slot.endTime}:00`,
    slotMinutes: slot.slotMinutes,
  }));
}

export default function DoctorSchedulePage() {
  const [slots, setSlots] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pendingSchedule, setPendingSchedule] = useState(null);
  const [slotToDelete, setSlotToDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const refreshSchedule = async () => {
    const schedule = await getMySchedule();
    setSlots(schedule.map(mapScheduleEntry));
  };

  useEffect(() => {
    getMySchedule()
      .then((schedule) => setSlots(schedule.map(mapScheduleEntry)))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const requestAdd = (newSlot) => {
    const hasOverlap = slots.some(
      (slot) => slot.day === newSlot.day
        && newSlot.startTime < slot.endTime
        && newSlot.endTime > slot.startTime,
    );

    if (hasOverlap) {
      setError('Ese horario se cruza con uno ya existente para ese día.');
      return;
    }
    setError('');
    setPendingSchedule(newSlot);
  };

  const confirmAdd = async () => {
    if (!pendingSchedule || saving) return;
    setSaving(true);
    setError('');
    try {
      await replaceMySchedule(toApiSchedule([...slots, pendingSchedule]));
      await refreshSchedule();
      setShowForm(false);
      setFeedback('Horario guardado en la base de datos.');
      setPendingSchedule(null);
    } catch (requestError) {
      setError(requestError.message);
      setPendingSchedule(null);
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = (id) => {
    setSlotToDelete(slots.find((slot) => slot.id === id) || null);
  };

  const confirmDelete = async () => {
    if (!slotToDelete || saving) return;
    setSaving(true);
    setError('');
    try {
      await replaceMySchedule(toApiSchedule(slots.filter((slot) => slot.id !== slotToDelete.id)));
      await refreshSchedule();
      setFeedback('Horario eliminado de la base de datos.');
      setSlotToDelete(null);
    } catch (requestError) {
      setError(requestError.message);
      setSlotToDelete(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorLayout>
      <div className="doctor-schedule">
        <header className="doctor-schedule__header">
          <div>
            <h1>Mi agenda</h1>
            <p className="doctor-schedule__subtitle">Gestiona tus horarios disponibles por semana</p>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setShowForm(true)}
            disabled={loading}
          >
            + Agregar horario
          </button>
        </header>

        {feedback && <div className="doctor-schedule__feedback">{feedback}</div>}
        {error && <p role="alert">{error}</p>}
        {showForm && <ScheduleForm onAdd={requestAdd} onCancel={() => setShowForm(false)} />}
        {loading ? (
          <p role="status">Cargando agenda...</p>
        ) : (
          <ScheduleCalendar slots={slots} onDelete={requestDelete} />
        )}
      </div>
      <ConfirmModal
        open={Boolean(pendingSchedule || slotToDelete)}
        title={slotToDelete ? '¿Eliminar este horario?' : '¿Agregar este horario?'}
        message={slotToDelete
          ? <>Se eliminará el horario del <strong>{slotToDelete.day}</strong> de {slotToDelete.startTime} a {slotToDelete.endTime}. Los cambios se guardarán en tu agenda.</>
          : pendingSchedule && <>Se agregará el horario del <strong>{pendingSchedule.day}</strong> de {pendingSchedule.startTime} a {pendingSchedule.endTime} a tu agenda.</>}
        variant={slotToDelete ? 'danger' : 'create'}
        confirmLabel={slotToDelete ? 'Eliminar horario' : 'Agregar horario'}
        loading={saving}
        onCancel={() => {
          if (saving) return;
          setPendingSchedule(null);
          setSlotToDelete(null);
        }}
        onConfirm={slotToDelete ? confirmDelete : confirmAdd}
      />
    </DoctorLayout>
  );
}
