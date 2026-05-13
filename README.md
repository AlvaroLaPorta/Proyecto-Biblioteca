# Proyecto Biblioteca

Sistema de gestión para biblioteca con catálogo de libros, gestión de usuarios, préstamos y panel de administración.

## Tecnologías

- **Backend**: Node.js + Express
- **Base de datos**: SQLite (better-sqlite3)
- **Frontend**: HTML, CSS, JavaScript vanilla
- **Auth**: bcrypt + express-session

## Instalación

```bash
# Instalar dependencias
npm install

# Crear la base de datos
npm run setup-db

# Cargar datos de ejemplo
npm run seed

# (o ambos en un solo comando)
npm run init
```

## Uso

```bash
# Modo desarrollo (con auto-reload)
npm run dev

# Producción
npm start
```

Abrir en el navegador:
- **Sitio público**: http://localhost:3000
- **Panel admin**: http://localhost:3000/admin/login.html

### Credenciales admin por defecto
- **Usuario**: admin
- **Contraseña**: admin123

## Estructura

```
├── server.js              # Servidor Express
├── database/              # Base de datos SQLite
├── routes/                # API REST
├── middleware/             # Auth middleware
├── public/                # Frontend público (Home + Catálogo)
└── admin/                 # Panel de administración
```

## Funcionalidades

### Vista pública
- Página de inicio con los 10 libros más prestados
- Catálogo completo con filtros (título, autor, categoría, editorial, edición)

### Panel de administración
- **Libros**: Agregar, editar, eliminar, buscar
- **Usuarios**: Registrar, modificar, consultar, dar de baja
- **Préstamos**: Registrar, consultar, devolver, marcar vencidos
- **Dashboard**: Estadísticas generales
