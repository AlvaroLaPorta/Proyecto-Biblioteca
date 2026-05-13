const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET /api/books/featured - Top 10 libros más prestados
router.get('/featured', (req, res) => {
  try {
    const books = db.prepare(`
      SELECT l.*, COALESCE(p.total_prestamos, 0) as total_prestamos
      FROM libros l
      LEFT JOIN (
        SELECT libro_id, COUNT(*) as total_prestamos
        FROM prestamos
        GROUP BY libro_id
      ) p ON l.id = p.libro_id
      ORDER BY total_prestamos DESC
      LIMIT 10
    `).all();
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/books/categories - Lista de categorías
router.get('/categories', (req, res) => {
  try {
    const categories = db.prepare('SELECT DISTINCT categoria FROM libros WHERE categoria IS NOT NULL ORDER BY categoria').all();
    res.json(categories.map(c => c.categoria));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/books/search - Búsqueda con filtros
router.get('/search', (req, res) => {
  try {
    const { titulo, autor, categoria, editorial, edicion, page = 1, limit = 12 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = [];
    let params = [];

    if (titulo) { where.push("titulo LIKE ?"); params.push(`%${titulo}%`); }
    if (autor) { where.push("autor LIKE ?"); params.push(`%${autor}%`); }
    if (categoria) { where.push("categoria = ?"); params.push(categoria); }
    if (editorial) { where.push("editorial LIKE ?"); params.push(`%${editorial}%`); }
    if (edicion) { where.push("edicion LIKE ?"); params.push(`%${edicion}%`); }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

    const countResult = db.prepare(`SELECT COUNT(*) as total FROM libros ${whereClause}`).get(...params);
    const books = db.prepare(`
      SELECT l.*, COALESCE(p.total_prestamos, 0) as total_prestamos
      FROM libros l
      LEFT JOIN (
        SELECT libro_id, COUNT(*) as total_prestamos
        FROM prestamos
        GROUP BY libro_id
      ) p ON l.id = p.libro_id
      ${whereClause}
      ORDER BY l.titulo ASC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    res.json({
      books,
      total: countResult.total,
      page: parseInt(page),
      totalPages: Math.ceil(countResult.total / parseInt(limit))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/books/:id - Detalle de un libro
router.get('/:id', (req, res) => {
  try {
    const book = db.prepare(`
      SELECT l.*, COALESCE(p.total_prestamos, 0) as total_prestamos
      FROM libros l
      LEFT JOIN (
        SELECT libro_id, COUNT(*) as total_prestamos
        FROM prestamos
        GROUP BY libro_id
      ) p ON l.id = p.libro_id
      WHERE l.id = ?
    `).get(req.params.id);
    if (!book) return res.status(404).json({ error: 'Libro no encontrado' });
    res.json(book);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/books - Lista todos los libros (paginado)
router.get('/', (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countResult = db.prepare('SELECT COUNT(*) as total FROM libros').get();
    const books = db.prepare(`
      SELECT l.*, COALESCE(p.total_prestamos, 0) as total_prestamos
      FROM libros l
      LEFT JOIN (
        SELECT libro_id, COUNT(*) as total_prestamos
        FROM prestamos
        GROUP BY libro_id
      ) p ON l.id = p.libro_id
      ORDER BY l.titulo ASC
      LIMIT ? OFFSET ?
    `).all(parseInt(limit), offset);

    res.json({
      books,
      total: countResult.total,
      page: parseInt(page),
      totalPages: Math.ceil(countResult.total / parseInt(limit))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
