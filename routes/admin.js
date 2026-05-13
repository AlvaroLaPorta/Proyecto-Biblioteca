const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { requireAdmin } = require('../middleware/auth');

// Todas las rutas admin requieren autenticación
router.use(requireAdmin);

// ═══════════════════════════════════════════
//  GESTIÓN DE LIBROS
// ═══════════════════════════════════════════

// GET /api/admin/books - Lista todos los libros (admin)
router.get('/books', (req, res) => {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let whereClause = '';
    let params = [];

    if (search) {
      whereClause = 'WHERE titulo LIKE ? OR autor LIKE ? OR isbn LIKE ?';
      params = [`%${search}%`, `%${search}%`, `%${search}%`];
    }

    const total = db.prepare(`SELECT COUNT(*) as total FROM libros ${whereClause}`).get(...params).total;
    const books = db.prepare(`SELECT * FROM libros ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);

    res.json({ books, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/books - Agregar libro
router.post('/books', (req, res) => {
  try {
    const { titulo, autor, editorial, categoria, edicion, isbn, anio, descripcion, imagen_url, cantidad } = req.body;
    if (!titulo) return res.status(400).json({ error: 'El título es requerido' });

    const result = db.prepare(`
      INSERT INTO libros (titulo, autor, editorial, categoria, edicion, isbn, anio, descripcion, imagen_url, cantidad)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(titulo, autor || null, editorial || null, categoria || null, edicion || null, isbn || null, anio || null, descripcion || null, imagen_url || null, cantidad || 1);

    const book = db.prepare('SELECT * FROM libros WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(book);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed: libros.isbn')) {
      return res.status(400).json({ error: 'Ya existe un libro con ese ISBN' });
    }
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/books/:id - Modificar libro
router.put('/books/:id', (req, res) => {
  try {
    const { titulo, autor, editorial, categoria, edicion, isbn, anio, descripcion, imagen_url, cantidad } = req.body;
    if (!titulo) return res.status(400).json({ error: 'El título es requerido' });

    const existing = db.prepare('SELECT * FROM libros WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Libro no encontrado' });

    db.prepare(`
      UPDATE libros SET titulo=?, autor=?, editorial=?, categoria=?, edicion=?, isbn=?, anio=?, descripcion=?, imagen_url=?, cantidad=?, updated_at=datetime('now')
      WHERE id=?
    `).run(titulo, autor || null, editorial || null, categoria || null, edicion || null, isbn || null, anio || null, descripcion || null, imagen_url || null, cantidad || 1, req.params.id);

    const book = db.prepare('SELECT * FROM libros WHERE id = ?').get(req.params.id);
    res.json(book);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed: libros.isbn')) {
      return res.status(400).json({ error: 'Ya existe un libro con ese ISBN' });
    }
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/books/:id - Eliminar libro
router.delete('/books/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM libros WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Libro no encontrado' });

    const activeLoan = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE libro_id = ? AND estado = 'activo'").get(req.params.id);
    if (activeLoan.count > 0) {
      return res.status(400).json({ error: 'No se puede eliminar un libro con préstamos activos' });
    }

    db.prepare('DELETE FROM prestamos WHERE libro_id = ?').run(req.params.id);
    db.prepare('DELETE FROM libros WHERE id = ?').run(req.params.id);
    res.json({ message: 'Libro eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
//  GESTIÓN DE USUARIOS (Socios biblioteca)
// ═══════════════════════════════════════════

// GET /api/admin/users - Lista usuarios
router.get('/users', (req, res) => {
  try {
    const { page = 1, limit = 20, search = '', activo } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = [];
    let params = [];

    if (search) {
      where.push("(nombre LIKE ? OR apellido LIKE ? OR dni LIKE ? OR email LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (activo !== undefined) {
      where.push("activo = ?");
      params.push(parseInt(activo));
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';
    const total = db.prepare(`SELECT COUNT(*) as total FROM usuarios ${whereClause}`).get(...params).total;
    const users = db.prepare(`SELECT * FROM usuarios ${whereClause} ORDER BY apellido, nombre LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);

    res.json({ users, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users/:id - Detalle usuario
router.get('/users/:id', (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    const prestamos = db.prepare(`
      SELECT p.*, l.titulo as libro_titulo, l.autor as libro_autor
      FROM prestamos p JOIN libros l ON p.libro_id = l.id
      WHERE p.usuario_id = ? ORDER BY p.fecha_prestamo DESC
    `).all(req.params.id);

    res.json({ ...user, prestamos });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users - Registrar usuario
router.post('/users', (req, res) => {
  try {
    const { nombre, apellido, dni, email, telefono, direccion } = req.body;
    if (!nombre || !apellido || !dni) {
      return res.status(400).json({ error: 'Nombre, apellido y DNI son requeridos' });
    }

    const result = db.prepare(`
      INSERT INTO usuarios (nombre, apellido, dni, email, telefono, direccion)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(nombre, apellido, dni, email || null, telefono || null, direccion || null);

    const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(user);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed: usuarios.dni')) {
      return res.status(400).json({ error: 'Ya existe un usuario con ese DNI' });
    }
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id - Modificar usuario
router.put('/users/:id', (req, res) => {
  try {
    const { nombre, apellido, dni, email, telefono, direccion } = req.body;
    if (!nombre || !apellido || !dni) {
      return res.status(400).json({ error: 'Nombre, apellido y DNI son requeridos' });
    }

    const existing = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Usuario no encontrado' });

    db.prepare(`
      UPDATE usuarios SET nombre=?, apellido=?, dni=?, email=?, telefono=?, direccion=?, updated_at=datetime('now')
      WHERE id=?
    `).run(nombre, apellido, dni, email || null, telefono || null, direccion || null, req.params.id);

    const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    res.json(user);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed: usuarios.dni')) {
      return res.status(400).json({ error: 'Ya existe un usuario con ese DNI' });
    }
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/toggle - Dar de baja / reactivar usuario
router.put('/users/:id/toggle', (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (user.activo) {
      const activeLoans = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE usuario_id = ? AND estado = 'activo'").get(req.params.id);
      if (activeLoans.count > 0) {
        return res.status(400).json({ error: 'No se puede dar de baja a un usuario con préstamos activos' });
      }
    }

    const newStatus = user.activo ? 0 : 1;
    db.prepare("UPDATE usuarios SET activo = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, req.params.id);

    const updated = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
//  GESTIÓN DE PRÉSTAMOS
// ═══════════════════════════════════════════

// GET /api/admin/loans - Lista préstamos
router.get('/loans', (req, res) => {
  try {
    const { page = 1, limit = 20, estado, search = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = [];
    let params = [];

    if (estado) { where.push("p.estado = ?"); params.push(estado); }
    if (search) {
      where.push("(l.titulo LIKE ? OR u.nombre LIKE ? OR u.apellido LIKE ? OR u.dni LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';
    const total = db.prepare(`
      SELECT COUNT(*) as total FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      ${whereClause}
    `).get(...params).total;

    const loans = db.prepare(`
      SELECT p.*, l.titulo as libro_titulo, l.autor as libro_autor,
             u.nombre as usuario_nombre, u.apellido as usuario_apellido, u.dni as usuario_dni
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      ${whereClause}
      ORDER BY p.fecha_prestamo DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    res.json({ loans, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/loans - Registrar préstamo
router.post('/loans', (req, res) => {
  try {
    const { libro_id, usuario_id, fecha_devolucion_esperada, observaciones } = req.body;
    if (!libro_id || !usuario_id) {
      return res.status(400).json({ error: 'Libro y usuario son requeridos' });
    }

    const libro = db.prepare('SELECT * FROM libros WHERE id = ?').get(libro_id);
    if (!libro) return res.status(404).json({ error: 'Libro no encontrado' });

    const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ? AND activo = 1').get(usuario_id);
    if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado o dado de baja' });

    const activeLoans = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE libro_id = ? AND estado = 'activo'").get(libro_id);
    if (activeLoans.count >= libro.cantidad) {
      return res.status(400).json({ error: 'No hay ejemplares disponibles de este libro' });
    }

    const result = db.prepare(`
      INSERT INTO prestamos (libro_id, usuario_id, fecha_devolucion_esperada, observaciones)
      VALUES (?, ?, ?, ?)
    `).run(libro_id, usuario_id, fecha_devolucion_esperada || null, observaciones || null);

    const loan = db.prepare(`
      SELECT p.*, l.titulo as libro_titulo, u.nombre as usuario_nombre, u.apellido as usuario_apellido
      FROM prestamos p JOIN libros l ON p.libro_id = l.id JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(loan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/loans/:id/return - Registrar devolución
router.put('/loans/:id/return', (req, res) => {
  try {
    const loan = db.prepare('SELECT * FROM prestamos WHERE id = ?').get(req.params.id);
    if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
    if (loan.estado === 'devuelto') return res.status(400).json({ error: 'Este préstamo ya fue devuelto' });

    db.prepare("UPDATE prestamos SET estado = 'devuelto', fecha_devolucion_real = date('now') WHERE id = ?").run(req.params.id);

    const updated = db.prepare(`
      SELECT p.*, l.titulo as libro_titulo, u.nombre as usuario_nombre, u.apellido as usuario_apellido
      FROM prestamos p JOIN libros l ON p.libro_id = l.id JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.id = ?
    `).get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/loans/:id/overdue - Marcar préstamo como vencido
router.put('/loans/:id/overdue', (req, res) => {
  try {
    const loan = db.prepare('SELECT * FROM prestamos WHERE id = ?').get(req.params.id);
    if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
    if (loan.estado !== 'activo') return res.status(400).json({ error: 'Solo se pueden marcar como vencidos préstamos activos' });

    const { observaciones } = req.body;
    db.prepare("UPDATE prestamos SET estado = 'vencido', observaciones = COALESCE(?, observaciones) WHERE id = ?").run(observaciones || null, req.params.id);

    const updated = db.prepare(`
      SELECT p.*, l.titulo as libro_titulo, u.nombre as usuario_nombre, u.apellido as usuario_apellido
      FROM prestamos p JOIN libros l ON p.libro_id = l.id JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.id = ?
    `).get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/stats - Estadísticas para el dashboard
router.get('/stats', (req, res) => {
  try {
    const totalBooks = db.prepare('SELECT COUNT(*) as count FROM libros').get().count;
    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM usuarios WHERE activo = 1').get().count;
    const activeLoans = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE estado = 'activo'").get().count;
    const overdueLoans = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE estado = 'vencido'").get().count;
    const monthLoans = db.prepare("SELECT COUNT(*) as count FROM prestamos WHERE fecha_prestamo >= date('now', 'start of month')").get().count;

    res.json({ totalBooks, totalUsers, activeLoans, overdueLoans, monthLoans });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
