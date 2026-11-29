import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, RefreshCw, Search, Stethoscope, X } from 'lucide-react';

import { listDoctorsForAdmin, updateDoctorStatus } from '../../services/doctorService';
import './DoctorsManagementPage.css';

function doctorName(doctor) {
  return [doctor.firstName, doctor.lastName].filter(Boolean).join(' ') || 'Médico sin nombre';
}

function searchable(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
}

function statusError(error) {
  if (error.response?.status === 409) {
    return error.message || 'No se puede inhabilitar a este médico porque tiene citas pendientes o confirmadas. Reprograma o cancela esas citas primero.';
  }

  return error.message || 'No se pudo cambiar el estado. Intenta nuevamente.';
}

export default function DoctorsManagementPage() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingDoctorId, setPendingDoctorId] = useState(null);
  const [doctorToDisable, setDoctorToDisable] = useState(null);
  const confirmationRef = useRef(null);
  const cancelButtonRef = useRef(null);
  const statusFilterRef = useRef(null);
  const lastActionRef = useRef(null);
  const restoreActionFocusRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    listDoctorsForAdmin()
      .then((items) => {
        if (!cancelled) setDoctors(items);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message || 'No se pudo cargar la lista de médicos.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [reloadKey]);

  useEffect(() => {
    const dialog = confirmationRef.current;
    if (doctorToDisable && !dialog.open) {
      dialog.showModal();
      cancelButtonRef.current?.focus();
    }
    if (!doctorToDisable && dialog.open) dialog.close();
    if (!doctorToDisable && pendingDoctorId === null && restoreActionFocusRef.current) {
      restoreActionFocusRef.current = false;
      const trigger = lastActionRef.current;
      (trigger?.isConnected ? trigger : statusFilterRef.current)?.focus();
    }
  }, [doctorToDisable, pendingDoctorId]);

  const specialties = useMemo(() => [...new Set(doctors.map((doctor) => doctor.specialty).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'es')), [doctors]);

  const visibleDoctors = useMemo(() => {
    const query = searchable(search.trim());

    return doctors.filter((doctor) => {
      const matchesSearch = !query || searchable([
        doctorName(doctor), doctor.specialty, doctor.licenseNumber, doctor.email,
      ].join(' ')).includes(query);
      const matchesStatus = statusFilter === 'ALL'
        || doctor.active === (statusFilter === 'ACTIVE');
      const matchesSpecialty = !specialtyFilter || doctor.specialty === specialtyFilter;
      return matchesSearch && matchesStatus && matchesSpecialty;
    });
  }, [doctors, search, statusFilter, specialtyFilter]);

  const activeDoctors = doctors.filter((doctor) => doctor.active).length;
  const hasFilters = Boolean(search || specialtyFilter || statusFilter !== 'ALL');
  const isSaving = pendingDoctorId !== null;
  const summaryUnavailable = isLoading || Boolean(loadError);

  const refreshDoctors = () => {
    setIsLoading(true);
    setLoadError('');
    setActionError('');
    setNotice('');
    setReloadKey((current) => current + 1);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setSpecialtyFilter('');
  };

  const closeConfirmation = () => {
    if (isSaving) return;
    setDoctorToDisable(null);
    setActionError('');
  };

  const saveStatus = async (doctor, active) => {
    if (isSaving) return;
    setPendingDoctorId(doctor.id);
    setActionError('');
    setNotice('');

    try {
      const updatedDoctor = await updateDoctorStatus(doctor.id, active);
      restoreActionFocusRef.current = true;
      setDoctors((current) => current.map((item) => item.id === updatedDoctor.id ? updatedDoctor : item));
      setDoctorToDisable(null);
      setNotice(`${doctorName(updatedDoctor)}: estado ${updatedDoctor.active ? 'habilitado' : 'inhabilitado'}.`);
    } catch (error) {
      setActionError(statusError(error));
    } finally {
      setPendingDoctorId(null);
    }
  };

  const requestStatusChange = (doctor, trigger) => {
    lastActionRef.current = trigger;
    setActionError('');
    setNotice('');
    if (doctor.active) setDoctorToDisable(doctor);
    else saveStatus(doctor, true);
  };

  return (
    <main className="doctors-management-page">
      <header className="doctors-management-header">
        <div>
          <span className="doctors-management-eyebrow"><Stethoscope size={15} aria-hidden="true" /> Administración</span>
          <h1>Médicos</h1>
          <p>Gestiona qué médicos están disponibles para recibir nuevas citas.</p>
        </div>
        <button className="doctors-secondary-button" disabled={isLoading || isSaving} onClick={refreshDoctors} type="button">
          <RefreshCw size={16} aria-hidden="true" /> Actualizar
        </button>
      </header>

      <dl className="doctors-management-summary">
        <div><dt>Total de médicos</dt><dd>{summaryUnavailable ? '—' : doctors.length}</dd></div>
        <div><dt><span className="doctor-summary-dot doctor-summary-dot--active" /> Habilitados</dt><dd>{summaryUnavailable ? '—' : activeDoctors}</dd></div>
        <div><dt><span className="doctor-summary-dot" /> Inhabilitados</dt><dd>{summaryUnavailable ? '—' : doctors.length - activeDoctors}</dd></div>
      </dl>

      <p className="doctors-management-note"><AlertCircle size={17} aria-hidden="true" /> Al inhabilitar un médico, dejará de ofrecerse para nuevas citas. Puedes volver a habilitarlo cuando corresponda.</p>

      {notice && <p className="doctors-feedback doctors-feedback--success" role="status"><CheckCircle2 size={18} aria-hidden="true" /> {notice}</p>}
      {actionError && !doctorToDisable && <p className="doctors-feedback doctors-feedback--error" role="alert"><AlertCircle size={18} aria-hidden="true" /> {actionError}</p>}

      <section aria-label="Filtros de médicos" className="doctors-management-filters">
        <div className="doctor-filter-field doctor-filter-field--search">
          <label htmlFor="doctor-search">Buscar médico</label>
          <span className="doctor-search-input"><Search size={17} aria-hidden="true" /><input id="doctor-search" onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, especialidad o CMP" type="search" value={search} /></span>
        </div>
        <div className="doctor-filter-field">
          <label htmlFor="doctor-specialty">Especialidad</label>
          <select id="doctor-specialty" onChange={(event) => setSpecialtyFilter(event.target.value)} value={specialtyFilter}>
            <option value="">Todas las especialidades</option>
            {specialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
          </select>
        </div>
        <div className="doctor-filter-field">
          <label htmlFor="doctor-status">Estado</label>
          <select id="doctor-status" onChange={(event) => setStatusFilter(event.target.value)} ref={statusFilterRef} value={statusFilter}>
            <option value="ALL">Todos los estados</option>
            <option value="ACTIVE">Habilitados</option>
            <option value="INACTIVE">Inhabilitados</option>
          </select>
        </div>
      </section>

      <section aria-busy={isLoading} aria-label="Médicos registrados" className="doctors-management-card">
        {isLoading ? (
          <div className="doctors-management-empty" role="status"><LoaderCircle className="doctor-spinner" size={23} aria-hidden="true" /><p>Cargando médicos...</p></div>
        ) : loadError ? (
          <div className="doctors-management-empty"><AlertCircle size={27} aria-hidden="true" /><h2>No se pudo cargar la lista</h2><p role="alert">{loadError}</p><button className="doctors-secondary-button" onClick={refreshDoctors} type="button">Volver a intentar</button></div>
        ) : visibleDoctors.length === 0 ? (
          <div className="doctors-management-empty" role="status"><Stethoscope size={30} aria-hidden="true" /><h2>{doctors.length === 0 ? 'No hay médicos registrados' : 'No se encontraron médicos'}</h2><p>{doctors.length === 0 ? 'Los médicos registrados aparecerán aquí, incluidos los inhabilitados.' : 'Prueba con otro nombre, especialidad o estado.'}</p>{hasFilters && <button className="doctors-secondary-button" onClick={clearFilters} type="button">Limpiar filtros</button>}</div>
        ) : (
          <>
            <div aria-label="Lista de médicos" className="doctors-management-table-scroll" role="region" tabIndex={0}>
              <table className="doctors-management-table">
                <thead><tr><th scope="col">Médico</th><th scope="col">Especialidad</th><th scope="col">CMP</th><th scope="col">Estado</th><th scope="col">Disponibilidad</th></tr></thead>
                <tbody>
                  {visibleDoctors.map((doctor) => (
                    <tr key={doctor.id}>
                      <th scope="row"><span className="doctor-table-name">{doctorName(doctor)}</span>{doctor.email && <span className="doctor-table-email">{doctor.email}</span>}</th>
                      <td>{doctor.specialty || 'Sin especialidad'}</td>
                      <td className="doctor-table-license">{doctor.licenseNumber || 'Sin registrar'}</td>
                      <td><span className={`doctor-status-badge ${doctor.active ? 'doctor-status-badge--active' : ''}`}><span />{doctor.active ? 'Habilitado' : 'Inhabilitado'}</span></td>
                      <td>
                        <button aria-checked={doctor.active} aria-label={`Habilitación de ${doctorName(doctor)}`} className={`doctor-status-action ${doctor.active ? 'doctor-status-action--active' : ''}`} disabled={isSaving} onClick={(event) => requestStatusChange(doctor, event.currentTarget)} role="switch" type="button">
                          <span aria-hidden="true" className="doctor-switch-track"><span /></span>
                          {pendingDoctorId === doctor.id ? <><LoaderCircle className="doctor-spinner" size={14} aria-hidden="true" /> Guardando...</> : doctor.active ? 'Inhabilitar' : 'Habilitar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="doctors-management-footer"><span aria-live="polite">Mostrando {visibleDoctors.length} de {doctors.length} médicos</span>{hasFilters && <button onClick={clearFilters} type="button">Limpiar filtros</button>}</footer>
          </>
        )}
      </section>

      <dialog aria-describedby="disable-doctor-description" aria-labelledby="disable-doctor-title" className="doctor-status-dialog" onCancel={(event) => { if (isSaving) event.preventDefault(); }} onClose={() => { setDoctorToDisable(null); setActionError(''); }} ref={confirmationRef}>
        <div className="doctor-status-dialog__heading"><span className="doctor-status-dialog__icon"><Stethoscope size={23} aria-hidden="true" /></span><button aria-label="Cerrar confirmación" disabled={isSaving} onClick={closeConfirmation} type="button"><X size={20} aria-hidden="true" /></button></div>
        <h2 id="disable-doctor-title">¿Inhabilitar médico?</h2>
        <p id="disable-doctor-description"><strong>{doctorToDisable ? doctorName(doctorToDisable) : ''}</strong> dejará de estar disponible para nuevas citas. Podrás volver a habilitarlo desde esta misma lista.</p>
        {actionError && <p className="doctors-feedback doctors-feedback--error" role="alert"><AlertCircle size={18} aria-hidden="true" /> {actionError}</p>}
        <div className="doctor-status-dialog__actions"><button className="doctors-secondary-button" disabled={isSaving} onClick={closeConfirmation} ref={cancelButtonRef} type="button">Volver</button><button className="doctor-disable-button" disabled={isSaving} onClick={() => saveStatus(doctorToDisable, false)} type="button">{isSaving ? <><LoaderCircle className="doctor-spinner" size={16} aria-hidden="true" /> Guardando...</> : 'Inhabilitar médico'}</button></div>
      </dialog>
    </main>
  );
}
