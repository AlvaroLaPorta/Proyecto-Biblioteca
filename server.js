require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const booksRouter = require('./routes/books');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'biblioteca-secret-dev',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax'
  }
}));

// ─── Archivos estáticos ───
app.use(express.static(path.join(__dirname, '../public')));
app.use('/admin', express.static(path.join(__dirname, '../admin')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ─── Rutas API ───
app.use('/api/books', booksRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

// ─── Iniciar servidor ───
app.listen(PORT, () => {
  console.log('');
  console.log('  Biblioteca Server');
  console.log(`  Local:  http://localhost:${PORT}`);
  console.log(`  Admin:  http://localhost:${PORT}/admin/login.html`);
  console.log('');
});
