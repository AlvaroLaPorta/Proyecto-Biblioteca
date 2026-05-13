const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const path = require('path');

const dbPath = path.join(__dirname, '../data/biblioteca.db');
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// Limpiar datos existentes
db.exec('DELETE FROM prestamos');
db.exec('DELETE FROM usuarios');
db.exec('DELETE FROM libros');
db.exec('DELETE FROM usuarios_admin');

// ─── Admin por defecto ───
const adminHash = bcrypt.hashSync('admin123', 10);
db.prepare('INSERT INTO usuarios_admin (username, password_hash, nombre) VALUES (?, ?, ?)').run('admin', adminHash, 'Administrador');
console.log('Admin creado: usuario=admin, contraseña=admin123');

// ─── Libros de ejemplo ───
const insertLibro = db.prepare(`
  INSERT INTO libros (titulo, autor, editorial, categoria, edicion, isbn, anio, descripcion, cantidad)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const libros = [
    ['Cien años de soledad', 'Gabriel García Márquez', 'Sudamericana', 'Novela', '1ra', '978-0307474728', 1967, 'La historia de la familia Buendía a lo largo de siete generaciones en el pueblo ficticio de Macondo.', 3],
    ['El Aleph', 'Jorge Luis Borges', 'Emecé', 'Cuento', '1ra', '978-0142437886', 1949, 'Colección de relatos que exploran el infinito, el tiempo y la identidad.', 2],
    ['Rayuela', 'Julio Cortázar', 'Sudamericana', 'Novela', '1ra', '978-8437604572', 1963, 'Una novela que se puede leer de múltiples maneras, siguiendo a Horacio Oliveira entre París y Buenos Aires.', 2],
    ['Don Quijote de la Mancha', 'Miguel de Cervantes', 'Alfaguara', 'Clásico', '1ra', '978-8420412146', 1605, 'Las aventuras del ingenioso hidalgo Don Quijote y su escudero Sancho Panza.', 4],
    ['Ficciones', 'Jorge Luis Borges', 'Emecé', 'Cuento', '1ra', '978-0802130303', 1944, 'Cuentos que desafían los límites de la realidad, el tiempo y el espacio.', 2],
    ['La casa de los espíritus', 'Isabel Allende', 'Sudamericana', 'Novela', '1ra', '978-0553383805', 1982, 'Saga familiar que recorre la historia de Chile a través de cuatro generaciones.', 3],
    ['El túnel', 'Ernesto Sabato', 'Seix Barral', 'Novela', '1ra', '978-8432248412', 1948, 'La obsesión de un pintor por una mujer que parece ser la única que comprende su obra.', 2],
    ['1984', 'George Orwell', 'Debolsillo', 'Ciencia Ficción', '1ra', '978-0451524935', 1949, 'Una sociedad totalitaria donde el Gran Hermano todo lo ve y la libertad es un crimen.', 3],
    ['Fahrenheit 451', 'Ray Bradbury', 'Minotauro', 'Ciencia Ficción', '1ra', '978-1451673319', 1953, 'Un futuro donde los bomberos queman libros y el pensamiento libre es peligroso.', 2],
    ['El señor de los anillos', 'J.R.R. Tolkien', 'Minotauro', 'Fantasía', '1ra', '978-0618640157', 1954, 'La épica aventura de Frodo para destruir el Anillo Único en las tierras de Mordor.', 2],
    ['Crimen y castigo', 'Fiódor Dostoievski', 'Alianza', 'Clásico', '1ra', '978-0143058144', 1866, 'Un estudiante pobre comete un crimen y lucha con su conciencia y la culpa.', 2],
    ['Orgullo y prejuicio', 'Jane Austen', 'Penguin', 'Novela', '1ra', '978-0141439518', 1813, 'La historia de amor entre Elizabeth Bennet y el señor Darcy en la Inglaterra del siglo XIX.', 3],
    ['El principito', 'Antoine de Saint-Exupéry', 'Salamandra', 'Infantil', '1ra', '978-0156012195', 1943, 'Un pequeño príncipe viaja por distintos planetas aprendiendo sobre la vida y el amor.', 5],
    ['La Odisea', 'Homero', 'Gredos', 'Clásico', '1ra', '978-0140268867', -800, 'El viaje de Ulises de regreso a Ítaca tras la Guerra de Troya.', 2],
    ['Matar a un ruiseñor', 'Harper Lee', 'HarperCollins', 'Novela', '1ra', '978-0060935467', 1960, 'La historia de Scout Finch y su padre Atticus, un abogado que defiende a un hombre negro acusado injustamente.', 3],
    ['El Hobbit', 'J.R.R. Tolkien', 'Minotauro', 'Fantasía', '1ra', '978-0547928227', 1937, 'Las aventuras de Bilbo Bolsón con un grupo de enanos y un mago para recuperar un tesoro.', 2],
    ['Crónica de una muerte anunciada', 'Gabriel García Márquez', 'Sudamericana', 'Novela', '1ra', '978-1400034710', 1981, 'La reconstrucción de los eventos que llevaron al asesinato de Santiago Nasar.', 2],
    ['El amor en los tiempos del cólera', 'Gabriel García Márquez', 'Sudamericana', 'Novela', '1ra', '978-0307389732', 1985, 'Una historia de amor que dura más de cincuenta años en el Caribe colombiano.', 2],
    ['Sobre héroes y tumbas', 'Ernesto Sabato', 'Seix Barral', 'Novela', '2da', '978-8432212062', 1961, 'Una novela compleja que entrelaza la historia argentina con una intensa historia de amor y locura.', 1],
    ['El retrato de Dorian Gray', 'Oscar Wilde', 'Penguin', 'Novela', '1ra', '978-0141439570', 1890, 'Un joven cuyo retrato envejece mientras él permanece joven, explorando la corrupción moral.', 3],
];

const insertMany = db.transaction(() => {
    for (const libro of libros) {
        insertLibro.run(...libro);
    }
});
insertMany();
console.log(`${libros.length} libros insertados`);

// ─── Usuarios de ejemplo ───
const insertUsuario = db.prepare(`
  INSERT INTO usuarios (nombre, apellido, dni, email, telefono, direccion)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const usuarios = [
    ['Juan', 'Pérez', '30123456', 'juan.perez@email.com', '351-1234567', 'Av. Colón 1234'],
    ['María', 'González', '31234567', 'maria.gonzalez@email.com', '351-2345678', 'San Martín 567'],
    ['Carlos', 'López', '32345678', 'carlos.lopez@email.com', '351-3456789', 'Dean Funes 890'],
    ['Ana', 'Martínez', '33456789', 'ana.martinez@email.com', '351-4567890', 'Vélez Sársfield 123'],
    ['Roberto', 'Sánchez', '34567890', 'roberto.sanchez@email.com', '351-5678901', 'Chacabuco 456'],
    ['Laura', 'Rodríguez', '35678901', 'laura.rodriguez@email.com', '351-6789012', 'Duarte Quirós 789'],
    ['Diego', 'Fernández', '36789012', 'diego.fernandez@email.com', '351-7890123', 'Ituzaingó 321'],
    ['Lucía', 'García', '37890123', 'lucia.garcia@email.com', '351-8901234', 'Obispo Trejo 654'],
];

const insertUsuarios = db.transaction(() => {
    for (const u of usuarios) {
        insertUsuario.run(...u);
    }
});
insertUsuarios();
console.log(`${usuarios.length} usuarios insertados`);

// ─── Préstamos de ejemplo (para generar el top 10) ───
const insertPrestamo = db.prepare(`
  INSERT INTO prestamos (libro_id, usuario_id, fecha_prestamo, fecha_devolucion_esperada, fecha_devolucion_real, estado)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const prestamosData = [
    // El principito (id=13) - 8 préstamos (más prestado)
    [13, 1, '2026-01-10', '2026-01-24', '2026-01-22', 'devuelto'],
    [13, 2, '2026-01-15', '2026-01-29', '2026-01-28', 'devuelto'],
    [13, 3, '2026-02-01', '2026-02-15', '2026-02-14', 'devuelto'],
    [13, 4, '2026-02-10', '2026-02-24', '2026-02-23', 'devuelto'],
    [13, 5, '2026-03-01', '2026-03-15', '2026-03-14', 'devuelto'],
    [13, 6, '2026-03-15', '2026-03-29', '2026-03-28', 'devuelto'],
    [13, 7, '2026-04-01', '2026-04-15', '2026-04-12', 'devuelto'],
    [13, 8, '2026-05-01', '2026-05-15', null, 'activo'],
    // Cien años de soledad (id=1) - 7 préstamos
    [1, 2, '2026-01-05', '2026-01-19', '2026-01-18', 'devuelto'],
    [1, 4, '2026-01-20', '2026-02-03', '2026-02-02', 'devuelto'],
    [1, 6, '2026-02-10', '2026-02-24', '2026-02-22', 'devuelto'],
    [1, 1, '2026-03-01', '2026-03-15', '2026-03-13', 'devuelto'],
    [1, 3, '2026-03-20', '2026-04-03', '2026-04-01', 'devuelto'],
    [1, 5, '2026-04-10', '2026-04-24', '2026-04-23', 'devuelto'],
    [1, 7, '2026-05-05', '2026-05-19', null, 'activo'],
    // 1984 (id=8) - 6 préstamos
    [8, 1, '2026-01-08', '2026-01-22', '2026-01-20', 'devuelto'],
    [8, 3, '2026-02-01', '2026-02-15', '2026-02-13', 'devuelto'],
    [8, 5, '2026-02-20', '2026-03-06', '2026-03-05', 'devuelto'],
    [8, 7, '2026-03-15', '2026-03-29', '2026-03-27', 'devuelto'],
    [8, 2, '2026-04-05', '2026-04-19', '2026-04-18', 'devuelto'],
    [8, 4, '2026-05-01', '2026-05-15', null, 'activo'],
    // Don Quijote (id=4) - 5 préstamos
    [4, 3, '2026-01-12', '2026-01-26', '2026-01-25', 'devuelto'],
    [4, 5, '2026-02-05', '2026-02-19', '2026-02-18', 'devuelto'],
    [4, 7, '2026-03-01', '2026-03-15', '2026-03-13', 'devuelto'],
    [4, 1, '2026-04-01', '2026-04-15', '2026-04-14', 'devuelto'],
    [4, 8, '2026-05-02', '2026-05-16', null, 'activo'],
    // Rayuela (id=3) - 5 préstamos
    [3, 2, '2026-01-15', '2026-01-29', '2026-01-27', 'devuelto'],
    [3, 4, '2026-02-10', '2026-02-24', '2026-02-22', 'devuelto'],
    [3, 6, '2026-03-05', '2026-03-19', '2026-03-18', 'devuelto'],
    [3, 8, '2026-04-01', '2026-04-15', '2026-04-14', 'devuelto'],
    [3, 1, '2026-05-03', '2026-05-17', null, 'activo'],
    // El señor de los anillos (id=10) - 4 préstamos
    [10, 1, '2026-02-01', '2026-02-15', '2026-02-14', 'devuelto'],
    [10, 3, '2026-03-01', '2026-03-15', '2026-03-14', 'devuelto'],
    [10, 5, '2026-04-01', '2026-04-15', '2026-04-13', 'devuelto'],
    [10, 7, '2026-05-01', '2026-05-15', null, 'activo'],
    // Matar a un ruiseñor (id=15) - 4 préstamos
    [15, 2, '2026-01-20', '2026-02-03', '2026-02-01', 'devuelto'],
    [15, 4, '2026-02-15', '2026-03-01', '2026-02-28', 'devuelto'],
    [15, 6, '2026-03-10', '2026-03-24', '2026-03-23', 'devuelto'],
    [15, 8, '2026-04-15', '2026-04-29', '2026-04-28', 'devuelto'],
    // El Hobbit (id=16) - 3 préstamos
    [16, 1, '2026-02-05', '2026-02-19', '2026-02-18', 'devuelto'],
    [16, 3, '2026-03-10', '2026-03-24', '2026-03-22', 'devuelto'],
    [16, 5, '2026-04-20', '2026-05-04', '2026-05-03', 'devuelto'],
    // Orgullo y prejuicio (id=12) - 3 préstamos
    [12, 2, '2026-02-10', '2026-02-24', '2026-02-23', 'devuelto'],
    [12, 6, '2026-03-15', '2026-03-29', '2026-03-27', 'devuelto'],
    [12, 4, '2026-04-20', '2026-05-04', null, 'vencido'],
    // Fahrenheit 451 (id=9) - 3 préstamos
    [9, 7, '2026-01-25', '2026-02-08', '2026-02-07', 'devuelto'],
    [9, 1, '2026-03-05', '2026-03-19', '2026-03-18', 'devuelto'],
    [9, 3, '2026-04-10', '2026-04-24', '2026-04-23', 'devuelto'],
    // La casa de los espíritus (id=6) - 2 préstamos
    [6, 4, '2026-02-20', '2026-03-06', '2026-03-04', 'devuelto'],
    [6, 8, '2026-04-05', '2026-04-19', '2026-04-18', 'devuelto'],
];

const insertPrestamos = db.transaction(() => {
    for (const p of prestamosData) {
        insertPrestamo.run(...p);
    }
});
insertPrestamos();
console.log(`${prestamosData.length} préstamos insertados`);

console.log('\nSeed completado exitosamente!');
db.close();
