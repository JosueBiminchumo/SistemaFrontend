import { useEffect, useMemo, useState } from 'react';
import { CircleUserRound, Search } from 'lucide-react';
import { listAdminUsers } from '../../services/adminService';
import './AdminDirectoryPage.css';

const roleLabels = { ADMIN: 'Administrador', DOCTOR: 'Médico', PATIENT: 'Paciente' };

export default function UsersManagementPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listAdminUsers()
      .then((items) => { if (active) setUsers(items); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es');
    return users.filter((user) => [
      user.firstName, user.lastName, user.email, roleLabels[user.role], user.role,
    ].join(' ').toLocaleLowerCase('es').includes(query));
  }, [users, search]);

  return (
    <main className="admin-directory-page">
      <header className="admin-directory-page__header">
        <div>
          <span className="admin-directory-page__eyebrow"><CircleUserRound size={15} aria-hidden="true" /> Administración</span>
          <h1>Usuarios</h1>
          <p>Consulta las cuentas y sus roles de acceso.</p>
        </div>
        <label className="admin-directory-search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Buscar usuario" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, correo o rol" type="search" value={search} />
        </label>
      </header>
      {error && <p className="admin-directory-error" role="alert">{error}</p>}
      {loading ? <p role="status">Cargando usuarios...</p> : error ? null : (
        <section aria-busy={loading} className="admin-directory-card">
          {visibleUsers.length === 0 ? <p className="admin-directory-empty">{users.length ? 'No se encontraron usuarios con esa búsqueda.' : 'Todavía no hay usuarios registrados.'}</p> : (
            <div className="admin-directory-table-scroll" role="region" aria-label="Lista de usuarios" tabIndex={0}>
              <table className="admin-directory-table">
                <thead><tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Registrado</th></tr></thead>
                <tbody>
                  {visibleUsers.map((user) => (
                    <tr key={user.id}>
                      <th scope="row">{user.firstName} {user.lastName}</th>
                      <td>{user.email}</td>
                      <td>{roleLabels[user.role] ?? user.role}</td>
                      <td><span className={`admin-user-state ${user.active ? 'admin-user-state--active' : ''}`}>{user.active ? 'Activo' : 'Inactivo'}</span></td>
                      <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString('es-PE') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <footer className="admin-directory-footer">Mostrando {visibleUsers.length} de {users.length} usuarios</footer>
        </section>
      )}
    </main>
  );
}
