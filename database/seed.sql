-- =============================================================================
-- ERP TechSupply Solutions - Datos Semilla
-- Componentes electrónicos: microcontroladores, sensores, fuentes, cables.
-- Contraseñas: bcrypt via pgcrypto (formato compatible con bcryptjs).
-- =============================================================================
BEGIN;

-- ---------------------------------------------------------------------------
-- DEPARTAMENTOS Y PUESTOS
-- ---------------------------------------------------------------------------
INSERT INTO departamento (id, codigo, nombre, presupuesto_asignado) VALUES
    ('10000000-0000-4000-8000-000000000001', 'DEP-ADM',  'Administración', 120000.00),
    ('10000000-0000-4000-8000-000000000002', 'DEP-COM',  'Compras',         85000.00),
    ('10000000-0000-4000-8000-000000000003', 'DEP-ALM',  'Almacén',         70000.00),
    ('10000000-0000-4000-8000-000000000004', 'DEP-VEN',  'Ventas',         150000.00),
    ('10000000-0000-4000-8000-000000000005', 'DEP-CON',  'Contabilidad',    90000.00),
    ('10000000-0000-4000-8000-000000000006', 'DEP-RRHH', 'Recursos Humanos', 60000.00);

INSERT INTO puesto (id, departamento_id, codigo, nombre, salario_minimo, salario_maximo) VALUES
    ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'PUE-GER',   'Gerente General',      3500, 6000),
    ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'PUE-COM',   'Analista de Compras',  1200, 2200),
    ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'PUE-ALM',   'Jefe de Almacén',      1100, 2000),
    ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'PUE-VEN',   'Ejecutivo de Ventas',  1200, 2500),
    ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', 'PUE-CON',   'Contador General',     1800, 3200),
    ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', 'PUE-RRHH',  'Analista de RRHH',     1100, 2000);

-- ---------------------------------------------------------------------------
-- EMPLEADOS
-- ---------------------------------------------------------------------------
INSERT INTO empleado (id, codigo, numero_documento, nombres, apellidos, email, telefono, fecha_ingreso, departamento_id, puesto_id) VALUES
    ('30000000-0000-4000-8000-000000000001', 'EMP-001', '12345678', 'Laura',    'Gómez',      'laura.gomez@techsupply.com',    '+57 3001112233', '2022-01-15', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
    ('30000000-0000-4000-8000-000000000002', 'EMP-002', '22345678', 'Carlos',   'Ramírez',    'carlos.ramirez@techsupply.com', '+57 3002223344', '2022-03-01', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'),
    ('30000000-0000-4000-8000-000000000003', 'EMP-003', '32345678', 'María',    'Fernández',  'maria.fernandez@techsupply.com','+57 3003334455', '2022-06-10', '10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003'),
    ('30000000-0000-4000-8000-000000000004', 'EMP-004', '42345678', 'Jorge',    'Martínez',   'jorge.martinez@techsupply.com', '+57 3004445566', '2023-02-20', '10000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000004'),
    ('30000000-0000-4000-8000-000000000005', 'EMP-005', '52345678', 'Ana',      'López',      'ana.lopez@techsupply.com',      '+57 3005556677', '2023-05-05', '10000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000005'),
    ('30000000-0000-4000-8000-000000000006', 'EMP-006', '62345678', 'Diego',    'Herrera',    'diego.herrera@techsupply.com',  '+57 3006667788', '2023-08-12', '10000000-0000-4000-8000-000000000006', '20000000-0000-4000-8000-000000000006');

INSERT INTO contrato (id, empleado_id, tipo, fecha_inicio, salario_base, moneda, estado) VALUES
    ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'INDEFINIDO', '2022-01-15', 5200.00, 'USD', 'ACTIVO'),
    ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'INDEFINIDO', '2022-03-01', 1800.00, 'USD', 'ACTIVO'),
    ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'INDEFINIDO', '2022-06-10', 1650.00, 'USD', 'ACTIVO'),
    ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'TERMINO_FIJO','2023-02-20', 1900.00, 'USD', 'ACTIVO'),
    ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000005', 'INDEFINIDO', '2023-05-05', 2600.00, 'USD', 'ACTIVO'),
    ('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000006', 'TERMINO_FIJO','2023-08-12', 1550.00, 'USD', 'ACTIVO');

-- ---------------------------------------------------------------------------
-- SEGURIDAD: ROLES, PERMISOS, USUARIOS
-- ---------------------------------------------------------------------------
INSERT INTO rol (id, codigo, nombre, descripcion) VALUES
    ('50000000-0000-4000-8000-000000000001', 'ADMIN',    'Administrador',        'Acceso total al sistema'),
    ('50000000-0000-4000-8000-000000000002', 'COMPRAS',  'Compras',              'Gestión de compras y proveedores'),
    ('50000000-0000-4000-8000-000000000003', 'ALMACEN',  'Almacén',              'Gestión de inventario y despachos'),
    ('50000000-0000-4000-8000-000000000004', 'VENTAS',   'Ventas',               'Gestión de clientes y ventas'),
    ('50000000-0000-4000-8000-000000000005', 'CONTADOR', 'Contador',             'Gestión contable y financiera'),
    ('50000000-0000-4000-8000-000000000006', 'RRHH',     'Recursos Humanos',     'Gestión de personal y nómina');

INSERT INTO permiso (id, codigo, nombre, modulo, descripcion) VALUES
    ('60000000-0000-4000-8000-000000000001', 'MASTERS_READ',    'Ver maestros',           'MASTERS',    'Lectura de productos, clientes, proveedores'),
    ('60000000-0000-4000-8000-000000000002', 'MASTERS_PRODUCT_WRITE',  'Editar productos',   'MASTERS',    'Alta/baja de productos'),
    ('60000000-0000-4000-8000-000000000015', 'MASTERS_SUPPLIER_WRITE', 'Editar proveedores', 'MASTERS',    'Alta/baja de proveedores'),
    ('60000000-0000-4000-8000-000000000016', 'MASTERS_CUSTOMER_WRITE', 'Editar clientes',    'MASTERS',    'Alta/baja de clientes'),
    ('60000000-0000-4000-8000-000000000003', 'PURCHASES_READ',  'Ver compras',            'PURCHASES',  'Lectura de requisiciones y órdenes de compra'),
    ('60000000-0000-4000-8000-000000000017', 'PURCHASES_REQUISITION_WRITE', 'Editar requisiciones', 'PURCHASES', 'Crear/aprobar requisiciones'),
    ('60000000-0000-4000-8000-000000000018', 'PURCHASES_ORDER_WRITE',     'Editar órdenes',       'PURCHASES', 'Emitir/aprobar órdenes de compra'),
    ('60000000-0000-4000-8000-000000000019', 'PURCHASES_RECEIPT_WRITE',   'Registrar recepciones','PURCHASES', 'Registrar recepción física'),
    ('60000000-0000-4000-8000-000000000020', 'PURCHASES_RETURN_WRITE',    'Registrar devoluciones','PURCHASES','Devoluciones a proveedor'),
    ('60000000-0000-4000-8000-000000000005', 'INVENTORY_READ',  'Ver inventario',         'INVENTORY',  'Lectura de existencias y movimientos'),
    ('60000000-0000-4000-8000-000000000021', 'INVENTORY_MOVEMENT_WRITE', 'Editar movimientos', 'INVENTORY', 'Ajustes y transferencias'),
    ('60000000-0000-4000-8000-000000000022', 'INVENTORY_COUNT_WRITE',    'Editar conteos',     'INVENTORY', 'Conteo físico cíclico'),
    ('60000000-0000-4000-8000-000000000007', 'SALES_READ',      'Ver ventas',             'SALES',      'Lectura de cotizaciones, órdenes y facturas'),
    ('60000000-0000-4000-8000-000000000023', 'SALES_QUOTE_WRITE',    'Editar cotizaciones', 'SALES',     'Crear cotizaciones'),
    ('60000000-0000-4000-8000-000000000024', 'SALES_ORDER_WRITE',    'Editar pedidos',      'SALES',     'Confirmar pedidos RV-01'),
    ('60000000-0000-4000-8000-000000000025', 'SALES_DISPATCH_WRITE', 'Registrar despachos', 'SALES',     'Salida física y guías'),
    ('60000000-0000-4000-8000-000000000026', 'SALES_INVOICE_WRITE',  'Editar facturas',     'SALES',     'Emitir facturas'),
    ('60000000-0000-4000-8000-000000000027', 'SALES_PAYMENT_WRITE',  'Registrar pagos',     'SALES',     'Registro de cobros'),
    ('60000000-0000-4000-8000-000000000009', 'ACCOUNTING_READ', 'Ver contabilidad',       'ACCOUNTING', 'Lectura de asientos y plan de cuentas'),
    ('60000000-0000-4000-8000-000000000010', 'ACCOUNTING_WRITE','Editar contabilidad',    'ACCOUNTING', 'Crear asientos y cerrar periodos'),
    ('60000000-0000-4000-8000-000000000011', 'HR_READ',         'Ver RRHH',               'HR',         'Lectura de empleados y nómina'),
    ('60000000-0000-4000-8000-000000000012', 'HR_WRITE',        'Editar RRHH',            'HR',         'Gestionar empleados y nómina'),
    ('60000000-0000-4000-8000-000000000013', 'REPORTS_READ',    'Ver reportes',           'REPORTS',    'Acceso a reportes e indicadores'),
    ('60000000-0000-4000-8000-000000000014', 'AUDIT_READ',      'Ver auditoría',          'AUDIT',      'Consulta de eventos de auditoría');

-- ADMIN recibe todos los permisos
INSERT INTO rol_permiso (rol_id, permiso_id)
SELECT '50000000-0000-4000-8000-000000000001', id FROM permiso;

-- Matriz RBAC estricta por rol/subrecurso (coincide con ROLE_PERMISSION_MATRIX)
-- COMPRAS: Dashboard + Catálogo/Proveedores + Compras (sin recepciones) + Stock consulta
INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001'), -- MASTERS_READ
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000015'), -- MASTERS_SUPPLIER_WRITE
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000003'), -- PURCHASES_READ
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000017'), -- PURCHASES_REQUISITION_WRITE
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000018'), -- PURCHASES_ORDER_WRITE
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000020'), -- PURCHASES_RETURN_WRITE
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000005'), -- INVENTORY_READ
    ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000013'); -- REPORTS_READ
-- ALMACEN: Dashboard + Inventario total + Recepciones + Despachos (sin maestros)
INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000005'), -- INVENTORY_READ
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000021'), -- INVENTORY_MOVEMENT_WRITE
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000022'), -- INVENTORY_COUNT_WRITE
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000003'), -- PURCHASES_READ
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000019'), -- PURCHASES_RECEIPT_WRITE
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000007'), -- SALES_READ
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000025'), -- SALES_DISPATCH_WRITE
    ('50000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000013'); -- REPORTS_READ
-- VENTAS: Dashboard + Clientes/Productos + Ventas (sin despachos) + Stock consulta
INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000001'), -- MASTERS_READ
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000016'), -- MASTERS_CUSTOMER_WRITE
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000007'), -- SALES_READ
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000023'), -- SALES_QUOTE_WRITE
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000024'), -- SALES_ORDER_WRITE
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000026'), -- SALES_INVOICE_WRITE
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000027'), -- SALES_PAYMENT_WRITE
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000005'), -- INVENTORY_READ
    ('50000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000013'); -- REPORTS_READ
-- CONTADOR: Dashboard + Contabilidad + Compras consulta + Facturación/cobranza consulta
INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
    ('50000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000009'), -- ACCOUNTING_READ
    ('50000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000010'), -- ACCOUNTING_WRITE
    ('50000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000003'), -- PURCHASES_READ
    ('50000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000007'), -- SALES_READ
    ('50000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000013'); -- REPORTS_READ
-- RRHH: Dashboard + Recursos Humanos
INSERT INTO rol_permiso (rol_id, permiso_id) VALUES
    ('50000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000011'), -- HR_READ
    ('50000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000012'), -- HR_WRITE
    ('50000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000013'); -- REPORTS_READ

-- Usuarios con bcrypt (pgcrypto). Password demo: <username>123
INSERT INTO usuario (id, empleado_id, username, email, password_hash, estado) VALUES
    ('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'admin',    'admin@techsupply.com',    crypt('admin123',    gen_salt('bf', 10)), 'ACTIVO'),
    ('70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 'compras',  'compras@techsupply.com',  crypt('compras123',  gen_salt('bf', 10)), 'ACTIVO'),
    ('70000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', 'almacen',  'almacen@techsupply.com',  crypt('almacen123',  gen_salt('bf', 10)), 'ACTIVO'),
    ('70000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', 'ventas',   'ventas@techsupply.com',   crypt('ventas123',   gen_salt('bf', 10)), 'ACTIVO'),
    ('70000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000005', 'contador', 'contador@techsupply.com', crypt('contador123', gen_salt('bf', 10)), 'ACTIVO'),
    ('70000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000006', 'rrhh',     'rrhh@techsupply.com',     crypt('rrhh123',     gen_salt('bf', 10)), 'ACTIVO');

INSERT INTO usuario_rol (usuario_id, rol_id) VALUES
    ('70000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001'),
    ('70000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002'),
    ('70000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003'),
    ('70000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000004'),
    ('70000000-0000-4000-8000-000000000005', '50000000-0000-4000-8000-000000000005'),
    ('70000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000006');

-- ---------------------------------------------------------------------------
-- ALMACENES (CENTRAL, LOGISTICA, COMERCIAL)
-- ---------------------------------------------------------------------------
INSERT INTO almacen (id, codigo, nombre, sede, direccion, responsable_id) VALUES
    ('80000000-0000-4000-8000-000000000001', 'ALM-CEN', 'Almacén Central',    'CENTRAL',    'Calle 80 # 12-34, Bogotá',      '30000000-0000-4000-8000-000000000003'),
    ('80000000-0000-4000-8000-000000000002', 'ALM-LOG', 'Almacén Logística',  'LOGISTICA',  'Zona Industrial Km 5, Bogotá',  '30000000-0000-4000-8000-000000000003'),
    ('80000000-0000-4000-8000-000000000003', 'ALM-COM', 'Almacén Comercial',  'COMERCIAL',  'Av. 19 # 100-20, Bogotá',       '30000000-0000-4000-8000-000000000004');

-- ---------------------------------------------------------------------------
-- CATEGORÍAS (recursiva: padre -> hijos)
-- ---------------------------------------------------------------------------
INSERT INTO categoria (id, parent_id, codigo, nombre, descripcion, nivel) VALUES
    ('90000000-0000-4000-8000-000000000001', NULL,                                             'CAT-ELEC', 'Componentes Electrónicos', 'Categoría raíz', 1),
    ('90000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000001', 'CAT-MCU',  'Microcontroladores',       'MCUs y placas', 2),
    ('90000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000001', 'CAT-SEN',  'Sensores',                 'Sensores electrónicos', 2),
    ('90000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000001', 'CAT-FUE',  'Fuentes de Alimentación',  'Fuentes y adaptadores', 2),
    ('90000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000001', 'CAT-CAB',  'Cables y Conectores',      'Cables de datos y potencia', 2);

-- ---------------------------------------------------------------------------
-- PRODUCTOS (10)
-- ---------------------------------------------------------------------------
INSERT INTO producto (id, categoria_id, sku, codigo_barras, nombre, descripcion, unidad_medida, precio_venta, costo_estandar, impuesto_pct) VALUES
    ('a0000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000002', 'MCU-STM32F103',  '7701234567891', 'Microcontrolador STM32F103C8T6', 'MCU ARM Cortex-M3 72MHz, 64KB Flash',        'UND',  12.90,   7.50, 19),
    ('a0000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000002', 'MCU-ARDUINO-UNO','7701234567892', 'Placa Arduino Uno R3',           'Placa de desarrollo ATmega328P',             'UND',  28.50,  18.00, 19),
    ('a0000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000002', 'MCU-ESP32-WROOM','7701234567893', 'Módulo ESP32-WROOM-32',          'WiFi + Bluetooth, dual core 240MHz',         'UND',   9.75,   5.80, 19),
    ('a0000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000003', 'SEN-DHT22',      '7701234567894', 'Sensor DHT22 Temperatura/Humedad','Sensor digital ±0.5°C, 0-100% HR',          'UND',   8.40,   4.20, 19),
    ('a0000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000003', 'SEN-HC-SR04',    '7701234567895', 'Sensor Ultrasónico HC-SR04',     'Medición de distancia 2cm-400cm',            'UND',   2.60,   1.15, 19),
    ('a0000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000003', 'SEN-LDR-5MM',    '7701234567896', 'Fotorresistencia LDR 5mm',       'Resistencia variable con luz',               'UND',   0.85,   0.30, 19),
    ('a0000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000004', 'FUENTE-5V-3A',   '7701234567897', 'Fuente 5V 3A conmutada',         'Salida 5V DC 3A, entrada 110-240V',          'UND',  11.20,   6.40, 19),
    ('a0000000-0000-4000-8000-000000000008', '90000000-0000-4000-8000-000000000004', 'FUENTE-12V-5A',  '7701234567898', 'Fuente 12V 5A conmutada',        'Salida 12V DC 5A, protección sobrecarga',    'UND',  18.90,  11.00, 19),
    ('a0000000-0000-4000-8000-000000000009', '90000000-0000-4000-8000-000000000005', 'CABLE-USBC-1M',  '7701234567899', 'Cable USB-C 1 metro',            'Cable de datos y carga 3A, malla nylon',     'MT',    4.50,   1.90, 19),
    ('a0000000-0000-4000-8000-000000000010', '90000000-0000-4000-8000-000000000005', 'CABLE-JUMP-M2M', '7701234567900', 'Cables Jumper Macho-Macho',      'Pack x40 cables dupont 20cm',                'CAJA',  3.20,   1.10, 19);

-- ---------------------------------------------------------------------------
-- PROVEEDORES (4) y relación producto-proveedor
-- ---------------------------------------------------------------------------
INSERT INTO proveedor (id, codigo, razon_social, nit, email, telefono, ciudad, pais, dias_credito, limite_credito) VALUES
    ('b0000000-0000-4000-8000-000000000001', 'PRV-001', 'DigiTech Components',   'NIT-900111222', 'ventas@digitech.com',      '+57 601 2345678', 'Bogotá',   'Colombia', 30, 50000.00),
    ('b0000000-0000-4000-8000-000000000002', 'PRV-002', 'MicroParts S.A.',       'NIT-900222333', 'info@microparts.com',      '+57 601 3456789', 'Medellín', 'Colombia', 45, 35000.00),
    ('b0000000-0000-4000-8000-000000000003', 'PRV-003', 'ElectroImport S.A.',    'NIT-900333444', 'compras@electroimport.com','+57 601 4567890', 'Cali',     'Colombia', 60, 80000.00),
    ('b0000000-0000-4000-8000-000000000004', 'PRV-004', 'Cableados Industriales','NIT-900444555', 'pedidos@cableados.com',    '+57 601 5678901', 'Bogotá',   'Colombia', 15, 20000.00);

INSERT INTO producto_proveedor (producto_id, proveedor_id, precio_compra, tiempo_entrega_dias, es_principal) VALUES
    ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',  7.50,  7, TRUE),
    ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 18.00, 10, TRUE),
    ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000002',  5.80,  5, TRUE),
    ('a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000002',  4.20,  5, TRUE),
    ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000003',  1.15,  3, TRUE),
    ('a0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000003',  0.30,  3, TRUE),
    ('a0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000003',  6.40,  8, TRUE),
    ('a0000000-0000-4000-8000-000000000008', 'b0000000-0000-4000-8000-000000000003', 11.00,  8, TRUE),
    ('a0000000-0000-4000-8000-000000000009', 'b0000000-0000-4000-8000-000000000004',  1.90,  2, TRUE),
    ('a0000000-0000-4000-8000-000000000010', 'b0000000-0000-4000-8000-000000000004',  1.10,  2, TRUE);

-- ---------------------------------------------------------------------------
-- CLIENTES (5) con límite de crédito y zona de entrega
-- ---------------------------------------------------------------------------
INSERT INTO cliente (id, codigo, razon_social, nit, email, telefono, ciudad, pais, zona_entrega, limite_credito, saldo_pendiente, dias_credito) VALUES
    ('c0000000-0000-4000-8000-000000000001', 'CLI-001', 'Robotics Lab S.A.S.',      'NIT-800111000', 'compras@roboticslab.com',  '+57 601 7778880', 'Bogotá',   'Colombia', 'CENTRO', 25000.00, 0.00, 30),
    ('c0000000-0000-4000-8000-000000000002', 'CLI-002', 'Automatización Andina',    'NIT-800222000', 'info@autoandina.com',      '+57 601 7778881', 'Medellín', 'Colombia', 'NORTE',  15000.00, 0.00, 45),
    ('c0000000-0000-4000-8000-000000000003', 'CLI-003', 'Electrónica del Valle',    'NIT-800333000', 'ventas@electronvalle.com', '+57 601 7778882', 'Cali',     'Colombia', 'SUR',    10000.00, 0.00, 15),
    ('c0000000-0000-4000-8000-000000000004', 'CLI-004', 'IoT Colombia S.A.S.',      'NIT-800444000', 'contacto@iotcol.com',      '+57 601 7778883', 'Barranquilla','Colombia','ESTE', 30000.00, 0.00, 60),
    ('c0000000-0000-4000-8000-000000000005', 'CLI-005', 'Distribuidora Eléctrica',  'NIT-800555000', 'pedidos@distrielec.com',   '+57 601 7778884', 'Bogotá',   'Colombia', 'OESTE',   8000.00, 0.00, 30);

-- ---------------------------------------------------------------------------
-- EXISTENCIAS iniciales por almacén
-- ---------------------------------------------------------------------------
INSERT INTO existencia (producto_id, almacen_id, cantidad_fisica, cantidad_reservada, stock_minimo, stock_maximo, ubicacion) VALUES
    ('a0000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 500, 0,  50, 1000, 'A-01-01'),
    ('a0000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000001', 120, 0,  20,  300, 'A-01-02'),
    ('a0000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000001', 800, 0, 100, 1500, 'A-01-03'),
    ('a0000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000001', 350, 0,  50,  800, 'A-02-01'),
    ('a0000000-0000-4000-8000-000000000005', '80000000-0000-4000-8000-000000000001', 600, 0,  80, 1200, 'A-02-02'),
    ('a0000000-0000-4000-8000-000000000007', '80000000-0000-4000-8000-000000000001', 150, 0,  30,  400, 'B-01-01'),
    ('a0000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002', 200, 0,  40,  600, 'L-01-01'),
    ('a0000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000002', 300, 0,  60,  900, 'L-01-02'),
    ('a0000000-0000-4000-8000-000000000009', '80000000-0000-4000-8000-000000000002', 900, 0, 100, 2000, 'L-02-01'),
    ('a0000000-0000-4000-8000-000000000010', '80000000-0000-4000-8000-000000000002', 450, 0,  50, 1000, 'L-02-02'),
    ('a0000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000003', 180, 0,  30,  500, 'C-01-01'),
    ('a0000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000003', 400, 0,  60,  900, 'C-01-02'),
    ('a0000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000003',  90, 0,  20,  250, 'C-02-01');

-- ---------------------------------------------------------------------------
-- PLAN DE CUENTAS CONTABLES
-- ---------------------------------------------------------------------------
INSERT INTO cuenta_contable (id, parent_id, codigo, nombre, naturaleza, tipo, es_auxiliar) VALUES
    ('d0000000-0000-4000-8000-000000000001', NULL,                                                   '1000', 'Bancos',              'DEUDORA', 'ACTIVO',     FALSE),
    ('d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', '1010', 'Bancos - Cuenta Corriente','DEUDORA','ACTIVO', TRUE),
    ('d0000000-0000-4000-8000-000000000003', NULL,                                                   '1100', 'Clientes',            'DEUDORA', 'ACTIVO',     FALSE),
    ('d0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000003', '1110', 'Cuentas por Cobrar',  'DEUDORA', 'ACTIVO',     TRUE),
    ('d0000000-0000-4000-8000-000000000005', NULL,                                                   '1200', 'Inventario',          'DEUDORA', 'ACTIVO',     FALSE),
    ('d0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000005', '1210', 'Inventario Mercancías','DEUDORA','ACTIVO',    TRUE),
    ('d0000000-0000-4000-8000-000000000007', NULL,                                                   '2000', 'Proveedores',         'ACREDORA','PASIVO',     FALSE),
    ('d0000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000007', '2010', 'Cuentas por Pagar',   'ACREDORA','PASIVO',     TRUE),
    ('d0000000-0000-4000-8000-000000000009', NULL,                                                   '2100', 'IVA',                 'ACREDORA','PASIVO',     FALSE),
    ('d0000000-0000-4000-8000-000000000010', 'd0000000-0000-4000-8000-000000000009', '2110', 'IVA por Pagar',       'ACREDORA','PASIVO',     TRUE),
    ('d0000000-0000-4000-8000-000000000011', NULL,                                                   '4000', 'Ventas',              'ACREDORA','INGRESO',    FALSE),
    ('d0000000-0000-4000-8000-000000000012', 'd0000000-0000-4000-8000-000000000011', '4010', 'Ventas de Mercancías','ACREDORA','INGRESO',    TRUE),
    ('d0000000-0000-4000-8000-000000000013', NULL,                                                   '5000', 'Gastos',              'DEUDORA', 'GASTO',      FALSE),
    ('d0000000-0000-4000-8000-000000000014', 'd0000000-0000-4000-8000-000000000013', '5010', 'Gasto Nómina',        'DEUDORA', 'GASTO',      TRUE),
    ('d0000000-0000-4000-8000-000000000015', NULL,                                                   '5100', 'Costo de Ventas',     'DEUDORA', 'COSTO',      FALSE),
    ('d0000000-0000-4000-8000-000000000016', 'd0000000-0000-4000-8000-000000000015', '5110', 'Costo Mercancía Vendida','DEUDORA','COSTO',   TRUE);

-- ---------------------------------------------------------------------------
-- PERÍODO CONTABLE ABIERTO (mes en curso)
-- ---------------------------------------------------------------------------
INSERT INTO periodo_contable (anio, mes, estado, fecha_inicio, fecha_fin)
VALUES (
    EXTRACT(YEAR FROM CURRENT_DATE)::int,
    EXTRACT(MONTH FROM CURRENT_DATE)::int,
    'ABIERTO',
    date_trunc('month', CURRENT_DATE)::date,
    (date_trunc('month', CURRENT_DATE) + interval '1 month - 1 day')::date
);

-- ---------------------------------------------------------------------------
-- NÓMINA de ejemplo del mes en curso
-- ---------------------------------------------------------------------------
INSERT INTO nomina (id, codigo, periodo, tipo, estado, fecha_inicio, fecha_fin, total_bruto, total_descuentos, total_neto)
VALUES (
    'e0000000-0000-4000-8000-000000000001',
    'NOM-001',
    to_char(CURRENT_DATE, 'YYYY-MM'),
    'ORDINARIA',
    'PROCESADA',
    date_trunc('month', CURRENT_DATE)::date,
    (date_trunc('month', CURRENT_DATE) + interval '1 month - 1 day')::date,
    15800.00, 1565.00, 14235.00
);

INSERT INTO detalle_nomina (nomina_id, empleado_id, salario_base, bonificaciones, horas_extra, descuentos, total_bruto, total_neto) VALUES
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 5200.00, 300.00, 0.00, 550.00, 5500.00, 4950.00),
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 1800.00, 150.00, 50.00, 200.00, 2000.00, 1800.00),
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 1650.00, 100.00, 0.00, 175.00, 1750.00, 1575.00),
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000004', 1900.00, 150.00, 0.00, 205.00, 2050.00, 1845.00),
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 2600.00, 200.00, 0.00, 280.00, 2800.00, 2520.00),
    ('e0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', 1550.00, 150.00, 0.00, 155.00, 1700.00, 1545.00);

-- ---------------------------------------------------------------------------
-- Notificación de bienvenida en el outbox
-- ---------------------------------------------------------------------------
INSERT INTO outbox_notificaciones (canal, estado, destinatario, asunto, mensaje, payload) VALUES
    ('IN_APP', 'PENDIENTE', 'admin@techsupply.com', 'Bienvenido a ERP TechSupply', 'El sistema ERP TechSupply Solutions está listo para usarse.', '{"tipo":"BIENVENIDA"}');

COMMIT;
