checkAuth();

async function checkAuth() {
  const res = await fetch('/api/auth/check');
  const data = await res.json();
  if (!data.authenticated) { window.location.href = '/admin/login.html'; return; }
  document.getElementById('adminName').textContent = data.admin.nombre || 'Admin';
  loadStats();
  loadRecentLoans();
}

async function loadStats() {
  try {
    const res = await fetch('/api/admin/stats');
    const s = await res.json();
    document.getElementById('statBooks').textContent = s.totalBooks;
    document.getElementById('statUsers').textContent = s.totalUsers;
    document.getElementById('statActive').textContent = s.activeLoans;
    document.getElementById('statOverdue').textContent = s.overdueLoans;
    document.getElementById('statMonth').textContent = s.monthLoans;
  } catch (e) { console.error(e); }
}

async function loadRecentLoans() {
  try {
    const res = await fetch('/api/admin/loans?limit=8');
    const data = await res.json();
    const tbody = document.getElementById('recentLoans');
    if (data.loans.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state">No hay préstamos registrados</div></td></tr>';
      return;
    }
    tbody.innerHTML = data.loans.map(l => `
      <tr>
        <td>${l.libro_titulo}</td>
        <td>${l.usuario_nombre} ${l.usuario_apellido}</td>
        <td>${l.fecha_prestamo}</td>
        <td><span class="badge badge--${l.estado === 'activo' ? 'active' : l.estado === 'vencido' ? 'overdue' : 'returned'}">${l.estado}</span></td>
      </tr>
    `).join('');
  } catch (e) { console.error(e); }
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/admin/login.html';
}
