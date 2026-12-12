// ─── Home Page Logic ───

document.addEventListener('DOMContentLoaded', () => {
  loadFeaturedBooks();
  loadCategories();
  loadStats();
  createParticles();
  setupNavbar();
  setupModal();
  setupScrollAnimations();
});

// ─── Animated particles ───
function createParticles() {
  const container = document.getElementById('particles');
  if (!container) return;
  for (let i = 0; i < 30; i++) {
    const particle = document.createElement('div');
    particle.classList.add('particle');
    particle.style.left = Math.random() * 100 + '%';
    particle.style.top = (60 + Math.random() * 40) + '%';
    particle.style.animationDuration = (6 + Math.random() * 10) + 's';
    particle.style.animationDelay = Math.random() * 8 + 's';
    particle.style.width = (1 + Math.random() * 2) + 'px';
    particle.style.height = particle.style.width;
    container.appendChild(particle);
  }
}

// ─── Stats counters ───
async function loadStats() {
  try {
    const booksRes = await fetch('/api/books?limit=1');
    const booksData = await booksRes.json();
    animateCounter('statLibros', booksData.total || 0);

    const featuredRes = await fetch('/api/books/featured');
    const featured = await featuredRes.json();
    const totalPrestamos = featured.reduce((sum, b) => sum + (b.total_prestamos || 0), 0);
    animateCounter('statPrestamos', totalPrestamos);
    animateCounter('statLectores', Math.max(8, Math.floor(totalPrestamos / 3)));
  } catch (e) {
    document.getElementById('statLibros').textContent = '20+';
    document.getElementById('statLectores').textContent = '50+';
    document.getElementById('statPrestamos').textContent = '100+';
  }
}

function animateCounter(elementId, target) {
  const el = document.getElementById(elementId);
  if (!el) return;
  let current = 0;
  const step = Math.max(1, Math.floor(target / 40));
  const interval = setInterval(() => {
    current += step;
    if (current >= target) { current = target; clearInterval(interval); }
    el.textContent = current;
  }, 30);
}

// ─── Categories ───
const categoryIcons = {
  'Novela': '📕', 'Cuento': '📝', 'Clásico': '🏛️', 'Ciencia Ficción': '🚀',
  'Fantasía': '🐉', 'Infantil': '🧸', 'Historia': '📜', 'Poesía': '🪶',
  'Terror': '👻', 'Biografía': '👤', 'Educación': '🎓', 'Arte': '🎨'
};

async function loadCategories() {
  const grid = document.getElementById('categoriesGrid');
  if (!grid) return;
  try {
    const res = await fetch('/api/books/categories');
    const categories = await res.json();
    if (categories.length === 0) {
      grid.closest('.categories-section').style.display = 'none';
      return;
    }
    grid.innerHTML = categories.map(cat => `
      <a href="/catalogo.html?categoria=${encodeURIComponent(cat)}" class="category-card">
        <div class="category-card__icon">${categoryIcons[cat] || '📚'}</div>
        <div class="category-card__name">${cat}</div>
      </a>
    `).join('');
  } catch (e) {
    grid.closest('.categories-section').style.display = 'none';
  }
}

// ─── Featured Books ───
async function loadFeaturedBooks() {
  const container = document.getElementById('featuredBooks');
  try {
    const res = await fetch('/api/books/featured');
    const books = await res.json();

    if (books.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state__icon">📚</div><p class="empty-state__text">No hay libros destacados todavía</p></div>';
      return;
    }

    container.innerHTML = books.map((book, i) => createBookCard(book, i + 1)).join('');

    const cards = container.querySelectorAll('.book-card');
    cards.forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(20px)';
      setTimeout(() => {
        card.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, 100 + i * 80);
    });
  } catch (err) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state__icon">⚠️</div><p class="empty-state__text">Error al cargar los libros</p></div>';
  }
}

function createBookCard(book, rank) {
  const colors = ['#e8c877','#c49b47','#b8860b','#daa520','#cd853f','#d4a853','#c5944a','#b8860b','#daa520','#cd853f'];
  const color = colors[(rank - 1) % colors.length];
  return `
    <article class="book-card" onclick="openBookModal(${book.id})" data-id="${book.id}">
      <div class="book-card__cover" style="background:linear-gradient(135deg, ${color}15, ${color}05)">
        <div class="book-card__cover-placeholder" style="color:${color}">📖</div>
        ${rank ? `<div class="book-card__rank">#${rank}</div>` : ''}
        ${book.categoria ? `<div class="book-card__badge">${book.categoria}</div>` : ''}
      </div>
      <div class="book-card__info">
        <h3 class="book-card__title">${book.titulo}</h3>
        <p class="book-card__author">${book.autor || 'Autor desconocido'}</p>
        <div class="book-card__meta">
          <span class="book-card__category">${book.editorial || ''}</span>
          <span class="book-card__loans">⭐ ${book.total_prestamos || 0} préstamos</span>
        </div>
      </div>
    </article>
  `;
}

// ─── Book Modal ───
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
      { label: 'Año', value: book.anio > 0 ? book.anio : book.anio ? `${Math.abs(book.anio)} a.C.` : null },
      { label: 'ISBN', value: book.isbn },
      { label: 'Ejemplares', value: book.cantidad },
      { label: 'Préstamos totales', value: book.total_prestamos || 0 },
    ].filter(d => d.value !== null && d.value !== undefined);

    document.getElementById('modalDetails').innerHTML = details.map(d => `
      <div class="modal__detail">
        <div class="modal__detail-label">${d.label}</div>
        <div class="modal__detail-value">${d.value}</div>
      </div>
    `).join('');

    document.getElementById('bookModal').classList.add('active');
    document.body.style.overflow = 'hidden';
  } catch (err) {
    console.error('Error loading book details:', err);
  }
}

function setupModal() {
  const modal = document.getElementById('bookModal');
  document.getElementById('modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

function closeModal() {
  document.getElementById('bookModal').classList.remove('active');
  document.body.style.overflow = '';
}

// ─── Navbar ───
function setupNavbar() {
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.getElementById('navLinks');
  hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
  window.addEventListener('scroll', () => {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 50);
  });
}

// ─── Scroll animations ───
function setupScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.feature-item, .category-card, .cta-section__content').forEach(el => {
    el.classList.add('fade-in');
    observer.observe(el);
  });
}
