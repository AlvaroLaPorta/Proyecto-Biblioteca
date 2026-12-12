import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'biblioteca.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS libros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    autor TEXT,
    editorial TEXT,
    categoria TEXT,
    edicion TEXT,
    isbn TEXT UNIQUE,
    anio INTEGER,
    descripcion TEXT,
    imagen_url TEXT,
    cantidad INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    apellido TEXT NOT NULL,
    dni TEXT UNIQUE NOT NULL,
    email TEXT,
    telefono TEXT,
    direccion TEXT,
    activo INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS empleados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    nombre TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS prestamos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    libro_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    fecha_prestamo TEXT DEFAULT (date('now')),
    fecha_devolucion_esperada TEXT,
    fecha_devolucion_real TEXT,
    estado TEXT DEFAULT 'activo' CHECK(estado IN ('activo', 'devuelto', 'vencido')),
    observaciones TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (libro_id) REFERENCES libros(id) ON DELETE RESTRICT,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
  );

  CREATE INDEX IF NOT EXISTS idx_prestamos_libro ON prestamos(libro_id);
  CREATE INDEX IF NOT EXISTS idx_prestamos_usuario ON prestamos(usuario_id);
  CREATE INDEX IF NOT EXISTS idx_prestamos_estado ON prestamos(estado);
  CREATE INDEX IF NOT EXISTS idx_libros_categoria ON libros(categoria);
  CREATE INDEX IF NOT EXISTS idx_libros_isbn ON libros(isbn);
  CREATE INDEX IF NOT EXISTS idx_usuarios_dni ON usuarios(dni);
  CREATE INDEX IF NOT EXISTS idx_usuarios_activo ON usuarios(activo);
`);

console.log('Base de datos creada exitosamente en:', dbPath);
db.close();
