import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  UserRound,
} from 'lucide-react';

import ConfirmModal from '../../components/common/ConfirmModal';
import {
  createDoctor,
  listAvailableDoctorUsers,
  listDoctorsForAdmin,
  onboardDoctor,
  updateDoctor,
  updateDoctorStatus,
} from '../../services/doctorService';
import { listSpecialtiesForAdmin } from '../../services/specialtyService';
import './DoctorsManagementPage.css';

const emptyForm = {
  userId: '',
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  specialtyIds: [],
  licenseNumber: '',
  biography: '',
};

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
  const [confirmation, setConfirmation] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [accountMode, setAccountMode] = useState('new');
  const [form, setForm] = useState(emptyForm);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [specialtyOptions, setSpecialtyOptions] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;
    listDoctorsForAdmin()
      .then((items) => { if (!cancelled) setDoctors(items); })
      .catch((error) => { if (!cancelled) setLoadError(error.message || 'No se pudo cargar la lista de médicos.'); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const specialties = useMemo(() => [...new Set(doctors.flatMap((doctor) => (
    doctor.specialties?.map((item) => item.name) || [doctor.specialty]
  )).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'es')), [doctors]);

  const visibleDoctors = useMemo(() => {
    const query = searchable(search.trim());
    return doctors.filter((doctor) => {
      const matchesSearch = !query || searchable([
        doctorName(doctor), doctor.specialties?.map((item) => item.name).join(' '),
        doctor.specialty, doctor.licenseNumber, doctor.email,
      ].join(' ')).includes(query);
      const matchesStatus = statusFilter === 'ALL' || doctor.active === (statusFilter === 'ACTIVE');
      const matchesSpecialty = !specialtyFilter || doctor.specialties?.some((item) => item.name === specialtyFilter)
        || doctor.specialty === specialtyFilter;
      return matchesSearch && matchesStatus && matchesSpecialty;
    });
  }, [doctors, search, statusFilter, specialtyFilter]);

  const activeDoctors = doctors.filter((doctor) => doctor.active).length;
  const hasFilters = Boolean(search || specialtyFilter || statusFilter !== 'ALL');
  const isSaving = pendingDoctorId !== null;
  const summaryUnavailable = isLoading || Boolean(loadError);
  const selectedUser = availableUsers.find((user) => user.id === Number(form.userId));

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

  const openDoctorForm = async (doctor = null) => {
    setSelectedDoctor(doctor);
    setAccountMode(doctor ? 'existing' : 'new');
    setForm(doctor ? {
      userId: String(doctor.userId),
      specialtyIds: doctor.specialties?.map((item) => item.id) || [doctor.specialtyId],
      licenseNumber: doctor.licenseNumber || '',
      biography: doctor.biography || '',
    } : emptyForm);
    setFormError('');
    setActionError('');
    setShowForm(true);
    setIsLoadingOptions(true);
    try {
      const [users, specialtyItems] = await Promise.all([
        listAvailableDoctorUsers(doctor?.id),
        listSpecialtiesForAdmin(),
      ]);
      setAvailableUsers(users);
      const assignedIds = doctor?.specialties?.map((item) => item.id) || [doctor?.specialtyId];
      setSpecialtyOptions(specialtyItems.filter((item) => item.active || assignedIds.includes(item.id)));
    } catch (error) {
      setFormError(error.message || 'No se pudieron cargar las cuentas y especialidades.');
    } finally {
      setIsLoadingOptions(false);
    }
  };

  const closeDoctorForm = () => {
    if (pendingDoctorId !== null) return;
    setShowForm(false);
    setSelectedDoctor(null);
    setForm(emptyForm);
    setFormError('');
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (!selectedDoctor && accountMode === 'existing' && !form.userId) {
      setFormError('Selecciona una cuenta DOCTOR previamente registrada.');
      return;
    }
    if (!selectedDoctor && accountMode === 'new'
      && (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim() || !form.password)) {
      setFormError('Completa los datos de acceso del médico.');
      return;
    }
    if (form.specialtyIds.length === 0) {
      setFormError('Selecciona al menos una especialidad activa.');
      return;
    }
    if (!form.licenseNumber.trim()) {
      setFormError('El número de colegiatura (CMP) es obligatorio.');
      return;
    }
    setFormError('');
    setConfirmation({
      type: 'doctor-form',
      doctor: selectedDoctor,
      values: {
        ...(selectedDoctor || accountMode === 'existing'
          ? { userId: Number(form.userId) }
          : {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
          }),
        specialtyIds: form.specialtyIds,
        licenseNumber: form.licenseNumber.trim(),
        biography: form.biography.trim(),
      },
    });
  };

  const requestStatusChange = (doctor) => {
    setActionError('');
    setNotice('');
    setConfirmation({ type: 'status', doctor, active: !doctor.active });
  };

  const confirmAction = async () => {
    if (!confirmation || isSaving) return;
    const currentConfirmation = confirmation;
    const statusChange = currentConfirmation.type === 'status';
    const doctorId = statusChange ? currentConfirmation.doctor.id : currentConfirmation.doctor?.id ?? 'new';
    setPendingDoctorId(doctorId);
    setActionError('');
    setNotice('');

    try {
      if (statusChange) {
        const updatedDoctor = await updateDoctorStatus(currentConfirmation.doctor.id, currentConfirmation.active);
        setDoctors((current) => current.map((item) => item.id === updatedDoctor.id ? updatedDoctor : item));
        setNotice(`${doctorName(updatedDoctor)}: estado ${updatedDoctor.active ? 'habilitado' : 'inhabilitado'}.`);
      } else {
        const savedDoctor = currentConfirmation.doctor
          ? await updateDoctor(currentConfirmation.doctor.id, currentConfirmation.values)
          : currentConfirmation.values.userId
            ? await createDoctor(currentConfirmation.values)
            : await onboardDoctor(currentConfirmation.values);
        setDoctors((current) => currentConfirmation.doctor
          ? current.map((item) => item.id === savedDoctor.id ? savedDoctor : item)
          : [...current, savedDoctor]);
        setShowForm(false);
        setSelectedDoctor(null);
        setForm(emptyForm);
        setNotice(currentConfirmation.doctor ? 'Los datos del médico se actualizaron.' : 'El médico se agregó correctamente.');
      }
      setConfirmation(null);
    } catch (error) {
      if (statusChange) {
        setActionError(statusError(error));
      } else {
        setFormError(error.message || 'No se pudieron guardar los datos del médico.');
      }
      setConfirmation(null);
    } finally {
      setPendingDoctorId(null);
    }
  };

  const confirmationIsStatus = confirmation?.type === 'status';
  const confirmationActive = confirmation?.active;

  return (
    <main className="doctors-management-page">
      <header className="doctors-management-header">
        <div>
          <span className="doctors-management-eyebrow"><Stethoscope size={15} aria-hidden="true" /> Administración</span>
          <h1>Médicos</h1>
          <p>Asocia perfiles médicos con cuentas DOCTOR registradas y administra su disponibilidad.</p>
        </div>
        <div className="doctors-management-header__actions">
          <button className="doctors-primary-button" disabled={isLoading || isSaving} onClick={() => openDoctorForm()} type="button">
            <Plus size={16} aria-hidden="true" /> Agregar médico
          </button>
          <button className="doctors-secondary-button" disabled={isLoading || isSaving} onClick={refreshDoctors} type="button">
            <RefreshCw size={16} aria-hidden="true" /> Actualizar
          </button>
        </div>
      </header>

      <dl className="doctors-management-summary">
        <div><dt>Total de médicos</dt><dd>{summaryUnavailable ? '—' : doctors.length}</dd></div>
        <div><dt><span className="doctor-summary-dot doctor-summary-dot--active" /> Habilitados</dt><dd>{summaryUnavailable ? '—' : activeDoctors}</dd></div>
        <div><dt><span className="doctor-summary-dot" /> Inhabilitados</dt><dd>{summaryUnavailable ? '—' : doctors.length - activeDoctors}</dd></div>
      </dl>

      <p className="doctors-management-note"><AlertCircle size={17} aria-hidden="true" /> Al inhabilitar un médico, dejará de ofrecerse para nuevas citas; sus citas e historial permanecen. Puedes habilitarlo nuevamente.</p>
      {notice && <p className="doctors-feedback doctors-feedback--success" role="status"><CheckCircle2 size={18} aria-hidden="true" /> {notice}</p>}
      {actionError && <p className="doctors-feedback doctors-feedback--error" role="alert"><AlertCircle size={18} aria-hidden="true" /> {actionError}</p>}

      <section aria-label="Filtros de médicos" className="doctors-management-filters">
        <div className="doctor-filter-field doctor-filter-field--search">
          <label htmlFor="doctor-search">Buscar médico</label>
          <span className="doctor-search-input"><Search size={17} aria-hidden="true" /><input id="doctor-search" onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, correo, especialidad o CMP" type="search" value={search} /></span>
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
          <select id="doctor-status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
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
          <div className="doctors-management-empty" role="status"><Stethoscope size={30} aria-hidden="true" /><h2>{doctors.length === 0 ? 'No hay médicos registrados' : 'No se encontraron médicos'}</h2><p>{doctors.length === 0 ? 'Agrega un perfil médico y vincúlalo a una cuenta con rol DOCTOR.' : 'Prueba con otro nombre, especialidad o estado.'}</p>{hasFilters && <button className="doctors-secondary-button" onClick={clearFilters} type="button">Limpiar filtros</button>}</div>
        ) : (
          <>
            <div aria-label="Lista de médicos" className="doctors-management-table-scroll" role="region" tabIndex={0}>
              <table className="doctors-management-table">
                <thead><tr><th scope="col">Médico</th><th scope="col">Especialidad</th><th scope="col">CMP</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
                <tbody>
                  {visibleDoctors.map((doctor) => (
                    <tr key={doctor.id}>
                      <th scope="row"><span className="doctor-table-name">{doctorName(doctor)}</span>{doctor.email && <span className="doctor-table-email">{doctor.email}</span>}</th>
                      <td>{doctor.specialties?.map((item) => item.name).join(', ') || doctor.specialty || 'Sin especialidad'}</td>
                      <td className="doctor-table-license">{doctor.licenseNumber || 'Sin registrar'}</td>
                      <td><span className={`doctor-status-badge ${doctor.active ? 'doctor-status-badge--active' : ''}`}><span />{doctor.active ? 'Habilitado' : 'Inhabilitado'}</span></td>
                      <td>
                        <div className="doctor-row-actions">
                          <button aria-label={`Editar ${doctorName(doctor)}`} className="doctor-edit-action" disabled={isSaving} onClick={() => openDoctorForm(doctor)} type="button"><Pencil size={15} aria-hidden="true" /> Editar</button>
                          <button aria-label={`${doctor.active ? 'Inhabilitar' : 'Habilitar'} ${doctorName(doctor)}`} className={`doctor-status-action ${doctor.active ? 'doctor-status-action--active' : ''}`} disabled={isSaving} onClick={() => requestStatusChange(doctor)} type="button">
                            {pendingDoctorId === doctor.id ? <><LoaderCircle className="doctor-spinner" size={14} aria-hidden="true" /> Guardando...</> : doctor.active ? 'Inhabilitar' : 'Habilitar'}
                          </button>
                        </div>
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

      {showForm && (
        <div className="doctor-edit-modal" onMouseDown={closeDoctorForm} role="presentation">
          <section aria-labelledby="doctor-form-title" aria-modal="true" className="doctor-edit-modal__content" onMouseDown={(event) => event.stopPropagation()} role="dialog">
            <header className="doctor-edit-modal__header">
              <div><h2 id="doctor-form-title">{selectedDoctor ? 'Editar médico' : 'Agregar médico'}</h2><p>{selectedDoctor ? 'Actualiza el perfil y las especialidades de atención.' : 'Crea el acceso y perfil médico, o vincula una cuenta DOCTOR existente.'}</p></div>
              <button aria-label="Cerrar formulario" disabled={isSaving} onClick={closeDoctorForm} type="button">×</button>
            </header>
            <form onSubmit={handleFormSubmit}>
              {formError && <p className="doctors-feedback doctors-feedback--error" role="alert">{formError}</p>}
              {isLoadingOptions ? <p className="doctor-form-loading" role="status"><LoaderCircle className="doctor-spinner" size={17} /> Cargando cuentas y especialidades...</p> : (
                <>
                  {!selectedDoctor && (
                    <label className="doctor-form-field" htmlFor="doctor-account-mode">Acceso del médico <span>*</span>
                      <select id="doctor-account-mode" onChange={(event) => {
                        setAccountMode(event.target.value);
                        setForm((current) => ({
                          ...current,
                          userId: '',
                          firstName: '',
                          lastName: '',
                          email: '',
                          password: '',
                        }));
                        setFormError('');
                      }} value={accountMode}>
                        <option value="new">Crear cuenta y contraseña inicial</option>
                        <option value="existing">Vincular cuenta DOCTOR existente</option>
                      </select>
                    </label>
                  )}
                  {selectedDoctor || accountMode === 'existing' ? (
                    <>
                      <label className="doctor-form-field" htmlFor="doctor-user">Cuenta DOCTOR <span>*</span>
                        <select id="doctor-user" onChange={(event) => setForm((current) => ({ ...current, userId: event.target.value }))} required value={form.userId}>
                          <option value="">Selecciona una cuenta DOCTOR</option>
                          {availableUsers.map((user) => <option key={user.id} value={user.id}>{user.firstName} {user.lastName} — {user.email}</option>)}
                        </select>
                      </label>
                      {selectedUser ? <div className="doctor-selected-user"><UserRound size={18} aria-hidden="true" /><div><strong>{selectedUser.firstName} {selectedUser.lastName}</strong><span>{selectedUser.email} · {selectedUser.role}</span></div></div> : availableUsers.length === 0 ? <p className="doctor-form-hint">No hay cuentas DOCTOR activas sin vincular.</p> : null}
                    </>
                  ) : (
                    <>
                      <label className="doctor-form-field" htmlFor="doctor-first-name">Nombres <span>*</span>
                        <input id="doctor-first-name" maxLength={80} onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))} required value={form.firstName} />
                      </label>
                      <label className="doctor-form-field" htmlFor="doctor-last-name">Apellidos <span>*</span>
                        <input id="doctor-last-name" maxLength={100} onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))} required value={form.lastName} />
                      </label>
                      <label className="doctor-form-field" htmlFor="doctor-email">Correo de acceso <span>*</span>
                        <input autoComplete="email" id="doctor-email" maxLength={254} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} required type="email" value={form.email} />
                      </label>
                      <label className="doctor-form-field" htmlFor="doctor-password">Contraseña inicial <span>*</span>
                        <input autoComplete="new-password" id="doctor-password" maxLength={72} minLength={8} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} required type="password" value={form.password} />
                        <small>Al menos 8 caracteres. Entrégala al médico por un canal seguro.</small>
                      </label>
                    </>
                  )}
                  <fieldset className="doctor-specialty-options">
                    <legend>Especialidades <span>*</span></legend>
                    {specialtyOptions.map((item) => (
                      <label key={item.id}>
                        <input
                          checked={form.specialtyIds.includes(item.id)}
                          onChange={(event) => setForm((current) => ({
                            ...current,
                            specialtyIds: event.target.checked
                              ? [...current.specialtyIds, item.id]
                              : current.specialtyIds.filter((id) => id !== item.id),
                          }))}
                          type="checkbox"
                        />
                        <span>{item.name}{item.active ? '' : ' (Inactiva)'}</span>
                      </label>
                    ))}
                    {specialtyOptions.length === 0 && <p className="doctor-form-hint">Crea o habilita una especialidad antes de registrar al médico.</p>}
                  </fieldset>
                  <label className="doctor-form-field" htmlFor="doctor-license">Número de colegiatura (CMP) <span>*</span>
                    <input id="doctor-license" maxLength={50} onChange={(event) => setForm((current) => ({ ...current, licenseNumber: event.target.value }))} required value={form.licenseNumber} />
                  </label>
                  <label className="doctor-form-field" htmlFor="doctor-biography">Biografía
                    <textarea id="doctor-biography" maxLength={2000} onChange={(event) => setForm((current) => ({ ...current, biography: event.target.value }))} rows={3} value={form.biography} />
                  </label>
                </>
              )}
              <footer className="doctor-edit-modal__actions">
                <button className="doctors-secondary-button" disabled={isSaving} onClick={closeDoctorForm} type="button">Cancelar</button>
                <button
                  className="doctors-primary-button"
                  disabled={isSaving || isLoadingOptions
                    || specialtyOptions.length === 0
                    || (!selectedDoctor && accountMode === 'existing' && availableUsers.length === 0)}
                  type="submit"
                >
                  {selectedDoctor ? 'Guardar cambios' : 'Agregar médico'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmation)}
        title={confirmationIsStatus
          ? confirmationActive ? '¿Habilitar médico?' : '¿Inhabilitar médico?'
          : selectedDoctor ? '¿Guardar los cambios?' : '¿Agregar médico?'}
        message={confirmationIsStatus
          ? <><strong>{doctorName(confirmation.doctor)}</strong> {confirmationActive
            ? 'volverá a estar disponible para nuevas citas.'
            : 'dejará de estar disponible para nuevas citas. Las citas e historial se conservarán.'}</>
          : confirmation?.type === 'doctor-form'
            ? <>{confirmation.doctor ? 'Se actualizará el perfil vinculado a ' : 'Se creará un perfil para '}<strong>{selectedUser
              ? `${selectedUser.firstName} ${selectedUser.lastName} (${selectedUser.email})`
              : `${confirmation.values?.firstName || ''} ${confirmation.values?.lastName || ''} (${confirmation.values?.email || ''})`}</strong>. Se asignarán {confirmation.values?.specialtyIds?.length || 0} especialidad(es).</>
            : ''}
        variant={confirmationIsStatus
          ? confirmationActive ? 'enable' : 'danger'
          : selectedDoctor ? 'save' : 'create'}
        confirmLabel={confirmationIsStatus
          ? confirmationActive ? 'Habilitar médico' : 'Inhabilitar médico'
          : selectedDoctor ? 'Guardar cambios' : 'Agregar médico'}
        loading={isSaving}
        onCancel={() => !isSaving && setConfirmation(null)}
        onConfirm={confirmAction}
      />
    </main>
  );
}
