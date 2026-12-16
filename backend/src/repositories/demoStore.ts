/**
 * Almacén en memoria para el modo demo (PostgreSQL no disponible).
 * Mantiene datos coherentes con database/seed.sql para poder probar la API.
 */
export interface DemoUser {
  id: string;
  username: string;
  email: string;
  password: string;
  roles: string[];
  permissions: string[];
  empleadoId: string | null;
  estado: string;
}

export interface DemoProducto {
  id: string;
  categoriaId: string | null;
  sku: string;
  codigoBarras: string;
  nombre: string;
  descripcion: string;
  unidadMedida: string;
  precioVenta: number;
  costoEstandar: number;
  impuestoPct: number;
  estado: string;
}

export interface DemoExistencia {
  id: string;
  productoId: string;
  almacenId: string;
  cantidadFisica: number;
  cantidadReservada: number;
  stockMinimo: number;
  stockMaximo: number;
  ubicacion: string | null;
}

export interface DemoMovimiento {
  id: string;
  productoId: string;
  almacenId: string;
  tipo: string;
  cantidad: number;
  saldoAnterior: number;
  saldoResultante: number;
  costoUnitario: number;
  referenciaTipo: string | null;
  referenciaId: string | null;
  motivo: string | null;
  fecha: string;
}

export interface DemoVentaResumen {
  productoId: string;
  cantidadVendida: number;
  ingreso: number;
}

export const demoStore = {
  almacenes: [
    { id: '80000000-0000-4000-8000-000000000001', codigo: 'ALM-CEN', nombre: 'Almacén Central', sede: 'CENTRAL' },
    { id: '80000000-0000-4000-8000-000000000002', codigo: 'ALM-LOG', nombre: 'Almacén Logística', sede: 'LOGISTICA' },
    { id: '80000000-0000-4000-8000-000000000003', codigo: 'ALM-COM', nombre: 'Almacén Comercial', sede: 'COMERCIAL' },
  ] as Array<{ id: string; codigo: string; nombre: string; sede: string }>,

  categorias: [
    { id: '90000000-0000-4000-8000-000000000001', parentId: null, codigo: 'CAT-ELEC', nombre: 'Componentes Electrónicos', nivel: 1 },
    { id: '90000000-0000-4000-8000-000000000002', parentId: '90000000-0000-4000-8000-000000000001', codigo: 'CAT-MCU', nombre: 'Microcontroladores', nivel: 2 },
    { id: '90000000-0000-4000-8000-000000000003', parentId: '90000000-0000-4000-8000-000000000001', codigo: 'CAT-SEN', nombre: 'Sensores', nivel: 2 },
    { id: '90000000-0000-4000-8000-000000000004', parentId: '90000000-0000-4000-8000-000000000001', codigo: 'CAT-FUE', nombre: 'Fuentes de Alimentación', nivel: 2 },
    { id: '90000000-0000-4000-8000-000000000005', parentId: '90000000-0000-4000-8000-000000000001', codigo: 'CAT-CAB', nombre: 'Cables y Conectores', nivel: 2 },
  ] as Array<{ id: string; parentId: string | null; codigo: string; nombre: string; nivel: number }>,

  productos: [
    { id: 'a0000000-0000-4000-8000-000000000001', categoriaId: '90000000-0000-4000-8000-000000000002', sku: 'MCU-STM32F103', codigoBarras: '7701234567891', nombre: 'Microcontrolador STM32F103C8T6', descripcion: 'MCU ARM Cortex-M3 72MHz', unidadMedida: 'UND', precioVenta: 12.9, costoEstandar: 7.5, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000002', categoriaId: '90000000-0000-4000-8000-000000000002', sku: 'MCU-ARDUINO-UNO', codigoBarras: '7701234567892', nombre: 'Placa Arduino Uno R3', descripcion: 'Placa de desarrollo ATmega328P', unidadMedida: 'UND', precioVenta: 28.5, costoEstandar: 18, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000003', categoriaId: '90000000-0000-4000-8000-000000000002', sku: 'MCU-ESP32-WROOM', codigoBarras: '7701234567893', nombre: 'Módulo ESP32-WROOM-32', descripcion: 'WiFi + Bluetooth', unidadMedida: 'UND', precioVenta: 9.75, costoEstandar: 5.8, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000004', categoriaId: '90000000-0000-4000-8000-000000000003', sku: 'SEN-DHT22', codigoBarras: '7701234567894', nombre: 'Sensor DHT22 Temperatura/Humedad', descripcion: 'Sensor digital', unidadMedida: 'UND', precioVenta: 8.4, costoEstandar: 4.2, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000005', categoriaId: '90000000-0000-4000-8000-000000000003', sku: 'SEN-HC-SR04', codigoBarras: '7701234567895', nombre: 'Sensor Ultrasónico HC-SR04', descripcion: 'Medición de distancia', unidadMedida: 'UND', precioVenta: 2.6, costoEstandar: 1.15, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000006', categoriaId: '90000000-0000-4000-8000-000000000003', sku: 'SEN-LDR-5MM', codigoBarras: '7701234567896', nombre: 'Fotorresistencia LDR 5mm', descripcion: 'Resistencia variable con luz', unidadMedida: 'UND', precioVenta: 0.85, costoEstandar: 0.3, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000007', categoriaId: '90000000-0000-4000-8000-000000000004', sku: 'FUENTE-5V-3A', codigoBarras: '7701234567897', nombre: 'Fuente 5V 3A conmutada', descripcion: 'Salida 5V DC 3A', unidadMedida: 'UND', precioVenta: 11.2, costoEstandar: 6.4, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000008', categoriaId: '90000000-0000-4000-8000-000000000004', sku: 'FUENTE-12V-5A', codigoBarras: '7701234567898', nombre: 'Fuente 12V 5A conmutada', descripcion: 'Salida 12V DC 5A', unidadMedida: 'UND', precioVenta: 18.9, costoEstandar: 11, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000009', categoriaId: '90000000-0000-4000-8000-000000000005', sku: 'CABLE-USBC-1M', codigoBarras: '7701234567899', nombre: 'Cable USB-C 1 metro', descripcion: 'Cable de datos y carga', unidadMedida: 'MT', precioVenta: 4.5, costoEstandar: 1.9, impuestoPct: 19, estado: 'ACTIVO' },
    { id: 'a0000000-0000-4000-8000-000000000010', categoriaId: '90000000-0000-4000-8000-000000000005', sku: 'CABLE-JUMP-M2M', codigoBarras: '7701234567900', nombre: 'Cables Jumper Macho-Macho', descripcion: 'Pack x40 cables dupont', unidadMedida: 'CAJA', precioVenta: 3.2, costoEstandar: 1.1, impuestoPct: 19, estado: 'ACTIVO' },
  ] as DemoProducto[],

  existencias: [
    { id: 'f1000000-0000-4000-8000-000000000001', productoId: 'a0000000-0000-4000-8000-000000000001', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 500, cantidadReservada: 0, stockMinimo: 50, stockMaximo: 1000, ubicacion: 'A-01-01' },
    { id: 'f1000000-0000-4000-8000-000000000002', productoId: 'a0000000-0000-4000-8000-000000000002', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 120, cantidadReservada: 0, stockMinimo: 20, stockMaximo: 300, ubicacion: 'A-01-02' },
    { id: 'f1000000-0000-4000-8000-000000000003', productoId: 'a0000000-0000-4000-8000-000000000003', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 800, cantidadReservada: 0, stockMinimo: 100, stockMaximo: 1500, ubicacion: 'A-01-03' },
    { id: 'f1000000-0000-4000-8000-000000000004', productoId: 'a0000000-0000-4000-8000-000000000004', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 350, cantidadReservada: 0, stockMinimo: 50, stockMaximo: 800, ubicacion: 'A-02-01' },
    { id: 'f1000000-0000-4000-8000-000000000005', productoId: 'a0000000-0000-4000-8000-000000000005', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 600, cantidadReservada: 0, stockMinimo: 80, stockMaximo: 1200, ubicacion: 'A-02-02' },
    { id: 'f1000000-0000-4000-8000-000000000006', productoId: 'a0000000-0000-4000-8000-000000000007', almacenId: '80000000-0000-4000-8000-000000000001', cantidadFisica: 150, cantidadReservada: 0, stockMinimo: 30, stockMaximo: 400, ubicacion: 'B-01-01' },
    { id: 'f1000000-0000-4000-8000-000000000007', productoId: 'a0000000-0000-4000-8000-000000000001', almacenId: '80000000-0000-4000-8000-000000000002', cantidadFisica: 200, cantidadReservada: 0, stockMinimo: 40, stockMaximo: 600, ubicacion: 'L-01-01' },
    { id: 'f1000000-0000-4000-8000-000000000008', productoId: 'a0000000-0000-4000-8000-000000000003', almacenId: '80000000-0000-4000-8000-000000000002', cantidadFisica: 300, cantidadReservada: 0, stockMinimo: 60, stockMaximo: 900, ubicacion: 'L-01-02' },
    { id: 'f1000000-0000-4000-8000-000000000009', productoId: 'a0000000-0000-4000-8000-000000000009', almacenId: '80000000-0000-4000-8000-000000000002', cantidadFisica: 900, cantidadReservada: 0, stockMinimo: 100, stockMaximo: 2000, ubicacion: 'L-02-01' },
    { id: 'f1000000-0000-4000-8000-000000000010', productoId: 'a0000000-0000-4000-8000-000000000010', almacenId: '80000000-0000-4000-8000-000000000002', cantidadFisica: 450, cantidadReservada: 0, stockMinimo: 50, stockMaximo: 1000, ubicacion: 'L-02-02' },
    { id: 'f1000000-0000-4000-8000-000000000011', productoId: 'a0000000-0000-4000-8000-000000000004', almacenId: '80000000-0000-4000-8000-000000000003', cantidadFisica: 180, cantidadReservada: 0, stockMinimo: 30, stockMaximo: 500, ubicacion: 'C-01-01' },
    { id: 'f1000000-0000-4000-8000-000000000012', productoId: 'a0000000-0000-4000-8000-000000000006', almacenId: '80000000-0000-4000-8000-000000000003', cantidadFisica: 400, cantidadReservada: 0, stockMinimo: 60, stockMaximo: 900, ubicacion: 'C-01-02' },
    { id: 'f1000000-0000-4000-8000-000000000013', productoId: 'a0000000-0000-4000-8000-000000000008', almacenId: '80000000-0000-4000-8000-000000000003', cantidadFisica: 90, cantidadReservada: 0, stockMinimo: 20, stockMaximo: 250, ubicacion: 'C-02-01' },
  ] as DemoExistencia[],

  proveedores: [
    { id: 'b0000000-0000-4000-8000-000000000001', codigo: 'PRV-001', razonSocial: 'DigiTech Components', nit: 'NIT-900111222', diasCredito: 30, limiteCredito: 50000, estado: 'ACTIVO' },
    { id: 'b0000000-0000-4000-8000-000000000002', codigo: 'PRV-002', razonSocial: 'MicroParts S.A.', nit: 'NIT-900222333', diasCredito: 45, limiteCredito: 35000, estado: 'ACTIVO' },
    { id: 'b0000000-0000-4000-8000-000000000003', codigo: 'PRV-003', razonSocial: 'ElectroImport S.A.', nit: 'NIT-900333444', diasCredito: 60, limiteCredito: 80000, estado: 'ACTIVO' },
    { id: 'b0000000-0000-4000-8000-000000000004', codigo: 'PRV-004', razonSocial: 'Cableados Industriales', nit: 'NIT-900444555', diasCredito: 15, limiteCredito: 20000, estado: 'ACTIVO' },
  ] as Array<{ id: string; codigo: string; razonSocial: string; nit: string; diasCredito: number; limiteCredito: number; estado: string }>,

  clientes: [
    { id: 'c0000000-0000-4000-8000-000000000001', codigo: 'CLI-001', razonSocial: 'Robotics Lab S.A.S.', nit: 'NIT-800111000', zonaEntrega: 'CENTRO', limiteCredito: 25000, saldoPendiente: 0, diasCredito: 30, estado: 'ACTIVO' },
    { id: 'c0000000-0000-4000-8000-000000000002', codigo: 'CLI-002', razonSocial: 'Automatización Andina', nit: 'NIT-800222000', zonaEntrega: 'NORTE', limiteCredito: 15000, saldoPendiente: 0, diasCredito: 45, estado: 'ACTIVO' },
    { id: 'c0000000-0000-4000-8000-000000000003', codigo: 'CLI-003', razonSocial: 'Electrónica del Valle', nit: 'NIT-800333000', zonaEntrega: 'SUR', limiteCredito: 10000, saldoPendiente: 0, diasCredito: 15, estado: 'ACTIVO' },
    { id: 'c0000000-0000-4000-8000-000000000004', codigo: 'CLI-004', razonSocial: 'IoT Colombia S.A.S.', nit: 'NIT-800444000', zonaEntrega: 'ESTE', limiteCredito: 30000, saldoPendiente: 0, diasCredito: 60, estado: 'ACTIVO' },
    { id: 'c0000000-0000-4000-8000-000000000005', codigo: 'CLI-005', razonSocial: 'Distribuidora Eléctrica', nit: 'NIT-800555000', zonaEntrega: 'OESTE', limiteCredito: 8000, saldoPendiente: 0, diasCredito: 30, estado: 'ACTIVO' },
  ] as Array<{ id: string; codigo: string; razonSocial: string; nit: string; zonaEntrega: string; limiteCredito: number; saldoPendiente: number; diasCredito: number; estado: string }>,

  cuentasContables: [
    { id: 'd0000000-0000-4000-8000-000000000001', codigo: '1000', nombre: 'Bancos', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000002', codigo: '1010', nombre: 'Bancos - Cuenta Corriente', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000003', codigo: '1100', nombre: 'Clientes', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000004', codigo: '1110', nombre: 'Cuentas por Cobrar', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000005', codigo: '1200', nombre: 'Inventario', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000006', codigo: '1210', nombre: 'Inventario Mercancías', naturaleza: 'DEUDORA', tipo: 'ACTIVO' },
    { id: 'd0000000-0000-4000-8000-000000000007', codigo: '2000', nombre: 'Proveedores', naturaleza: 'ACREDORA', tipo: 'PASIVO' },
    { id: 'd0000000-0000-4000-8000-000000000008', codigo: '2010', nombre: 'Cuentas por Pagar', naturaleza: 'ACREDORA', tipo: 'PASIVO' },
    { id: 'd0000000-0000-4000-8000-000000000009', codigo: '2100', nombre: 'IVA', naturaleza: 'ACREDORA', tipo: 'PASIVO' },
    { id: 'd0000000-0000-4000-8000-000000000010', codigo: '2110', nombre: 'IVA por Pagar', naturaleza: 'ACREDORA', tipo: 'PASIVO' },
    { id: 'd0000000-0000-4000-8000-000000000011', codigo: '4000', nombre: 'Ventas', naturaleza: 'ACREDORA', tipo: 'INGRESO' },
    { id: 'd0000000-0000-4000-8000-000000000012', codigo: '4010', nombre: 'Ventas de Mercancías', naturaleza: 'ACREDORA', tipo: 'INGRESO' },
    { id: 'd0000000-0000-4000-8000-000000000013', codigo: '5000', nombre: 'Gastos', naturaleza: 'DEUDORA', tipo: 'GASTO' },
    { id: 'd0000000-0000-4000-8000-000000000014', codigo: '5010', nombre: 'Gasto Nómina', naturaleza: 'DEUDORA', tipo: 'GASTO' },
    { id: 'd0000000-0000-4000-8000-000000000015', codigo: '5100', nombre: 'Costo de Ventas', naturaleza: 'DEUDORA', tipo: 'COSTO' },
    { id: 'd0000000-0000-4000-8000-000000000016', codigo: '5110', nombre: 'Costo Mercancía Vendida', naturaleza: 'DEUDORA', tipo: 'COSTO' },
  ] as Array<{ id: string; codigo: string; nombre: string; naturaleza: string; tipo: string }>,

  /** Ventas históricas simuladas para reporte ABC (ingreso por producto). */
  ventasHistoricas: [
    { productoId: 'a0000000-0000-4000-8000-000000000001', cantidadVendida: 320, ingreso: 4128 },
    { productoId: 'a0000000-0000-4000-8000-000000000002', cantidadVendida: 45, ingreso: 1282.5 },
    { productoId: 'a0000000-0000-4000-8000-000000000003', cantidadVendida: 410, ingreso: 3997.5 },
    { productoId: 'a0000000-0000-4000-8000-000000000004', cantidadVendida: 180, ingreso: 1512 },
    { productoId: 'a0000000-0000-4000-8000-000000000005', cantidadVendida: 260, ingreso: 676 },
    { productoId: 'a0000000-0000-4000-8000-000000000006', cantidadVendida: 90, ingreso: 76.5 },
    { productoId: 'a0000000-0000-4000-8000-000000000007', cantidadVendida: 75, ingreso: 840 },
    { productoId: 'a0000000-0000-4000-8000-000000000008', cantidadVendida: 22, ingreso: 415.8 },
    { productoId: 'a0000000-0000-4000-8000-000000000009', cantidadVendida: 210, ingreso: 945 },
    { productoId: 'a0000000-0000-4000-8000-000000000010', cantidadVendida: 55, ingreso: 176 },
  ] as DemoVentaResumen[],

  movimientos: [] as DemoMovimiento[],

  /** Empleados demo (5) con departamento, puesto y salario. */
  empleados: [
    {
      id: '30000000-0000-4000-8000-000000000001', codigo: 'EMP-001', nombres: 'Laura', apellidos: 'Gómez',
      email: 'laura.gomez@techsupply.com', telefono: '+57 3001112233', fecha_ingreso: '2022-01-15',
      departamento_id: '10000000-0000-4000-8000-000000000001', puesto_id: '20000000-0000-4000-8000-000000000001',
      salario_base: 5200, estado: 'ACTIVO',
      departamento_nombre: 'Administración', puesto_nombre: 'Gerente General',
    },
    {
      id: '30000000-0000-4000-8000-000000000002', codigo: 'EMP-002', nombres: 'Carlos', apellidos: 'Ramírez',
      email: 'carlos.ramirez@techsupply.com', telefono: '+57 3002223344', fecha_ingreso: '2022-03-01',
      departamento_id: '10000000-0000-4000-8000-000000000002', puesto_id: '20000000-0000-4000-8000-000000000002',
      salario_base: 1800, estado: 'ACTIVO',
      departamento_nombre: 'Compras', puesto_nombre: 'Analista de Compras',
    },
    {
      id: '30000000-0000-4000-8000-000000000003', codigo: 'EMP-003', nombres: 'María', apellidos: 'Fernández',
      email: 'maria.fernandez@techsupply.com', telefono: '+57 3003334455', fecha_ingreso: '2022-06-10',
      departamento_id: '10000000-0000-4000-8000-000000000003', puesto_id: '20000000-0000-4000-8000-000000000003',
      salario_base: 1650, estado: 'ACTIVO',
      departamento_nombre: 'Almacén', puesto_nombre: 'Jefe de Almacén',
    },
    {
      id: '30000000-0000-4000-8000-000000000004', codigo: 'EMP-004', nombres: 'Jorge', apellidos: 'Martínez',
      email: 'jorge.martinez@techsupply.com', telefono: '+57 3004445566', fecha_ingreso: '2023-02-20',
      departamento_id: '10000000-0000-4000-8000-000000000004', puesto_id: '20000000-0000-4000-8000-000000000004',
      salario_base: 1900, estado: 'ACTIVO',
      departamento_nombre: 'Ventas', puesto_nombre: 'Ejecutivo de Ventas',
    },
    {
      id: '30000000-0000-4000-8000-000000000005', codigo: 'EMP-005', nombres: 'Ana', apellidos: 'López',
      email: 'ana.lopez@techsupply.com', telefono: '+57 3005556677', fecha_ingreso: '2023-05-05',
      departamento_id: '10000000-0000-4000-8000-000000000005', puesto_id: '20000000-0000-4000-8000-000000000005',
      salario_base: 2600, estado: 'ACTIVO',
      departamento_nombre: 'Contabilidad', puesto_nombre: 'Contador General',
    },
    {
      id: '30000000-0000-4000-8000-000000000006', codigo: 'EMP-006', nombres: 'Diego', apellidos: 'Herrera',
      email: 'diego.herrera@techsupply.com', telefono: '+57 3006667788', fecha_ingreso: '2023-08-12',
      departamento_id: '10000000-0000-4000-8000-000000000006', puesto_id: '20000000-0000-4000-8000-000000000006',
      salario_base: 1550, estado: 'ACTIVO',
      departamento_nombre: 'Recursos Humanos', puesto_nombre: 'Analista de RRHH',
    },
  ] as Array<Record<string, unknown>>,

  asistencias: [
    { id: 'ea000001-0000-4000-8000-000000000001', empleado_id: '30000000-0000-4000-8000-000000000001', empleado_nombre: 'Laura Gómez', fecha: '2026-11-30', hora_entrada: '08:02', hora_salida: '17:05', estado: 'PRESENTE' },
    { id: 'ea000001-0000-4000-8000-000000000002', empleado_id: '30000000-0000-4000-8000-000000000002', empleado_nombre: 'Carlos Ramírez', fecha: '2026-11-30', hora_entrada: '08:15', hora_salida: '17:00', estado: 'TARDANZA' },
    { id: 'ea000001-0000-4000-8000-000000000003', empleado_id: '30000000-0000-4000-8000-000000000003', empleado_nombre: 'María Fernández', fecha: '2026-11-30', hora_entrada: '07:55', hora_salida: '16:50', estado: 'PRESENTE' },
    { id: 'ea000001-0000-4000-8000-000000000004', empleado_id: '30000000-0000-4000-8000-000000000004', empleado_nombre: 'Jorge Martínez', fecha: '2026-11-30', hora_entrada: '08:00', hora_salida: '17:10', estado: 'PRESENTE' },
    { id: 'ea000001-0000-4000-8000-000000000005', empleado_id: '30000000-0000-4000-8000-000000000005', empleado_nombre: 'Ana López', fecha: '2026-11-30', hora_entrada: '08:05', hora_salida: '17:00', estado: 'PRESENTE' },
    { id: 'ea000001-0000-4000-8000-000000000006', empleado_id: '30000000-0000-4000-8000-000000000006', empleado_nombre: 'Diego Herrera', fecha: '2026-11-29', hora_entrada: '08:00', hora_salida: '12:00', estado: 'PERMISO' },
  ] as Array<Record<string, unknown>>,

  vacaciones: [
    { id: 'va000001-0000-4000-8000-000000000001', empleado_id: '30000000-0000-4000-8000-000000000002', empleado_nombre: 'Carlos Ramírez', fecha_inicio: '2026-12-15', fecha_fin: '2026-12-30', dias_solicitados: 10, estado: 'PENDIENTE', motivo: 'Vacaciones familiares' },
    { id: 'va000001-0000-4000-8000-000000000002', empleado_id: '30000000-0000-4000-8000-000000000003', empleado_nombre: 'María Fernández', fecha_inicio: '2026-12-01', fecha_fin: '2026-12-05', dias_solicitados: 5, estado: 'PENDIENTE', motivo: 'Asuntos personales' },
    { id: 'va000001-0000-4000-8000-000000000003', empleado_id: '30000000-0000-4000-8000-000000000004', empleado_nombre: 'Jorge Martínez', fecha_inicio: '2026-11-01', fecha_fin: '2026-11-03', dias_solicitados: 3, estado: 'APROBADA', motivo: 'Viaje corto' },
  ] as Array<Record<string, unknown>>,

  nominas: [
    {
      id: 'e0000000-0000-4000-8000-000000000001', codigo: 'NOM-001', periodo: '2026-11', tipo: 'ORDINARIA',
      estado: 'PROCESADA', fecha_inicio: '2026-11-01', fecha_fin: '2026-11-30',
      total_bruto: 15800, total_descuentos: 1565, total_neto: 14235,
    },
  ] as Array<Record<string, unknown>>,

  /** Compras demo: 2 requisiciones y 2 OC (una pendiente, una lista a recepcionar). */
  requisiciones: [
    {
      id: 'r1000000-0000-4000-8000-000000000001', codigo: 'REQ-001', estado: 'ENVIADA',
      solicitante: 'Carlos Ramírez', fecha_solicitud: '2026-11-20', fecha_requerida: '2026-12-05',
      justificacion: 'Reposición de microcontroladores',
    },
    {
      id: 'r1000000-0000-4000-8000-000000000002', codigo: 'REQ-002', estado: 'CONVERTIDA',
      solicitante: 'María Fernández', fecha_solicitud: '2026-11-18', fecha_requerida: '2026-12-01',
      justificacion: 'Sensores para línea de ensamble',
    },
  ] as Array<Record<string, unknown>>,

  ordenes: [
    {
      id: 'o1000000-0000-4000-8000-000000000001', codigo: 'OC-001', estado: 'ENVIADA',
      proveedor_nombre: 'DigiTech Components', fecha_orden: '2026-11-22',
      subtotal: 750, impuestos: 142.5, total: 892.5,
    },
    {
      id: 'o1000000-0000-4000-8000-000000000002', codigo: 'OC-002', estado: 'PARCIAL',
      proveedor_nombre: 'MicroParts S.A.', fecha_orden: '2026-11-15',
      subtotal: 1160, impuestos: 220.4, total: 1380.4,
    },
  ] as Array<Record<string, unknown>>,

  recepciones: [
    {
      id: 'rc000001-0000-4000-8000-000000000001', codigo: 'REC-001', orden_codigo: 'OC-002',
      almacen_nombre: 'Almacén Central', fecha_recepcion: '2026-11-18', estado: 'RECIBIDA',
    },
  ] as Array<Record<string, unknown>>,

  /** Ventas demo: 2 cotizaciones, 2 pedidos, 1 despacho, 1 factura con saldo. */
  cotizaciones: [
    {
      id: 'v1000000-0000-4000-8000-000000000001', codigo: 'COT-001', cliente_nombre: 'Robotics Lab S.A.S.',
      estado: 'ENVIADA', fecha_cotizacion: '2026-11-25', total: 2450.5,
    },
    {
      id: 'v1000000-0000-4000-8000-000000000002', codigo: 'COT-002', cliente_nombre: 'IoT Colombia S.A.S.',
      estado: 'APROBADA', fecha_cotizacion: '2026-11-22', total: 1890,
    },
  ] as Array<Record<string, unknown>>,

  ordenesVenta: [
    {
      id: 'ov000001-0000-4000-8000-000000000001', codigo: 'OV-001', cliente_nombre: 'Robotics Lab S.A.S.',
      estado: 'DESPACHADA', fecha_orden: '2026-11-26', total: 2450.5,
    },
    {
      id: 'ov000001-0000-4000-8000-000000000002', codigo: 'OV-002', cliente_nombre: 'IoT Colombia S.A.S.',
      estado: 'CONFIRMADA', fecha_orden: '2026-11-28', total: 1890,
    },
  ] as Array<Record<string, unknown>>,

  despachos: [
    {
      id: 'de000001-0000-4000-8000-000000000001', codigo: 'DES-001', orden_codigo: 'OV-001',
      estado: 'EN_TRANSITO', fecha_despacho: '2026-11-27', transportista: 'Coordinadora',
      numero_guia: 'GUIA-78451',
    },
  ] as Array<Record<string, unknown>>,

  facturas: [
    {
      id: 'f1000000-0000-4000-8000-000000000001', codigo: 'FAC-001', cliente_nombre: 'Robotics Lab S.A.S.',
      estado: 'PARCIAL', fecha_emision: '2026-11-27', fecha_vencimiento: '2026-12-27',
      subtotal: 2059.24, impuestos: 391.26, total: 2450.5, saldo_pendiente: 1250.5,
    },
  ] as Array<Record<string, unknown>>,

  pagos: [
    {
      id: 'pg000001-0000-4000-8000-000000000001', codigo: 'PAG-001', cliente_nombre: 'Robotics Lab S.A.S.',
      metodo: 'TRANSFERENCIA', monto: 1200, fecha_pago: '2026-11-28', estado: 'APLICADO',
    },
  ] as Array<Record<string, unknown>>,

  /** Contabilidad demo: 2 asientos balanceados (RF-01). */
  asientos: [
    {
      id: 'as000001-0000-4000-8000-000000000001', codigo: 'ASI-001', concepto: 'Venta FAC-001 Robotics Lab',
      fecha: '2026-11-27', total_debe: 2450.5, total_haber: 2450.5, estado: 'CONTABILIZADO',
    },
    {
      id: 'as000001-0000-4000-8000-000000000002', codigo: 'ASI-002', concepto: 'Recepción OC-002 (inventario)',
      fecha: '2026-11-18', total_debe: 1380.4, total_haber: 1380.4, estado: 'CONTABILIZADO',
    },
  ] as Array<Record<string, unknown>>,

  /** Cuentas por pagar demo. */
  cuentasPorPagar: [
    {
      id: 'cx000001-0000-4000-8000-000000000001', numero_documento: 'FAC-PRV-881',
      proveedor_nombre: 'MicroParts S.A.', estado: 'PENDIENTE', fecha_emision: '2026-11-18',
      fecha_vencimiento: '2027-01-02', monto_total: 1380.4, saldo_pendiente: 1380.4,
    },
  ] as Array<Record<string, unknown>>,

  notificaciones: [] as Array<{
    id: string;
    canal: string;
    estado: string;
    destinatario: string;
    asunto: string | null;
    mensaje: string;
    intentos: number;
    fecha: string;
  }>,

  auditoria: [] as Array<{
    id: string;
    entidad: string;
    entidadId: string | null;
    accion: string;
    usuarioId: string | null;
    fecha: string;
  }>,
};
