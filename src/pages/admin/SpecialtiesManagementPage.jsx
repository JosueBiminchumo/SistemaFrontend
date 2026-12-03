import { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  Bone,
  Brain,
  Eye,
  HeartPulse,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';

import ConfirmModal from '../../components/common/ConfirmModal';
import './SpecialtiesManagementPage.css';
import {
  createSpecialty,
  listSpecialtiesForAdmin,
  updateSpecialty,
  updateSpecialtyStatus,
} from '../../services/specialtyService';
import { listDoctorsForAdmin } from '../../services/doctorService';

const specialtyIcons = {
  heart: HeartPulse,
  sparkles: Sparkles,
  brain: Brain,
  baby: Baby,
  bone: Bone,
  stethoscope: Stethoscope,
  shield: Shield,
  eye: Eye,
};

const emptyForm = {
  name: '',
  description: '',
  doctorIds: [],
};

export default function SpecialtiesManagementPage() {
  const [specialties, setSpecialties] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSpecialty, setSelectedSpecialty] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [assignmentError, setAssignmentError] = useState('');

  useEffect(() => {
    Promise.all([listSpecialtiesForAdmin(), listDoctorsForAdmin()])
      .then(([items, doctorItems]) => {
        setSpecialties(items.map((item) => ({
          ...item,
          description: item.description ?? '',
          icon: 'stethoscope',
        })));
        setDoctors(doctorItems);
      })
      .catch((requestError) => setLoadError(requestError.message))
      .finally(() => setIsLoading(false));
  }, []);

  const filteredSpecialties = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    if (!searchValue) {
      return specialties;
    }

    return specialties.filter(
      (specialty) =>
        specialty.name.toLowerCase().includes(searchValue) ||
        specialty.description.toLowerCase().includes(searchValue),
    );
  }, [search, specialties]);
  const activeDoctors = doctors.filter((doctor) => doctor.active);
  const doctorsAssignedTo = (specialtyId) => doctors.filter((doctor) => (
    doctor.specialties?.some((item) => item.id === specialtyId)
  ));
  const activeDoctorCount = (specialtyId) => doctorsAssignedTo(specialtyId)
    .filter((doctor) => doctor.active).length;
  const assignableDoctors = (specialtyId) => activeDoctors.filter((doctor) => (
    !doctor.specialties?.some((item) => item.id === specialtyId)
  ));
  const syncSpecialtyDoctors = (specialty, doctorIds = []) => {
    const assignedDoctorIds = new Set(doctorIds);
    setDoctors((current) => current.map((doctor) => {
      const currentSpecialties = doctor.specialties ?? [];
      const alreadyAssigned = currentSpecialties.some((item) => item.id === specialty.id);
      if (!alreadyAssigned && !assignedDoctorIds.has(doctor.id)) return doctor;
      const assignedSpecialties = alreadyAssigned
        ? currentSpecialties.map((item) => item.id === specialty.id
          ? { ...item, name: specialty.name, active: specialty.active }
          : item)
        : [...currentSpecialties, { id: specialty.id, name: specialty.name, active: specialty.active }];
      return {
        ...doctor,
        specialty: assignedSpecialties.map((item) => item.name).join(', '),
        specialtyId: assignedSpecialties[0].id,
        specialties: assignedSpecialties,
      };
    }));
  };

  const openNewModal = () => {
    setSelectedSpecialty(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (specialty) => {
    setSelectedSpecialty(specialty);
    setForm({
      name: specialty.name,
      description: specialty.description,
      doctorIds: [],
    });
    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedSpecialty(null);
    setForm(emptyForm);
    setError('');
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const name = form.name.trim();
    const description = form.description.trim();

    if (!name) {
      setError('El nombre de la especialidad es obligatorio.');
      return;
    }

    if (!selectedSpecialty && form.doctorIds.length === 0) {
      setError('Asigna al menos un médico activo a la nueva especialidad.');
      return;
    }

    const duplicatedName = specialties.some(
      (specialty) =>
        specialty.name.toLowerCase() === name.toLowerCase() &&
        specialty.id !== selectedSpecialty?.id,
    );

    if (duplicatedName) {
      setError('Ya existe una especialidad con ese nombre.');
      return;
    }

    setPendingAction({
      type: 'save',
      specialty: selectedSpecialty,
      values: {
        name,
        description,
        doctorIds: form.doctorIds,
      },
    });
  };

  const confirmPendingAction = async () => {
    if (!pendingAction || isSaving) return;
    setIsSaving(true);
    setActionError('');

    try {
      if (pendingAction.type === 'status') {
        const { specialty } = pendingAction;
        const updated = await updateSpecialtyStatus(specialty.id, !specialty.active);
        setSpecialties((current) => current.map((item) => item.id === updated.id
          ? { ...item, ...updated, description: updated.description ?? '' }
          : item));
        syncSpecialtyDoctors(updated);
        setPendingAction(null);
        return;
      }

      if (pendingAction.type === 'enable-assignment') {
        const { specialty, doctorIds } = pendingAction;
        const updated = await updateSpecialtyStatus(specialty.id, true, doctorIds);
        const savedSpecialty = { ...updated, description: updated.description ?? '', icon: specialty.icon };
        setSpecialties((current) => current.map((item) => item.id === savedSpecialty.id
          ? savedSpecialty
          : item));
        syncSpecialtyDoctors(savedSpecialty, doctorIds);
        setPendingAction(null);
        setAssignmentError('');
        return;
      }

      const { specialty: selected, values } = pendingAction;
      const specialty = selected
        ? await updateSpecialty(selected.id, values)
        : await createSpecialty(values);
      const savedSpecialty = {
        ...specialty,
        description: specialty.description ?? '',
        icon: selected?.icon ?? 'stethoscope',
      };
      syncSpecialtyDoctors(savedSpecialty, values.doctorIds);
      setSpecialties((currentSpecialties) => selected
        ? currentSpecialties.map((item) => item.id === savedSpecialty.id ? savedSpecialty : item)
        : [...currentSpecialties, savedSpecialty]);
      closeModal();
      setPendingAction(null);
    } catch (requestError) {
      if (pendingAction.type === 'enable-assignment') {
        setAssignmentError(requestError.message);
      } else if (pendingAction.type === 'status') {
        setActionError(requestError.message);
      } else {
        setError(requestError.message);
      }
      if (pendingAction.type !== 'enable-assignment') {
        setPendingAction(null);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const requestStatusChange = (specialty) => {
    setActionError('');
    if (!specialty.active && activeDoctorCount(specialty.id) === 0) {
      setAssignmentError('');
      setPendingAction({ type: 'enable-assignment', specialty, doctorIds: [] });
      return;
    }
    setPendingAction({ type: 'status', specialty });
  };

  return (
    <main className="specialties-page">
      <header className="specialties-page__header">
        <div>
          <h1>Gestión de especialidades</h1>
          <p>{isLoading ? 'Cargando catálogo...' : `${specialties.length} especialidades registradas`}</p>
        </div>

        <button
          type="button"
          className="specialties-page__new-button"
          onClick={openNewModal}
          disabled={isLoading || Boolean(loadError) || activeDoctors.length === 0}
        >
          <Plus size={17} />
          Nueva especialidad
        </button>
      </header>

      {loadError && <p role="alert" className="specialties-page__empty">{loadError}</p>}
      {!isLoading && !loadError && activeDoctors.length === 0 && (
        <p className="specialty-action-error" role="status">Para registrar una especialidad, primero debe haber al menos un médico activo.</p>
      )}
      {actionError && <p role="alert" className="specialty-action-error">{actionError}</p>}

      <label className="specialties-page__search">
        <Stethoscope size={18} />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar especialidad..."
        />
      </label>

      {isLoading ? (
        <p role="status">Cargando especialidades desde la base de datos...</p>
      ) : loadError ? null : filteredSpecialties.length === 0 ? (
        <div className="specialties-page__empty">
          {specialties.length === 0
            ? 'Aún no hay especialidades registradas.'
            : 'No se encontraron especialidades con ese filtro.'}
        </div>
      ) : (
        <section className="specialties-grid">
          {filteredSpecialties.map((specialty) => {
            const SpecialtyIcon =
              specialtyIcons[specialty.icon] ?? Stethoscope;

            return (
              <article
                key={specialty.id}
                className={`specialty-card ${
                  !specialty.active ? 'specialty-card--inactive' : ''
                }`}
              >
                <div className="specialty-card__top">
                  <div className="specialty-card__icon">
                    <SpecialtyIcon size={21} />
                  </div>

                  <span
                    className={`specialty-card__status ${
                      specialty.active
                        ? 'specialty-card__status--active'
                        : 'specialty-card__status--inactive'
                    }`}
                  >
                    {specialty.active ? 'Activa' : 'Inactiva'}
                  </span>
                </div>

                <h2>{specialty.name}</h2>
                <p>{specialty.description}</p>
                <strong>
                  {doctors.filter((doctor) => doctor.active
                    && doctor.specialties?.some((item) => item.id === specialty.id)).length} médicos activos
                </strong>

                <div className="specialty-card__divider" />

                <div className="specialty-card__actions">
                  <button
                    type="button"
                    className="specialty-card__edit"
                    onClick={() => openEditModal(specialty)}
                  >
                    <Pencil size={15} />
                    Editar
                  </button>

                  <button
                    type="button"
                    className={`specialty-card__toggle ${specialty.active ? '' : 'specialty-card__toggle--enable'}`}
                    onClick={() => requestStatusChange(specialty)}
                    disabled={isSaving}
                    aria-label={
                      specialty.active
                        ? `Deshabilitar ${specialty.name}`
                        : `Activar ${specialty.name}`
                    }
                    title={
                      specialty.active
                        ? 'Deshabilitar especialidad'
                        : 'Habilitar especialidad'
                    }
                  >
                    {specialty.active ? 'Deshabilitar' : 'Habilitar'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {modalOpen && (
        <div
          className="specialty-modal"
          role="presentation"
          onMouseDown={closeModal}
        >
          <section
            className="specialty-modal__content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="specialty-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="specialty-modal__header">
              <h2 id="specialty-modal-title">
                {selectedSpecialty
                  ? 'Editar especialidad'
                  : 'Nueva especialidad'}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar formulario"
              >
                <X size={19} />
              </button>
            </header>

            <form onSubmit={handleSubmit}>
              <div className="specialty-modal__body">
                <label>
                  Nombre <span>*</span>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleFormChange}
                    placeholder="Ejemplo: Cardiología"
                    maxLength={80}
                  />
                </label>

                <label>
                  Descripción
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleFormChange}
                    placeholder="Describe el área de atención"
                    maxLength={180}
                    rows={3}
                  />
                </label>

                {!selectedSpecialty && (
                  <fieldset className="specialty-doctor-assignment">
                    <legend>Médicos que ofrecerán esta especialidad <span>*</span></legend>
                    <p>Selecciona uno o más médicos activos. No cambia las especialidades que ya tienen.</p>
                    {activeDoctors.length === 0 ? (
                      <p role="alert">No hay médicos activos disponibles. Habilita o registra un médico antes de crear la especialidad.</p>
                    ) : activeDoctors.map((doctor) => (
                      <label key={doctor.id}>
                        <input
                          checked={form.doctorIds.includes(doctor.id)}
                          onChange={(event) => setForm((current) => ({
                            ...current,
                            doctorIds: event.target.checked
                              ? [...current.doctorIds, doctor.id]
                              : current.doctorIds.filter((id) => id !== doctor.id),
                          }))}
                          type="checkbox"
                        />
                        <span>{doctor.firstName} {doctor.lastName} — {doctor.email}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                {selectedSpecialty && (
                  <fieldset className="specialty-doctor-assignment">
                    <legend>Asignar médicos</legend>
                    <p>Las asignaciones actuales se conservan. Puedes añadir médicos activos sin quitar a los que ya atienden.</p>
                    {doctorsAssignedTo(selectedSpecialty.id).length > 0 && (
                      <div className="specialty-doctor-assignment__current">
                        <strong>Médicos asignados</strong>
                        {doctorsAssignedTo(selectedSpecialty.id).map((doctor) => (
                          <span key={doctor.id}>
                            {doctor.firstName} {doctor.lastName}
                            {doctor.active ? ' · Activo' : ' · Inactivo'}
                          </span>
                        ))}
                      </div>
                    )}
                    {assignableDoctors(selectedSpecialty.id).length === 0 ? (
                      <p>No hay otros médicos activos disponibles para asignar.</p>
                    ) : assignableDoctors(selectedSpecialty.id).map((doctor) => (
                      <label key={doctor.id}>
                        <input
                          checked={form.doctorIds.includes(doctor.id)}
                          onChange={(event) => setForm((current) => ({
                            ...current,
                            doctorIds: event.target.checked
                              ? [...current.doctorIds, doctor.id]
                              : current.doctorIds.filter((id) => id !== doctor.id),
                          }))}
                          type="checkbox"
                        />
                        <span>{doctor.firstName} {doctor.lastName} — {doctor.email}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                {error && (
                  <p className="specialty-modal__error">{error}</p>
                )}
              </div>

              <footer className="specialty-modal__footer">
                <button
                  type="button"
                  className="specialty-modal__cancel"
                  onClick={closeModal}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="specialty-modal__save"
                  disabled={isSaving || (!selectedSpecialty && !doctors.some((doctor) => doctor.active))}
                >
                  {selectedSpecialty ? 'Guardar cambios' : 'Agregar especialidad'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {pendingAction?.type === 'enable-assignment' && (
        <div className="specialty-modal" role="presentation">
          <section
            className="specialty-modal__content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="enable-specialty-title"
          >
            <header className="specialty-modal__header">
              <h2 id="enable-specialty-title">Asigna médicos para habilitar</h2>
              <button
                type="button"
                onClick={() => !isSaving && setPendingAction(null)}
                aria-label="Cerrar asignación"
                disabled={isSaving}
              >
                <X size={19} />
              </button>
            </header>
            <div className="specialty-modal__body">
              <p>
                <strong>{pendingAction.specialty.name}</strong> no tiene médicos activos asignados.
                Selecciona al menos uno para habilitarla.
              </p>
              <fieldset className="specialty-doctor-assignment">
                <legend>Médicos disponibles <span>*</span></legend>
                {assignableDoctors(pendingAction.specialty.id).length === 0 ? (
                  <p role="status">No hay otros médicos activos disponibles. Registra o habilita un médico antes de continuar.</p>
                ) : assignableDoctors(pendingAction.specialty.id).map((doctor) => (
                  <label key={doctor.id}>
                    <input
                      checked={pendingAction.doctorIds.includes(doctor.id)}
                      onChange={(event) => {
                        setAssignmentError('');
                        setPendingAction((current) => ({
                          ...current,
                          doctorIds: event.target.checked
                            ? [...current.doctorIds, doctor.id]
                            : current.doctorIds.filter((id) => id !== doctor.id),
                        }));
                      }}
                      type="checkbox"
                    />
                    <span>{doctor.firstName} {doctor.lastName} — {doctor.email}</span>
                  </label>
                ))}
              </fieldset>
              {assignmentError && <p className="specialty-modal__error" role="alert">{assignmentError}</p>}
            </div>
            <footer className="specialty-modal__footer">
              <button
                type="button"
                className="specialty-modal__cancel"
                disabled={isSaving}
                onClick={() => setPendingAction(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="specialty-modal__save"
                disabled={isSaving || pendingAction.doctorIds.length === 0}
                onClick={confirmPendingAction}
              >
                {isSaving ? 'Guardando...' : 'Asignar y habilitar'}
              </button>
            </footer>
          </section>
        </div>
      )}
      <ConfirmModal
        open={pendingAction?.type === 'status' || pendingAction?.type === 'save'}
        title={pendingAction?.type === 'status'
          ? pendingAction.specialty.active ? '¿Deshabilitar especialidad?' : '¿Habilitar especialidad?'
          : selectedSpecialty ? '¿Guardar los cambios?' : '¿Agregar especialidad?'}
        message={pendingAction?.type === 'status'
          ? <><strong>{pendingAction.specialty.name}</strong> {pendingAction.specialty.active
            ? 'dejará de estar disponible para nuevas consultas. Su historial y relación con médicos se conservarán.'
            : 'volverá a estar disponible y se conservará su historial y relación con médicos.'}</>
          : selectedSpecialty
            ? 'Se actualizarán los datos de esta especialidad.'
            : 'La especialidad se agregará al catálogo del sistema.'}
        variant={pendingAction?.type === 'status'
          ? pendingAction.specialty.active ? 'danger' : 'enable'
          : selectedSpecialty ? 'save' : 'create'}
        confirmLabel={pendingAction?.type === 'status'
          ? pendingAction.specialty.active ? 'Deshabilitar' : 'Habilitar'
          : selectedSpecialty ? 'Guardar cambios' : 'Agregar'}
        loading={isSaving}
        onCancel={() => !isSaving && setPendingAction(null)}
        onConfirm={confirmPendingAction}
      />
    </main>
  );
}