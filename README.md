# ERP TechSupply Solutions

Sistema ERP desarrollado por **Axel Olmedo Blanco**, **Karel Salas Sanchez**, **Cesar Arturo Gonzalez Hernandez** y **Bravo Reyes Marco Antonio** del grupo **502 de Software**.

Repositorio: [https://github.com/soypengu/ERP.git](https://github.com/soypengu/ERP.git)

---

## Documentación

- **Presentación (Canva):** [https://canva.link/750nark1jtrpat2](https://canva.link/750nark1jtrpat2)
- **Documento Fase 1 y 2:** `Sistema ERP para TechSupply Solutions Fase 1 y 2.pdf` (incluido en el repositorio)

---

## Tecnologías

El sistema está construido como un **monorepo** con base de datos, backend y frontend:

| Capa | Tecnologías |
|---|---|
| **Base de datos** | PostgreSQL · esquema normalizado en 3FN · llaves UUID · restricciones CHECK/UNIQUE |
| **Backend** | Node.js · Express · TypeScript · `pg` (pool y transacciones ACID) |
| **Frontend** | React 18 · Vite · TypeScript · Tailwind CSS · Lucide React |
| **Seguridad** | JWT · RBAC por rol y subrecurso · auditoría inmutable |

El backend aplica los patrones **Singleton** (conexión), **Unit of Work** (transacciones), **Repository/DAO** (acceso a datos) y **Strategy** (reglas de negocio RC/RV/RF/RH). El frontend usa componentes reutilizables como `GenericCrudView`, búsqueda avanzada, exportación CSV/PDF y notificaciones.

---

## Cómo iniciarlo

### 1. Backend (API)

```bash
cd backend
npm install
npm run build
npm start
```

La API queda en `http://localhost:3000/api`.  
Si PostgreSQL no está disponible, el backend arranca automáticamente en **modo demo** con datos de ejemplo.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Abrir en el navegador: **http://localhost:5173/**

---

## Usuarios de la aplicación

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` | Administrador |
| `compras` | `compras123` | Compras |
| `almacen` | `almacen123` | Almacén |
| `ventas` | `ventas123` | Ventas |
| `contador` | `contador123` | Contador |
| `rrhh` | `rrhh123` | Recursos Humanos |

