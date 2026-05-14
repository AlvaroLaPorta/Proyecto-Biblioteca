let currentPage = 1;
let currentEstado = '';
checkAuth();

async function checkAuth() {
  const res = await fetch('/api/auth/check');
  const data = await res.json();
  if (!data.authenticated) { window.location.href = '/admin/login.html'; return; }
  document.getElementById('adminName').textContent = data.admin.nombre || 'Admin';
  loadLoans();
  document.getElementById('searchInput').addEventListener('input', () => {
    clearTimeout(window._st);
    window._st = setTimeout(() => loadLoans(1), 400);
  });
  setupLoanForm();
}

function filterByEstado(btn, estado) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentEstado = estado;
  loadLoans(1);
}

async function loadLoans(page = 1) {
  currentPage = page;
  const search = document.getElementById('searchInput').value;
  const params = new URLSearchParams({ page, limit: 15, search });
  if (currentEstado) params.set('estado', currentEstado);

  try {
    const res = await fetch(`/api/admin/loans?${params}`);
    const data = await res.json();
    document.getElementById('tableInfo').textContent = `${data.total} préstamo${data.total !== 1 ? 's' : ''}`;
    const tbody = document.getElementById('loansTableBody');

    if (data.loans.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-state__icon">🔄</div><p>No se encontraron préstamos</p></div></td></tr>';
    } else {
      tbody.innerHTML = data.loans.map(l => {
        const badgeClass = l.estado === 'activo' ? 'active' : l.estado === 'vencido' ? 'overdue' : 'returned';
        let actions = '';
        if (l.estado === 'activo') {
          actions = `
            <button class="btn btn--secondary btn--small" onclick="returnLoan(${l.id})" title="Registrar devolución">✅ Devolver</button>
            <button class="btn btn--danger btn--small" onclick="markOverdue(${l.id})" title="Marcar vencido">⚠️</button>`;
        } else if (l.estado === 'vencido') {
          actions = `<button class="btn btn--secondary btn--small" onclick="returnLoan(${l.id})">✅ Devolver</button>`;
        } else {
          actions = '<span style="color:var(--text-muted);font-size:0.82rem">Completado</span>';
        }
        return `<tr>
          <td><strong>${l.libro_titulo}</strong><br><span style="font-size:0.8rem;color:var(--text-muted)">${l.libro_autor || ''}</span></td>
          <td>${l.usuario_nombre} ${l.usuario_apellido}<br><span style="font-size:0.8rem;color:var(--text-muted)">DNI: ${l.usuario_dni}</span></td>
          <td>${l.fecha_prestamo}</td>
          <td>${l.fecha_devolucion_esperada || '-'}</td>
          <td><span class="badge badge--${badgeClass}">${l.estado}</span></td>
          <td><div class="btn-group">${actions}</div></td>
        </tr>`;
      }).join('');
    }

    document.getElementById('paginationInfo').textContent = `Página ${data.page} de ${data.totalPages}`;
    const pc = document.getElementById('paginationBtns');
    if (data.totalPages <= 1) { pc.innerHTML = ''; return; }
    pc.innerHTML = `
      <button class="btn btn--secondary btn--small" onclick="loadLoans(${data.page-1})" ${data.page<=1?'disabled':''}>←</button>
      <button class="btn btn--secondary btn--small" onclick="loadLoans(${data.page+1})" ${data.page>=data.totalPages?'disabled':''}>→</button>`;
  } catch (e) { console.error(e); }
}

async function returnLoan(id) {
  if (!confirm('¿Registrar la devolución de este préstamo?')) return;
  try {
    const res = await fetch(`/api/admin/loans/${id}/return`, { method: 'PUT' });
    if (!res.ok) { const d = await res.json(); showToast(d.error, 'error'); return; }
    loadLoans(currentPage);
    showToast('Devolución registrada', 'success');
  } catch (e) { showToast('Error', 'error'); }
}

async function markOverdue(id) {
  if (!confirm('¿Marcar este préstamo como vencido?')) return;
  try {
    const res = await fetch(`/api/admin/loans/${id}/overdue`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
    if (!res.ok) { const d = await res.json(); showToast(d.error, 'error'); return; }
    loadLoans(currentPage);
    showToast('Préstamo marcado como vencido', 'warning');
  } catch (e) { showToast('Error', 'error'); }
}

function setupLoanForm() {
  let bookTimeout, userTimeout;
  document.getElementById('loanBookSearch').addEventListener('input', (e) => {
    clearTimeout(bookTimeout);
    bookTimeout = setTimeout(() => searchBooks(e.target.value), 400);
  });
  document.getElementById('loanUserSearch').addEventListener('input', (e) => {
    clearTimeout(userTimeout);
    userTimeout = setTimeout(() => searchUsers(e.target.value), 400);
  });
  // Set default return date to 14 days from now
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 14);
  document.getElementById('loanFechaDevolucion').value = defaultDate.toISOString().split('T')[0];
}

async function searchBooks(query) {
  const select = document.getElementById('loanBookId');
  if (!query) { select.innerHTML = '<option value="">Seleccionar libro...</option>'; return; }
  try {
    const res = await fetch(`/api/books/search?titulo=${encodeURIComponent(query)}&limit=10`);
    const data = await res.json();
    select.innerHTML = '<option value="">Seleccionar libro...</option>' +
      data.books.map(b => `<option value="${b.id}">${b.titulo} - ${b.autor || 'Sin autor'} (${b.cantidad} ej.)</option>`).join('');
  } catch (e) { console.error(e); }
}

async function searchUsers(query) {
  const select = document.getElementById('loanUserId');
  if (!query) { select.innerHTML = '<option value="">Seleccionar usuario...</option>'; return; }
  try {
    const res = await fetch(`/api/admin/users?search=${encodeURIComponent(query)}&limit=10&activo=1`);
    const data = await res.json();
    select.innerHTML = '<option value="">Seleccionar usuario...</option>' +
      data.users.map(u => `<option value="${u.id}">${u.apellido}, ${u.nombre} - DNI: ${u.dni}</option>`).join('');
  } catch (e) { console.error(e); }
}

function openLoanForm() {
  document.getElementById('loanBookSearch').value = '';
  document.getElementById('loanUserSearch').value = '';
  document.getElementById('loanBookId').innerHTML = '<option value="">Seleccionar libro...</option>';
  document.getElementById('loanUserId').innerHTML = '<option value="">Seleccionar usuario...</option>';
  document.getElementById('loanObservaciones').value = '';
  document.getElementById('loanFormError').style.display = 'none';
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 14);
  document.getElementById('loanFechaDevolucion').value = defaultDate.toISOString().split('T')[0];
  document.getElementById('loanFormModal').classList.add('active');
}

function closeLoanForm() { document.getElementById('loanFormModal').classList.remove('active'); }

async function saveLoan() {
  const libro_id = document.getElementById('loanBookId').value;
  const usuario_id = document.getElementById('loanUserId').value;
  const fecha_devolucion_esperada = document.getElementById('loanFechaDevolucion').value;
  const observaciones = document.getElementById('loanObservaciones').value;

  if (!libro_id || !usuario_id) {
    document.getElementById('loanFormError').textContent = 'Debe seleccionar un libro y un usuario';
    document.getElementById('loanFormError').style.display = 'block';
    return;
  }

  try {
    const res = await fetch('/api/admin/loans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ libro_id: parseInt(libro_id), usuario_id: parseInt(usuario_id), fecha_devolucion_esperada, observaciones })
    });
    const data = await res.json();
    if (!res.ok) { document.getElementById('loanFormError').textContent = data.error; document.getElementById('loanFormError').style.display = 'block'; return; }
    closeLoanForm();
    loadLoans(currentPage);
    showToast('Préstamo registrado', 'success');
  } catch (e) {
    document.getElementById('loanFormError').textContent = 'Error de conexión';
    document.getElementById('loanFormError').style.display = 'block';
  }
}

function showToast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast toast--${type}`;
  t.textContent = msg;
  document.getElementById('toastContainer').appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/admin/login.html'; }
