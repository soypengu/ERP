# ERP TechSupply Solutions

Sistema ERP desarrollado por **Axel Olmedo Blanco**, **Karel Salas Sanchez**, **Cesar Arturo Gonzalez Hernandez** y **Bravo Reyes Marco Antonio** del grupo **502 de Software**.

Repositorio: [https://github.com/soypengu/ERP.git](https://github.com/soypengu/ERP.git)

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
