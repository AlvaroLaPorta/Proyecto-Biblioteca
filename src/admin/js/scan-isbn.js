/**
 * scan-isbn.js
 * Lógica completa del escáner de ISBN:
 *  1. Acceso a cámara
 *  2. Captura de imagen
 *  3. OCR con Tesseract.js para extraer ISBN
 *  4. Búsqueda en Google Books API
 *  5. Verificación del admin
 *  6. Guardado en la base de datos
 */

// ─── Estado global ────────────────────────────────────────
let stream = null;
let facingMode = 'environment'; // Trasera por defecto
let capturedImageDataUrl = null;
let currentIsbn = null;

// ─── Inicialización ───────────────────────────────────────
checkAuth();

async function checkAuth() {
  const res = await fetch('/api/auth/check');
  const data = await res.json();
  if (!data.authenticated) { window.location.href = '/admin/login.html'; return; }
  document.getElementById('adminName').textContent = data.admin.nombre || 'Admin';
  initCamera();
}

// ─── CÁMARA ───────────────────────────────────────────────

async function initCamera() {
  setStatus('Iniciando cámara...', '');
  try {
    if (stream) { stream.getTracks().forEach(t => t.stop()); }

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode,
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });

    const video = document.getElementById('cameraFeed');
    video.srcObject = stream;
    await video.play();

    setStatus('Cámara lista', 'ready');
  } catch (err) {
    console.error('Error cámara:', err);
    setStatus('Error al acceder a la cámara', 'error');
    showStep('stepOcr');
    document.getElementById('stepOcr').querySelector('.result-step__desc').textContent =
      'No se pudo acceder a la cámara. Usa el ingreso manual de ISBN.';
  }
}

function switchCamera() {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  initCamera();
}

// ─── CAPTURA ──────────────────────────────────────────────

async function captureAndScan() {
  const video = document.getElementById('cameraFeed');
  if (!video.srcObject) {
    showToast('La cámara no está activa', 'error');
    return;
  }

  // Capturar frame
  const canvas = document.getElementById('captureCanvas');
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  capturedImageDataUrl = canvas.toDataURL('image/jpeg', 0.95);

  // Mostrar previsualización
  const preview = document.getElementById('capturePreview');
  document.getElementById('capturedImg').src = capturedImageDataUrl;
  preview.style.display = 'flex';

  // Actualizar botones
  document.getElementById('btnCapture').style.display = 'none';
  document.getElementById('btnRetake').style.display = '';

  // Iniciar OCR
  await runOCR(capturedImageDataUrl);
}

function retake() {
  document.getElementById('capturePreview').style.display = 'none';
  document.getElementById('btnCapture').style.display = '';
  document.getElementById('btnRetake').style.display = 'none';
  capturedImageDataUrl = null;
  currentIsbn = null;
  showStep('stepOcr');
  setStatus('Cámara lista', 'ready');
}

// ─── OCR CON TESSERACT.JS ─────────────────────────────────

async function runOCR(imageDataUrl) {
  showStep('stepProcessing');
  setStatus('Procesando OCR...', 'scanning');

  const titleEl = document.getElementById('processingTitle');
  const subEl = document.getElementById('processingSubtitle');
  const fillEl = document.getElementById('ocrProgressFill');
  const pctEl = document.getElementById('ocrProgressPct');

  titleEl.textContent = 'Procesando imagen con OCR...';
  subEl.textContent = 'Inicializando Tesseract.js';

  try {
    const worker = await Tesseract.createWorker('eng', 1, {
      logger: m => {
        if (m.status === 'recognizing text') {
          const pct = Math.round((m.progress || 0) * 100);
          fillEl.style.width = pct + '%';
          pctEl.textContent = pct + '%';
        }
        if (m.status === 'loading tesseract core') {
          subEl.textContent = 'Cargando motor OCR...';
        }
        if (m.status === 'initializing api') {
          subEl.textContent = 'Inicializando API...';
          titleEl.textContent = 'Preparando reconocimiento...';
        }
      }
    });

    titleEl.textContent = 'Reconociendo texto...';
    subEl.textContent = 'Analizando la imagen';

    const { data: { text } } = await worker.recognize(imageDataUrl);
    await worker.terminate();

    console.log('Texto OCR detectado:\n', text);

    const isbn = extractISBN(text);

    if (isbn) {
      currentIsbn = isbn;
      showIsbnFound(isbn);
      await fetchGoogleBooks(isbn);
    } else {
      showStep('stepNotFound');
      document.getElementById('notFoundMsg').textContent =
        'No se detectó un ISBN válido en la imagen. Intenta de nuevo o ingrésalo manualmente.';
      setStatus('ISBN no detectado', 'error');
    }

  } catch (err) {
    console.error('Error OCR:', err);
    showStep('stepNotFound');
    document.getElementById('notFoundMsg').textContent =
      'Error al procesar la imagen con OCR: ' + err.message;
    setStatus('Error OCR', 'error');
  }
}

// Extrae un ISBN-10 o ISBN-13 del texto
function extractISBN(text) {
  // Normalizar: eliminar guiones y espacios para la búsqueda
  const cleanText = text.replace(/[\s\-–—]/g, '');

  // ISBN-13 (empieza con 978 o 979)
  const isbn13Match = cleanText.match(/(?:ISBN:?\s?)?(?:97[89])(\d{10})/);
  if (isbn13Match) {
    return '97' + isbn13Match[0].slice(-12);
  }

  // ISBN-13 con separadores en texto original
  const isbn13WithSeps = text.match(/(?:97[89])[\s\-–]*\d[\s\-–]*\d{3}[\s\-–]*\d{5}[\s\-–]*\d/);
  if (isbn13WithSeps) {
    return isbn13WithSeps[0].replace(/[^\d]/g, '');
  }

  // ISBN-10
  const isbn10Match = cleanText.match(/(?:ISBN:?\s?)?(\d{9}[\dXx])/);
  if (isbn10Match) {
    const candidate = isbn10Match[1].toUpperCase();
    if (validateISBN10(candidate)) return candidate;
  }

  // Buscar secuencias de 13 dígitos que comiencen con 978/979
  const sequences = cleanText.match(/97[89]\d{10}/g);
  if (sequences) {
    for (const seq of sequences) {
      if (validateISBN13(seq)) return seq;
    }
  }

  return null;
}

function validateISBN13(isbn) {
  if (isbn.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(isbn[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === parseInt(isbn[12]);
}

function validateISBN10(isbn) {
  if (isbn.length !== 10) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(isbn[i]) * (10 - i);
  }
  const last = isbn[9] === 'X' ? 10 : parseInt(isbn[9]);
  return (sum + last) % 11 === 0;
}

// ─── BÚSQUEDA MANUAL ──────────────────────────────────────

async function searchByIsbn() {
  const val = document.getElementById('manualIsbn').value.trim().replace(/[\s\-]/g, '');
  if (!val) { showToast('Ingresa un ISBN', 'error'); return; }
  currentIsbn = val;
  showIsbnFound(val);
  await fetchGoogleBooks(val);
}

// ─── BÚSQUEDA DE LIBRO POR ISBN ───────────────────────────
// Cadena de fuentes:
//   1. Open Library  (browser, sin límites)
//   2. Google Books  (browser, puede tener rate limit)
//   3. Proxy servidor (último recurso)

function showIsbnFound(isbn) {
  showStep('stepIsbnFound');
  document.getElementById('detectedIsbn').textContent = isbn;
  setStatus('Buscando información del libro...', 'scanning');
}

async function fetchGoogleBooks(isbn) {
  const cleanIsbn = isbn.replace(/[^0-9Xx]/g, '');

  // ── Fuente 1: Open Library (CORS libre, sin rate limit) ──
  try {
    const book = await fetchOpenLibrary(cleanIsbn);
    if (book) {
      populateBookData(book);
      setStatus('✅ Libro encontrado — Open Library', 'ready');
      return;
    }
  } catch (e) {
    console.warn('Open Library (browser) falló:', e.message);
  }

  // ── Fuente 2: Google Books directo desde browser ─────────
  try {
    const item = await googleBooksQuery(`isbn:${cleanIsbn}`);
    if (item) {
      populateBookData(normalizeGoogleVolume(item, isbn));
      setStatus('✅ Libro encontrado — Google Books', 'ready');
      return;
    }
  } catch (e) {
    console.warn('Google Books (browser) falló:', e.message);
  }

  // ── Fuente 3: Proxy del servidor (Open Library + Google) ─
  await fetchViaServerProxy(isbn);
}

// Open Library API — browser
async function fetchOpenLibrary(cleanIsbn) {
  const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${cleanIsbn}&format=json&jscmd=data`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) return null;

  const data = await res.json();
  const entry = data[`ISBN:${cleanIsbn}`];
  if (!entry) return null;

  const identifiers = entry.identifiers || {};
  const isbn13arr   = identifiers.isbn_13 || [];
  const isbn10arr   = identifiers.isbn_10 || [];
  const bestIsbn    = isbn13arr[0] || isbn10arr[0] || cleanIsbn;
  const coverId     = entry.cover ? (entry.cover.large || entry.cover.medium || entry.cover.small || '') : '';
  const subjects    = (entry.subjects || []).map(s => typeof s === 'string' ? s : s.name || '').filter(Boolean);
  const yearMatch   = (entry.publish_date || '').match(/\d{4}/);

  return {
    titulo:      entry.title || '',
    autor:       (entry.authors || []).map(a => a.name || '').filter(Boolean).join(', '),
    editorial:   (entry.publishers || []).map(p => p.name || '').filter(Boolean).join(', '),
    anio:        yearMatch ? parseInt(yearMatch[0]) : null,
    descripcion: (entry.excerpts || [])[0]?.text || entry.notes || '',
    categoria:   subjects[0] || '',
    categorias:  subjects,
    isbn:        bestIsbn,
    portada:     coverId,
    fuente:      'Open Library'
  };
}

// Google Books API — browser directo
async function googleBooksQuery(query) {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=1`;
  const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (res.status === 429) throw new Error('rate-limit');
  if (!res.ok) return null;
  const data = await res.json();
  return (data.items && data.items.length > 0) ? data.items[0] : null;
}

// Proxy del servidor — último recurso
async function fetchViaServerProxy(isbn) {
  try {
    setStatus('Consultando servidor...', 'scanning');
    const res = await fetch(`/api/admin/isbn-lookup?isbn=${encodeURIComponent(isbn)}`);
    const data = await res.json();

    if (!res.ok) {
      showStep('stepNotFound');
      document.getElementById('notFoundMsg').textContent =
        data.error || `No se encontró información para el ISBN: ${isbn}`;
      setStatus('No encontrado', 'error');
      return;
    }

    populateBookData(data.book);
    setStatus(`✅ Libro encontrado — ${data.book.fuente || 'servidor'}`, 'ready');
  } catch (err) {
    console.error('Proxy servidor falló:', err);
    showStep('stepNotFound');
    document.getElementById('notFoundMsg').textContent =
      'No se pudo obtener información del libro. Podés completar los datos manualmente.';
    setStatus('Error de conexión', 'error');
  }
}


// Normaliza la respuesta cruda de Google Books al formato interno
function normalizeGoogleVolume(item, isbnFallback) {
  const v = item.volumeInfo;
  const isbn13 = (v.industryIdentifiers || []).find(x => x.type === 'ISBN_13');
  const isbn10 = (v.industryIdentifiers || []).find(x => x.type === 'ISBN_10');
  const portada = v.imageLinks
    ? (v.imageLinks.large || v.imageLinks.medium || v.imageLinks.thumbnail || '')
        .replace('http://', 'https://')
    : '';

  return {
    titulo:      v.title || '',
    autor:       (v.authors || []).join(', '),
    editorial:   v.publisher || '',
    anio:        v.publishedDate ? parseInt(v.publishedDate.substring(0, 4)) || null : null,
    descripcion: v.description || '',
    categorias:  v.categories || [],
    categoria:   (v.categories || [''])[0] || '',
    isbn:        isbn13 ? isbn13.identifier : (isbn10 ? isbn10.identifier : isbnFallback),
    portada
  };
}

// Rellena la tarjeta de previsualización y el formulario de verificación
function populateBookData(book) {
  // — Tarjeta de previsualización —
  document.getElementById('bookPreviewTitle').textContent     = book.titulo    || 'Sin título';
  document.getElementById('bookPreviewAuthor').textContent    = book.autor     || 'Autor desconocido';
  document.getElementById('bookPreviewYear').textContent      = book.anio      ? `📅 ${book.anio}` : '';
  document.getElementById('bookPreviewPublisher').textContent = book.editorial ? `🏢 ${book.editorial}` : '';
  document.getElementById('bookPreviewIsbn').textContent      = book.isbn      ? `ISBN: ${book.isbn}` : '';
  document.getElementById('bookPreviewDesc').textContent      = book.descripcion || '';

  const coverImg = document.getElementById('bookCoverImg');
  if (book.portada) {
    coverImg.src = book.portada;
    coverImg.style.display = 'block';
  } else {
    coverImg.src = '';
    coverImg.style.display = 'none';
  }

  // — Formulario de verificación (editable por el admin) —
  document.getElementById('vTitulo').value      = book.titulo      || '';
  document.getElementById('vAutor').value       = book.autor       || '';
  document.getElementById('vEditorial').value   = book.editorial   || '';
  document.getElementById('vCategoria').value   = book.categoria   || (book.categorias || []).join(', ');
  document.getElementById('vIsbn').value        = book.isbn        || '';
  document.getElementById('vAnio').value        = book.anio        || '';
  document.getElementById('vEdicion').value     = '';
  document.getElementById('vCantidad').value    = 1;
  document.getElementById('vDescripcion').value = book.descripcion || '';
  document.getElementById('vImagenUrl').value   = book.portada     || '';

  document.getElementById('saveError').style.display = 'none';
  showStep('stepBookData');
}

// ─── EDICIÓN DE ISBN ──────────────────────────────────────

function editIsbn() {
  const editForm = document.getElementById('isbnEditForm');
  editForm.style.display = editForm.style.display === 'none' ? 'block' : 'none';
  document.getElementById('isbnEditInput').value = currentIsbn || '';
  document.getElementById('isbnEditInput').focus();
}

async function confirmIsbnEdit() {
  const newIsbn = document.getElementById('isbnEditInput').value.trim().replace(/[\s\-]/g, '');
  if (!newIsbn) { showToast('Ingresa un ISBN válido', 'error'); return; }
  currentIsbn = newIsbn;
  document.getElementById('detectedIsbn').textContent = newIsbn;
  document.getElementById('isbnEditForm').style.display = 'none';
  await fetchGoogleBooks(newIsbn);
}

// ─── GUARDADO ─────────────────────────────────────────────

async function saveScannedBook() {
  const titulo = document.getElementById('vTitulo').value.trim();
  if (!titulo) {
    document.getElementById('saveError').textContent = 'El título es requerido';
    document.getElementById('saveError').style.display = 'block';
    return;
  }

  const body = {
    titulo,
    autor: document.getElementById('vAutor').value.trim() || null,
    editorial: document.getElementById('vEditorial').value.trim() || null,
    categoria: document.getElementById('vCategoria').value.trim() || null,
    edicion: document.getElementById('vEdicion').value.trim() || null,
    isbn: document.getElementById('vIsbn').value.trim() || null,
    anio: document.getElementById('vAnio').value ? parseInt(document.getElementById('vAnio').value) : null,
    descripcion: document.getElementById('vDescripcion').value.trim() || null,
    imagen_url: document.getElementById('vImagenUrl').value.trim() || null,
    cantidad: parseInt(document.getElementById('vCantidad').value) || 1,
  };

  const btn = document.getElementById('btnSaveBook');
  btn.disabled = true;
  btn.textContent = '⏳ Guardando...';

  try {
    const res = await fetch('/api/admin/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (!res.ok) {
      document.getElementById('saveError').textContent = data.error || 'Error al guardar';
      document.getElementById('saveError').style.display = 'block';
      btn.disabled = false;
      btn.textContent = '💾 Guardar en catálogo';
      return;
    }

    showToast(`✅ "${data.titulo}" agregado al catálogo`, 'success');
    setTimeout(() => resetScanner(), 1500);

  } catch (err) {
    document.getElementById('saveError').textContent = 'Error de conexión: ' + err.message;
    document.getElementById('saveError').style.display = 'block';
    btn.disabled = false;
    btn.textContent = '💾 Guardar en catálogo';
  }
}

// ─── AGREGAR MANUALMENTE ──────────────────────────────────

function addManually() {
  // Pre-fill with ISBN if available and redirect
  const isbn = currentIsbn || '';
  const url = `/admin/libros.html`;
  // Open a notification before redirect
  showToast('Redirigiendo a gestión de libros...', 'success');
  setTimeout(() => { window.location.href = url; }, 1000);
}

// ─── RESET ────────────────────────────────────────────────

function resetScanner() {
  capturedImageDataUrl = null;
  currentIsbn = null;

  document.getElementById('capturePreview').style.display = 'none';
  document.getElementById('btnCapture').style.display = '';
  document.getElementById('btnRetake').style.display = 'none';
  document.getElementById('manualIsbn').value = '';
  document.getElementById('isbnEditForm').style.display = 'none';

  showStep('stepOcr');
  setStatus('Cámara lista', 'ready');
}

// ─── HELPERS ──────────────────────────────────────────────

function showStep(stepId) {
  const steps = ['stepOcr', 'stepProcessing', 'stepIsbnFound', 'stepBookData', 'stepNotFound'];
  steps.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === stepId ? '' : 'none';
  });
}

function setStatus(text, type) {
  const status = document.getElementById('scannerStatus');
  const textEl = document.getElementById('statusText');
  textEl.textContent = text;
  status.className = 'scanner-status' + (type ? ` scanner-status--${type}` : '');
}

function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/admin/login.html';
}
