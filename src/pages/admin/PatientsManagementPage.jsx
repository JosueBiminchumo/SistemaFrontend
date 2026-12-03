import { useEffect, useMemo, useState } from 'react';
import { Search, UsersRound } from 'lucide-react';
import { listAdminPatients } from '../../services/adminService';
import './AdminDirectoryPage.css';

export default function PatientsManagementPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listAdminPatients()
      .then((items) => { if (active) setPatients(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visiblePatients = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es');
    return patients.filter((patient) => [
      patient.firstName, patient.lastName, patient.email, patient.documentNumber,
    ].join(' ').toLocaleLowerCase('es').includes(query));
  }, [patients, search]);

  return (
    <main className="admin-directory-page">
      <header className="admin-directory-page__header">
        <div>
          <span className="admin-directory-page__eyebrow"><UsersRound size={15} aria-hidden="true" /> Administración</span>
          <h1>Pacientes</h1>
          <p>Consulta los pacientes registrados en el sistema.</p>
        </div>
        <label className="admin-directory-search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Buscar paciente" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, correo o DNI" type="search" value={search} />
        </label>
      </header>
      {error && <p className="admin-directory-error" role="alert">{error}</p>}
      {loading ? <p role="status">Cargando pacientes...</p> : error ? null : (
        <section aria-busy={loading} className="admin-directory-card">
          {visiblePatients.length === 0 ? <p className="admin-directory-empty">{patients.length ? 'No se encontraron pacientes con esa búsqueda.' : 'Todavía no hay pacientes registrados.'}</p> : (
            <div className="admin-directory-table-scroll" role="region" aria-label="Lista de pacientes" tabIndex={0}>
              <table className="admin-directory-table">
                <thead><tr><th>Paciente</th><th>Correo</th><th>DNI</th><th>Fecha de nacimiento</th><th>Teléfono</th></tr></thead>
                <tbody>
                  {visiblePatients.map((patient) => (
                    <tr key={patient.id}>
                      <th scope="row">{patient.firstName} {patient.lastName}</th>
                      <td>{patient.email}</td>
                      <td>{patient.documentNumber}</td>
                      <td>{patient.birthDate}</td>
                      <td>{patient.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <footer className="admin-directory-footer">Mostrando {visiblePatients.length} de {patients.length} pacientes</footer>
        </section>
      )}
    </main>
  );
}
