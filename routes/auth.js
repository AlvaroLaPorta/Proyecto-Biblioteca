const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../database/db');

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña son requeridos' });
    }

    const admin = db.prepare('SELECT * FROM usuarios_admin WHERE username = ?').get(username);
    if (!admin) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const valid = bcrypt.compareSync(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    req.session.adminId = admin.id;
    req.session.adminName = admin.nombre || admin.username;

    res.json({ message: 'Login exitoso', admin: { id: admin.id, username: admin.username, nombre: admin.nombre } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Error al cerrar sesión' });
    res.json({ message: 'Sesión cerrada' });
  });
});

// GET /api/auth/check
router.get('/check', (req, res) => {
  if (req.session && req.session.adminId) {
    res.json({ authenticated: true, admin: { id: req.session.adminId, nombre: req.session.adminName } });
  } else {
    res.json({ authenticated: false });
  }
});

module.exports = router;
