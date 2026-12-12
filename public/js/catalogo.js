// ─── Catalog Page Logic ───

let currentPage = 1;
const LIMIT = 12;

document.addEventListener('DOMContentLoaded', () => {
  loadCategories();
  loadBooks();
  setupNavbar();
  setupModal();
  setupFilters();
});

async function loadCategories() {
  try {
    const res = await fetch('/api/books/categories');
    const categories = await res.json();
    const select = document.getElementById('filterCategoria');
    categories.forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error('Error loading categories:', err);
  }
}

function getFilters() {
  return {
    titulo: document.getElementById('filterTitulo').value.trim(),
    autor: document.getElementById('filterAutor').value.trim(),
    categoria: document.getElementById('filterCategoria').value,
    editorial: document.getElementById('filterEditorial').value.trim(),
    edicion: document.getElementById('filterEdicion').value.trim(),
  };
}

async function loadBooks(page = 1) {
  currentPage = page;
  const container = document.getElementById('catalogBooks');
  container.innerHTML = '<div class="loading"><div class="loading__spinner"></div><p>Buscando libros...</p></div>';

  const filters = getFilters();
  const params = new URLSearchParams();
  if (filters.titulo) params.set('titulo', filters.titulo);
  if (filters.autor) params.set('autor', filters.autor);
  if (filters.categoria) params.set('categoria', filters.categoria);
  if (filters.editorial) params.set('editorial', filters.editorial);
  if (filters.edicion) params.set('edicion', filters.edicion);
  params.set('page', page);
  params.set('limit', LIMIT);

  try {
    const hasFilters = filters.titulo || filters.autor || filters.categoria || filters.editorial || filters.edicion;
    const url = hasFilters ? `/api/books/search?${params}` : `/api/books?${params}`;
    const res = await fetch(url);
    const data = await res.json();

    document.getElementById('resultsInfo').textContent =
      `Mostrando ${data.books.length} de ${data.total} libro${data.total !== 1 ? 's' : ''}`;

    if (data.books.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state__icon">🔍</div><p class="empty-state__text">No se encontraron libros con esos filtros</p></div>';
      document.getElementById('pagination').innerHTML = '';
      return;
    }

    container.innerHTML = data.books.map(book => createBookCard(book)).join('');
    renderPagination(data.page, data.totalPages);

    // Animate cards in
    const cards = container.querySelectorAll('.book-card');
    cards.forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(20px)';
      setTimeout(() => {
        card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, 50 + i * 50);
    });
  } catch (err) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state__icon">⚠️</div><p class="empty-state__text">Error al cargar los libros</p></div>';
  }
}

function createBookCard(book) {
  return `
    <article class="book-card" onclick="openBookModal(${book.id})">
      <div class="book-card__cover">
        <div class="book-card__cover-placeholder">📖</div>
        ${book.categoria ? `<div class="book-card__badge">${book.categoria}</div>` : ''}
      </div>
      <div class="book-card__info">
        <h3 class="book-card__title">${book.titulo}</h3>
        <p class="book-card__author">${book.autor || 'Autor desconocido'}</p>
        <div class="book-card__meta">
          <span class="book-card__category">${book.editorial || ''}</span>
          <span class="book-card__loans">📖 ${book.total_prestamos || 0}</span>
        </div>
      </div>
    </article>
  `;
}

function renderPagination(current, total) {
  const container = document.getElementById('pagination');
  if (total <= 1) { container.innerHTML = ''; return; }

  let html = `<button class="pagination__btn" onclick="loadBooks(${current - 1})" ${current <= 1 ? 'disabled' : ''}>← Anterior</button>`;

  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - 1 && i <= current + 1)) {
      html += `<button class="pagination__btn ${i === current ? 'active' : ''}" onclick="loadBooks(${i})">${i}</button>`;
    } else if (i === current - 2 || i === current + 2) {
      html += `<span class="pagination__info">...</span>`;
    }
  }

  html += `<button class="pagination__btn" onclick="loadBooks(${current + 1})" ${current >= total ? 'disabled' : ''}>Siguiente →</button>`;
  container.innerHTML = html;
}

function setupFilters() {
  document.getElementById('btnSearch').addEventListener('click', () => loadBooks(1));
  document.getElementById('btnClear').addEventListener('click', () => {
    document.getElementById('filterTitulo').value = '';
    document.getElementById('filterAutor').value = '';
    document.getElementById('filterCategoria').value = '';
    document.getElementById('filterEditorial').value = '';
    document.getElementById('filterEdicion').value = '';
    loadBooks(1);
  });

  // Search on Enter key
  document.querySelectorAll('.filters__input').forEach(input => {
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') loadBooks(1);
    });
  });
}

async function openBookModal(id) {
  try {
    const res = await fetch(`/api/books/${id}`);
    const book = await res.json();
    document.getElementById('modalTitle').textContent = book.titulo;
    document.getElementById('modalAuthor').textContent = book.autor || 'Autor desconocido';
    document.getElementById('modalDesc').textContent = book.descripcion || 'Sin descripción disponible.';

    const details = [
      { label: 'Editorial', value: book.editorial },
      { label: 'Categoría', value: book.categoria },
      { label: 'Edición', value: book.edicion },
      { label: 'Año', value: book.anio > 0 ? book.anio : `${Math.abs(book.anio)} a.C.` },
      { label: 'ISBN', value: book.isbn },
      { label: 'Ejemplares', value: book.cantidad },
      { label: 'Préstamos', value: book.total_prestamos || 0 },
    ].filter(d => d.value);

    document.getElementById('modalDetails').innerHTML = details.map(d => `
      <div class="modal__detail">
        <div class="modal__detail-label">${d.label}</div>
        <div class="modal__detail-value">${d.value}</div>
      </div>
    `).join('');

    document.getElementById('bookModal').classList.add('active');
    document.body.style.overflow = 'hidden';
  } catch (err) {
    console.error('Error:', err);
  }
}

function setupModal() {
  const modal = document.getElementById('bookModal');
  document.getElementById('modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
}

function closeModal() {
  document.getElementById('bookModal').classList.remove('active');
  document.body.style.overflow = '';
}

function setupNavbar() {
  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('navLinks').classList.toggle('open');
  });
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 50);
  });
}
