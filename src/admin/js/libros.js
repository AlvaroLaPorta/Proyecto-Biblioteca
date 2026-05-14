let currentPage = 1;
checkAuth();

async function checkAuth() {
  const res = await fetch('/api/auth/check');
  const data = await res.json();
  if (!data.authenticated) { window.location.href = '/admin/login.html'; return; }
  document.getElementById('adminName').textContent = data.admin.nombre || 'Admin';
  loadBooks();
  setupSearch();
}

let searchTimeout;
function setupSearch() {
  document.getElementById('searchInput').addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => loadBooks(1), 400);
  });
}

async function loadBooks(page = 1) {
  currentPage = page;
  const search = document.getElementById('searchInput').value;
  try {
    const res = await fetch(`/api/admin/books?page=${page}&limit=15&search=${encodeURIComponent(search)}`);
    const data = await res.json();
    document.getElementById('tableInfo').textContent = `${data.total} libro${data.total !== 1 ? 's' : ''} en total`;

    const tbody = document.getElementById('booksTableBody');
    if (data.books.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-state__icon">📚</div><p>No se encontraron libros</p></div></td></tr>';
    } else {
      tbody.innerHTML = data.books.map(b => `<tr>
        <td><strong>${b.titulo}</strong></td>
        <td>${b.autor || '-'}</td>
        <td>${b.categoria ? `<span class="badge badge--active">${b.categoria}</span>` : '-'}</td>
        <td>${b.editorial || '-'}</td>
        <td>${b.cantidad}</td>
        <td><div class="btn-group">
          <button class="btn btn--secondary btn--small btn--icon" onclick='editBook(${JSON.stringify(b)})' title="Editar">✏️</button>
          <button class="btn btn--danger btn--small btn--icon" onclick="deleteBook(${b.id}, '${b.titulo.replace(/'/g, "\\'")}')" title="Eliminar">🗑️</button>
        </div></td>
      </tr>`).join('');
    }
    renderPagination(data.page, data.totalPages);
  } catch (e) { console.error(e); }
}

function renderPagination(current, total) {
  document.getElementById('paginationInfo').textContent = `Página ${current} de ${total}`;
  const container = document.getElementById('paginationBtns');
  if (total <= 1) { container.innerHTML = ''; return; }
  container.innerHTML = `
    <button class="btn btn--secondary btn--small" onclick="loadBooks(${current-1})" ${current<=1?'disabled':''}>←</button>
    <button class="btn btn--secondary btn--small" onclick="loadBooks(${current+1})" ${current>=total?'disabled':''}>→</button>
  `;
}

function openBookForm(book = null) {
  document.getElementById('bookFormTitle').textContent = book ? 'Editar Libro' : 'Agregar Libro';
  document.getElementById('bookId').value = book ? book.id : '';
  document.getElementById('bookTitulo').value = book ? book.titulo : '';
  document.getElementById('bookAutor').value = book ? (book.autor || '') : '';
  document.getElementById('bookEditorial').value = book ? (book.editorial || '') : '';
  document.getElementById('bookCategoria').value = book ? (book.categoria || '') : '';
  document.getElementById('bookEdicion').value = book ? (book.edicion || '') : '';
  document.getElementById('bookIsbn').value = book ? (book.isbn || '') : '';
  document.getElementById('bookAnio').value = book ? (book.anio || '') : '';
  document.getElementById('bookCantidad').value = book ? book.cantidad : 1;
  document.getElementById('bookDescripcion').value = book ? (book.descripcion || '') : '';
  document.getElementById('bookFormError').style.display = 'none';
  document.getElementById('bookFormModal').classList.add('active');
}

function editBook(book) { openBookForm(book); }
function closeBookForm() { document.getElementById('bookFormModal').classList.remove('active'); }

async function saveBook() {
  const id = document.getElementById('bookId').value;
  const body = {
    titulo: document.getElementById('bookTitulo').value,
    autor: document.getElementById('bookAutor').value,
    editorial: document.getElementById('bookEditorial').value,
    categoria: document.getElementById('bookCategoria').value,
    edicion: document.getElementById('bookEdicion').value,
    isbn: document.getElementById('bookIsbn').value,
    anio: document.getElementById('bookAnio').value ? parseInt(document.getElementById('bookAnio').value) : null,
    cantidad: parseInt(document.getElementById('bookCantidad').value) || 1,
    descripcion: document.getElementById('bookDescripcion').value,
  };

  if (!body.titulo) {
    document.getElementById('bookFormError').textContent = 'El título es requerido';
    document.getElementById('bookFormError').style.display = 'block';
    return;
  }

  try {
    const url = id ? `/api/admin/books/${id}` : '/api/admin/books';
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) {
      document.getElementById('bookFormError').textContent = data.error;
      document.getElementById('bookFormError').style.display = 'block';
      return;
    }
    closeBookForm();
    loadBooks(currentPage);
    showToast(id ? 'Libro actualizado' : 'Libro agregado', 'success');
  } catch (e) {
    document.getElementById('bookFormError').textContent = 'Error de conexión';
    document.getElementById('bookFormError').style.display = 'block';
  }
}

async function deleteBook(id, titulo) {
  if (!confirm(`¿Eliminar "${titulo}"?`)) return;
  try {
    const res = await fetch(`/api/admin/books/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { showToast(data.error, 'error'); return; }
    loadBooks(currentPage);
    showToast('Libro eliminado', 'success');
  } catch (e) { showToast('Error al eliminar', 'error'); }
}

function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/admin/login.html';
}
