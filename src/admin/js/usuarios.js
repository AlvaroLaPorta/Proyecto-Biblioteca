let currentPage = 1;
checkAuth();

async function checkAuth() {
  const res = await fetch('/api/auth/check');
  const data = await res.json();
  if (!data.authenticated) { window.location.href = '/admin/login.html'; return; }
  document.getElementById('adminName').textContent = data.admin.nombre || 'Admin';
  loadUsers();
  document.getElementById('searchInput').addEventListener('input', () => {
    clearTimeout(window._st);
    window._st = setTimeout(() => loadUsers(1), 400);
  });
}

async function loadUsers(page = 1) {
  currentPage = page;
  const search = document.getElementById('searchInput').value;
  try {
    const res = await fetch(`/api/admin/users?page=${page}&limit=15&search=${encodeURIComponent(search)}`);
    const data = await res.json();
    document.getElementById('tableInfo').textContent = `${data.total} usuario${data.total !== 1 ? 's' : ''}`;
    const tbody = document.getElementById('usersTableBody');
    if (data.users.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-state__icon">👥</div><p>No se encontraron usuarios</p></div></td></tr>';
    } else {
      tbody.innerHTML = data.users.map(u => `<tr>
        <td><strong>${u.apellido}, ${u.nombre}</strong></td>
        <td>${u.dni}</td>
        <td>${u.email || '-'}</td>
        <td>${u.telefono || '-'}</td>
        <td><span class="badge ${u.activo ? 'badge--active' : 'badge--inactive'}">${u.activo ? 'Activo' : 'Baja'}</span></td>
        <td><div class="btn-group">
          <button class="btn btn--secondary btn--small btn--icon" onclick='editUser(${JSON.stringify(u)})' title="Editar">✏️</button>
          <button class="btn ${u.activo ? 'btn--danger' : 'btn--secondary'} btn--small btn--icon" onclick="toggleUser(${u.id})" title="${u.activo ? 'Dar de baja' : 'Reactivar'}">${u.activo ? '🚫' : '✅'}</button>
        </div></td>
      </tr>`).join('');
    }
    document.getElementById('paginationInfo').textContent = `Página ${data.page} de ${data.totalPages}`;
    const pc = document.getElementById('paginationBtns');
    if (data.totalPages <= 1) { pc.innerHTML = ''; return; }
    pc.innerHTML = `
      <button class="btn btn--secondary btn--small" onclick="loadUsers(${data.page-1})" ${data.page<=1?'disabled':''}>←</button>
      <button class="btn btn--secondary btn--small" onclick="loadUsers(${data.page+1})" ${data.page>=data.totalPages?'disabled':''}>→</button>`;
  } catch (e) { console.error(e); }
}

function openUserForm(user = null) {
  document.getElementById('userFormTitle').textContent = user ? 'Editar Usuario' : 'Registrar Usuario';
  document.getElementById('userId').value = user ? user.id : '';
  document.getElementById('userNombre').value = user ? user.nombre : '';
  document.getElementById('userApellido').value = user ? user.apellido : '';
  document.getElementById('userDni').value = user ? user.dni : '';
  document.getElementById('userEmail').value = user ? (user.email || '') : '';
  document.getElementById('userTelefono').value = user ? (user.telefono || '') : '';
  document.getElementById('userDireccion').value = user ? (user.direccion || '') : '';
  document.getElementById('userFormError').style.display = 'none';
  document.getElementById('userFormModal').classList.add('active');
}

function editUser(u) { openUserForm(u); }
function closeUserForm() { document.getElementById('userFormModal').classList.remove('active'); }

async function saveUser() {
  const id = document.getElementById('userId').value;
  const body = {
    nombre: document.getElementById('userNombre').value,
    apellido: document.getElementById('userApellido').value,
    dni: document.getElementById('userDni').value,
    email: document.getElementById('userEmail').value,
    telefono: document.getElementById('userTelefono').value,
    direccion: document.getElementById('userDireccion').value,
  };
  if (!body.nombre || !body.apellido || !body.dni) {
    document.getElementById('userFormError').textContent = 'Nombre, apellido y DNI son requeridos';
    document.getElementById('userFormError').style.display = 'block';
    return;
  }
  try {
    const url = id ? `/api/admin/users/${id}` : '/api/admin/users';
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { document.getElementById('userFormError').textContent = data.error; document.getElementById('userFormError').style.display = 'block'; return; }
    closeUserForm();
    loadUsers(currentPage);
    showToast(id ? 'Usuario actualizado' : 'Usuario registrado', 'success');
  } catch (e) { document.getElementById('userFormError').textContent = 'Error de conexión'; document.getElementById('userFormError').style.display = 'block'; }
}

async function toggleUser(id) {
  const action = confirm('¿Cambiar estado del usuario?');
  if (!action) return;
  try {
    const res = await fetch(`/api/admin/users/${id}/toggle`, { method: 'PUT' });
    const data = await res.json();
    if (!res.ok) { showToast(data.error, 'error'); return; }
    loadUsers(currentPage);
    showToast(data.activo ? 'Usuario reactivado' : 'Usuario dado de baja', 'success');
  } catch (e) { showToast('Error', 'error'); }
}

function showToast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast toast--${type}`;
  t.textContent = msg;
  document.getElementById('toastContainer').appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/admin/login.html'; }
