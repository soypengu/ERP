-- =============================================================================
-- ERP TechSupply Solutions - Esquema de Base de Datos (PostgreSQL 15+)
-- Normalizado en 3FN. Llaves primarias UUID, FKs, CHECK y UNIQUE.
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. SEGURIDAD Y RECURSOS HUMANOS
-- =============================================================================

CREATE TABLE departamento (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo              VARCHAR(20)  NOT NULL UNIQUE,
    nombre              VARCHAR(120) NOT NULL UNIQUE,
    presupuesto_asignado NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (presupuesto_asignado >= 0),
    activo              BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE puesto (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    departamento_id UUID NOT NULL REFERENCES departamento(id) ON DELETE RESTRICT,
    codigo          VARCHAR(20)  NOT NULL UNIQUE,
    nombre          VARCHAR(120) NOT NULL,
    salario_minimo  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (salario_minimo >= 0),
    salario_maximo  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (salario_maximo >= 0),
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_puesto_salarios CHECK (salario_maximo >= salario_minimo)
);

CREATE TABLE empleado (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(20)  NOT NULL UNIQUE,
    numero_documento VARCHAR(30) NOT NULL UNIQUE,
    nombres         VARCHAR(120) NOT NULL,
    apellidos       VARCHAR(120) NOT NULL,
    email           VARCHAR(180) NOT NULL UNIQUE,
    telefono        VARCHAR(30),
    fecha_ingreso   DATE NOT NULL,
    fecha_nacimiento DATE,
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','SUSPENDIDO','VACACIONES','RETIRADO')),
    departamento_id UUID REFERENCES departamento(id) ON DELETE SET NULL,
    puesto_id       UUID REFERENCES puesto(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE contrato (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empleado_id     UUID NOT NULL REFERENCES empleado(id) ON DELETE RESTRICT,
    tipo            VARCHAR(30) NOT NULL
        CHECK (tipo IN ('INDEFINIDO','TERMINO_FIJO','OBRA_LABOR','PRACTICA')),
    fecha_inicio    DATE NOT NULL,
    fecha_fin       DATE,
    salario_base    NUMERIC(14,2) NOT NULL CHECK (salario_base >= 0),
    moneda          VARCHAR(3) NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD','EUR','MXN','COP','PEN')),
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','SUSPENDIDO','TERMINADO')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_contrato_fechas CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio)
);

CREATE TABLE asistencia (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empleado_id     UUID NOT NULL REFERENCES empleado(id) ON DELETE CASCADE,
    fecha           DATE NOT NULL,
    hora_entrada    TIME,
    hora_salida     TIME,
    estado          VARCHAR(20) NOT NULL DEFAULT 'PRESENTE'
        CHECK (estado IN ('PRESENTE','TARDANZA','AUSENTE','PERMISO','VACACION')),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (empleado_id, fecha),
    CONSTRAINT chk_asistencia_horas CHECK (hora_salida IS NULL OR hora_entrada IS NULL OR hora_salida >= hora_entrada)
);

CREATE TABLE solicitud_vacaciones (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empleado_id     UUID NOT NULL REFERENCES empleado(id) ON DELETE CASCADE,
    fecha_inicio    DATE NOT NULL,
    fecha_fin       DATE NOT NULL,
    dias_solicitados NUMERIC(5,1) NOT NULL CHECK (dias_solicitados > 0),
    estado          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','CANCELADA')),
    motivo          VARCHAR(255),
    aprobado_por    UUID REFERENCES empleado(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_vacaciones_fechas CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE usuario (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    empleado_id     UUID REFERENCES empleado(id) ON DELETE SET NULL,
    username        VARCHAR(60)  NOT NULL UNIQUE,
    email           VARCHAR(180) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','BLOQUEADO','INACTIVO')),
    ultimo_login    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rol (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo      VARCHAR(30)  NOT NULL UNIQUE,
    nombre      VARCHAR(80)  NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE permiso (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo      VARCHAR(60)  NOT NULL UNIQUE,
    nombre      VARCHAR(120) NOT NULL,
    modulo      VARCHAR(40)  NOT NULL,
    descripcion VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE usuario_rol (
    usuario_id  UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    rol_id      UUID NOT NULL REFERENCES rol(id) ON DELETE CASCADE,
    asignado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, rol_id)
);

CREATE TABLE rol_permiso (
    rol_id      UUID NOT NULL REFERENCES rol(id) ON DELETE CASCADE,
    permiso_id  UUID NOT NULL REFERENCES permiso(id) ON DELETE CASCADE,
    asignado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (rol_id, permiso_id)
);

CREATE TABLE sesion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(255),
    fecha_inicio    TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_expiracion TIMESTAMPTZ NOT NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVA'
        CHECK (estado IN ('ACTIVA','EXPIRADA','CERRADA')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE nomina (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    periodo         VARCHAR(7)   NOT NULL, -- formato YYYY-MM
    tipo            VARCHAR(20)  NOT NULL DEFAULT 'ORDINARIA'
        CHECK (tipo IN ('ORDINARIA','EXTRAORDINARIA','AGUINALDO','LIQUIDACION')),
    estado          VARCHAR(20)  NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','PROCESADA','APROBADA','PAGADA','ANULADA')),
    fecha_inicio    DATE NOT NULL,
    fecha_fin       DATE NOT NULL,
    total_bruto     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_bruto >= 0),
    total_descuentos NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_descuentos >= 0),
    total_neto      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_neto >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_nomina_fechas CHECK (fecha_fin >= fecha_inicio),
    CONSTRAINT chk_nomina_totales CHECK (total_neto = total_bruto - total_descuentos)
);

CREATE TABLE detalle_nomina (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nomina_id       UUID NOT NULL REFERENCES nomina(id) ON DELETE CASCADE,
    empleado_id     UUID NOT NULL REFERENCES empleado(id) ON DELETE RESTRICT,
    salario_base    NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (salario_base >= 0),
    bonificaciones  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (bonificaciones >= 0),
    horas_extra     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (horas_extra >= 0),
    descuentos      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (descuentos >= 0),
    total_bruto     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_bruto >= 0),
    total_neto      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_neto >= 0),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- RH-03: no duplicar empleado en la misma nómina
    UNIQUE (nomina_id, empleado_id)
);

-- =============================================================================
-- 2. MAESTROS E INVENTARIO
-- =============================================================================

CREATE TABLE categoria (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id   UUID REFERENCES categoria(id) ON DELETE SET NULL,
    codigo      VARCHAR(30)  NOT NULL UNIQUE,
    nombre      VARCHAR(120) NOT NULL,
    descripcion VARCHAR(255),
    nivel       INT NOT NULL DEFAULT 1 CHECK (nivel >= 1),
    activo      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_categoria_self CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE producto (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    categoria_id    UUID REFERENCES categoria(id) ON DELETE SET NULL,
    sku             VARCHAR(40)  NOT NULL UNIQUE,
    codigo_barras   VARCHAR(20)  NOT NULL UNIQUE,
    nombre          VARCHAR(180) NOT NULL,
    descripcion     VARCHAR(500),
    unidad_medida   VARCHAR(20)  NOT NULL DEFAULT 'UND'
        CHECK (unidad_medida IN ('UND','MT','KG','LT','PAR','CAJA','ROLLO','TARRO')),
    precio_venta    NUMERIC(14,2) NOT NULL CHECK (precio_venta >= 0),
    costo_estandar  NUMERIC(14,2) NOT NULL CHECK (costo_estandar >= 0),
    impuesto_pct    NUMERIC(5,2)  NOT NULL DEFAULT 0 CHECK (impuesto_pct >= 0 AND impuesto_pct <= 100),
    es_inventariable BOOLEAN NOT NULL DEFAULT TRUE,
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','DESCONTINUADO','OBSOLETO')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE proveedor (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(20)  NOT NULL UNIQUE,
    razon_social    VARCHAR(180) NOT NULL,
    nit             VARCHAR(30)  NOT NULL UNIQUE,
    email           VARCHAR(180),
    telefono        VARCHAR(30),
    direccion       VARCHAR(255),
    ciudad          VARCHAR(80),
    pais            VARCHAR(80),
    dias_credito    INT NOT NULL DEFAULT 0 CHECK (dias_credito >= 0),
    limite_credito  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (limite_credito >= 0),
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','INACTIVO','SUSPENDIDO')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE producto_proveedor (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    producto_id         UUID NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
    proveedor_id        UUID NOT NULL REFERENCES proveedor(id) ON DELETE CASCADE,
    precio_compra       NUMERIC(14,2) NOT NULL CHECK (precio_compra >= 0),
    tiempo_entrega_dias INT NOT NULL DEFAULT 0 CHECK (tiempo_entrega_dias >= 0),
    es_principal        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (producto_id, proveedor_id)
);

CREATE TABLE almacen (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo      VARCHAR(20)  NOT NULL UNIQUE,
    nombre      VARCHAR(120) NOT NULL UNIQUE,
    sede        VARCHAR(20)  NOT NULL
        CHECK (sede IN ('CENTRAL','LOGISTICA','COMERCIAL')),
    direccion   VARCHAR(255),
    responsable_id UUID REFERENCES empleado(id) ON DELETE SET NULL,
    activo      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE existencia (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    producto_id       UUID NOT NULL REFERENCES producto(id) ON DELETE CASCADE,
    almacen_id        UUID NOT NULL REFERENCES almacen(id) ON DELETE CASCADE,
    cantidad_fisica   NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_fisica >= 0),
    cantidad_reservada NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_reservada >= 0),
    stock_minimo      NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    stock_maximo      NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_maximo >= 0),
    ubicacion         VARCHAR(40),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (producto_id, almacen_id),
    -- RC-06: disponible = fisica - reservada nunca negativa
    CONSTRAINT chk_existencia_disponible CHECK (cantidad_fisica - cantidad_reservada >= 0),
    CONSTRAINT chk_existencia_maximo CHECK (stock_maximo = 0 OR stock_maximo >= stock_minimo)
);

CREATE TABLE movimiento_inventario (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    almacen_id      UUID NOT NULL REFERENCES almacen(id) ON DELETE RESTRICT,
    tipo            VARCHAR(30) NOT NULL
        CHECK (tipo IN ('ENTRADA','SALIDA','AJUSTE_POSITIVO','AJUSTE_NEGATIVO','TRANSFERENCIA_ENTRADA','TRANSFERENCIA_SALIDA','DEVOLUCION_CLIENTE','DEVOLUCION_PROVEEDOR')),
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    saldo_anterior  NUMERIC(14,3) NOT NULL,
    saldo_resultante NUMERIC(14,3) NOT NULL CHECK (saldo_resultante >= 0),
    costo_unitario  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (costo_unitario >= 0),
    referencia_tipo VARCHAR(40),
    referencia_id   UUID,
    motivo          VARCHAR(255),
    usuario_id      UUID REFERENCES usuario(id) ON DELETE SET NULL,
    fecha           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE conteo_inventario (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    almacen_id  UUID NOT NULL REFERENCES almacen(id) ON DELETE RESTRICT,
    codigo      VARCHAR(30) NOT NULL UNIQUE,
    estado      VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','EN_PROCESO','COMPLETADO','CANCELADO')),
    fecha_planificada DATE NOT NULL,
    fecha_ejecucion   DATE,
    responsable_id UUID REFERENCES empleado(id) ON DELETE SET NULL,
    observacion VARCHAR(255),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_conteo (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conteo_id       UUID NOT NULL REFERENCES conteo_inventario(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad_sistema NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_sistema >= 0),
    cantidad_fisica NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_fisica >= 0),
    diferencia      NUMERIC(14,3) NOT NULL DEFAULT 0,
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (conteo_id, producto_id)
);

-- =============================================================================
-- 3. COMPRAS
-- =============================================================================

CREATE TABLE requisicion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    departamento_id UUID REFERENCES departamento(id) ON DELETE SET NULL,
    solicitante_id  UUID NOT NULL REFERENCES empleado(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','ENVIADA','APROBADA','RECHAZADA','CONVERTIDA','CANCELADA')),
    fecha_solicitud DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_requerida DATE,
    justificacion   VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_requisicion_fechas CHECK (fecha_requerida IS NULL OR fecha_requerida >= fecha_solicitud)
);

CREATE TABLE detalle_requisicion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requisicion_id  UUID NOT NULL REFERENCES requisicion(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    cantidad_aprobada NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_aprobada >= 0),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (requisicion_id, producto_id),
    CONSTRAINT chk_det_req_aprobada CHECK (cantidad_aprobada <= cantidad)
);

CREATE TABLE orden_compra (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    proveedor_id    UUID NOT NULL REFERENCES proveedor(id) ON DELETE RESTRICT,
    requisicion_id  UUID REFERENCES requisicion(id) ON DELETE SET NULL,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','ENVIADA','PARCIAL','RECIBIDA','FACTURADA','CANCELADA')),
    fecha_orden     DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_entrega_esperada DATE,
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    impuestos       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (impuestos >= 0),
    total           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    moneda          VARCHAR(3) NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD','EUR','MXN','COP','PEN')),
    observacion     VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_oc_totales CHECK (total = subtotal + impuestos)
);

CREATE TABLE detalle_orden_compra (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    orden_compra_id     UUID NOT NULL REFERENCES orden_compra(id) ON DELETE CASCADE,
    producto_id         UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad            NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    cantidad_recibida   NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_recibida >= 0),
    precio_unitario     NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    impuesto_pct        NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (impuesto_pct >= 0 AND impuesto_pct <= 100),
    subtotal            NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (orden_compra_id, producto_id),
    -- RC-03: lo recibido no puede exceder lo ordenado (saldo pendiente)
    CONSTRAINT chk_det_oc_recibida CHECK (cantidad_recibida <= cantidad)
);

CREATE TABLE recepcion_compra (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    orden_compra_id UUID NOT NULL REFERENCES orden_compra(id) ON DELETE RESTRICT,
    almacen_id      UUID NOT NULL REFERENCES almacen(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'RECIBIDA'
        CHECK (estado IN ('BORRADOR','RECIBIDA','ANULADA')),
    fecha_recepcion DATE NOT NULL DEFAULT CURRENT_DATE,
    numero_guia     VARCHAR(50),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_recepcion (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recepcion_id        UUID NOT NULL REFERENCES recepcion_compra(id) ON DELETE CASCADE,
    detalle_orden_id    UUID NOT NULL REFERENCES detalle_orden_compra(id) ON DELETE RESTRICT,
    producto_id         UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad            NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    costo_unitario      NUMERIC(14,2) NOT NULL CHECK (costo_unitario >= 0),
    lote                VARCHAR(40),
    fecha_vencimiento   DATE,
    observacion         VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE devolucion_compra (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    recepcion_id    UUID NOT NULL REFERENCES recepcion_compra(id) ON DELETE RESTRICT,
    proveedor_id    UUID NOT NULL REFERENCES proveedor(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','ENVIADA','RECIBIDA','ANULADA')),
    motivo          VARCHAR(255) NOT NULL,
    fecha_devolucion DATE NOT NULL DEFAULT CURRENT_DATE,
    total           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_devolucion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    devolucion_id   UUID NOT NULL REFERENCES devolucion_compra(id) ON DELETE CASCADE,
    detalle_recepcion_id UUID NOT NULL REFERENCES detalle_recepcion(id) ON DELETE RESTRICT,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    costo_unitario  NUMERIC(14,2) NOT NULL CHECK (costo_unitario >= 0),
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    motivo          VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 4. VENTAS Y FINANZAS
-- =============================================================================

CREATE TABLE cliente (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(20)  NOT NULL UNIQUE,
    razon_social    VARCHAR(180) NOT NULL,
    nit             VARCHAR(30)  NOT NULL UNIQUE,
    email           VARCHAR(180),
    telefono        VARCHAR(30),
    direccion       VARCHAR(255),
    ciudad          VARCHAR(80),
    pais            VARCHAR(80),
    zona_entrega    VARCHAR(40) NOT NULL DEFAULT 'NORTE'
        CHECK (zona_entrega IN ('NORTE','SUR','ESTE','OESTE','CENTRO')),
    limite_credito  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (limite_credito >= 0),
    saldo_pendiente NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saldo_pendiente >= 0),
    dias_credito    INT NOT NULL DEFAULT 0 CHECK (dias_credito >= 0),
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVO'
        CHECK (estado IN ('ACTIVO','INACTIVO','BLOQUEADO')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cotizacion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    cliente_id      UUID NOT NULL REFERENCES cliente(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','ENVIADA','APROBADA','RECHAZADA','CONVERTIDA','EXPIRADA','CANCELADA')),
    fecha_cotizacion DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_validez   DATE,
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    impuestos       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (impuestos >= 0),
    descuento       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),
    total           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    observacion     VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_cotizacion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cotizacion_id   UUID NOT NULL REFERENCES cotizacion(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    descuento_pct   NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (descuento_pct >= 0 AND descuento_pct <= 100),
    impuesto_pct    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (impuesto_pct >= 0 AND impuesto_pct <= 100),
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE orden_venta (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    cliente_id      UUID NOT NULL REFERENCES cliente(id) ON DELETE RESTRICT,
    cotizacion_id   UUID REFERENCES cotizacion(id) ON DELETE SET NULL,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    almacen_id      UUID REFERENCES almacen(id) ON DELETE SET NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','CONFIRMADA','EN_DESPACHO','DESPACHADA','FACTURADA','ANULADA')),
    fecha_orden     DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_entrega_prometida DATE,
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    impuestos       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (impuestos >= 0),
    descuento       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),
    total           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    observacion     VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_orden_venta (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    orden_venta_id  UUID NOT NULL REFERENCES orden_venta(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    cantidad_despachada NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (cantidad_despachada >= 0),
    precio_unitario NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    descuento_pct   NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (descuento_pct >= 0 AND descuento_pct <= 100),
    impuesto_pct    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (impuesto_pct >= 0 AND impuesto_pct <= 100),
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (orden_venta_id, producto_id),
    CONSTRAINT chk_det_ov_despachada CHECK (cantidad_despachada <= cantidad)
);

CREATE TABLE reserva_inventario (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    orden_venta_id  UUID NOT NULL REFERENCES orden_venta(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    almacen_id      UUID NOT NULL REFERENCES almacen(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    estado          VARCHAR(20) NOT NULL DEFAULT 'ACTIVA'
        CHECK (estado IN ('ACTIVA','LIBERADA','CONSUMIDA','VENCIDA')),
    fecha_reserva   TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_vencimiento TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (orden_venta_id, producto_id, almacen_id)
);

CREATE TABLE despacho (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    orden_venta_id  UUID NOT NULL REFERENCES orden_venta(id) ON DELETE RESTRICT,
    almacen_id      UUID NOT NULL REFERENCES almacen(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','EN_TRANSITO','ENTREGADO','ANULADO')),
    fecha_despacho  DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_entrega   DATE,
    transportista   VARCHAR(120),
    numero_guia     VARCHAR(50),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE detalle_despacho (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    despacho_id     UUID NOT NULL REFERENCES despacho(id) ON DELETE CASCADE,
    detalle_orden_id UUID NOT NULL REFERENCES detalle_orden_venta(id) ON DELETE RESTRICT,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE envio (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    despacho_id     UUID NOT NULL REFERENCES despacho(id) ON DELETE RESTRICT,
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    empresa_transporte VARCHAR(120),
    numero_seguimiento VARCHAR(60),
    estado          VARCHAR(20) NOT NULL DEFAULT 'PREPARACION'
        CHECK (estado IN ('PREPARACION','EN_TRANSITO','ENTREGADO','INCIDENCIA')),
    fecha_envio     DATE,
    fecha_entrega_estimada DATE,
    fecha_entrega_real DATE,
    direccion_entrega VARCHAR(255) NOT NULL,
    costo_envio     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (costo_envio >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE factura (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    orden_venta_id  UUID REFERENCES orden_venta(id) ON DELETE SET NULL,
    cliente_id      UUID NOT NULL REFERENCES cliente(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    estado          VARCHAR(20) NOT NULL DEFAULT 'EMITIDA'
        CHECK (estado IN ('BORRADOR','EMITIDA','PARCIAL','PAGADA','ANULADA')),
    fecha_emision   DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vencimiento DATE NOT NULL,
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    impuestos       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (impuestos >= 0),
    descuento       NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),
    total           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    saldo_pendiente NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saldo_pendiente >= 0),
    moneda          VARCHAR(3) NOT NULL DEFAULT 'USD' CHECK (moneda IN ('USD','EUR','MXN','COP','PEN')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_factura_vencimiento CHECK (fecha_vencimiento >= fecha_emision),
    CONSTRAINT chk_factura_totales CHECK (total = subtotal + impuestos - descuento)
);

CREATE TABLE detalle_factura (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    factura_id      UUID NOT NULL REFERENCES factura(id) ON DELETE CASCADE,
    producto_id     UUID NOT NULL REFERENCES producto(id) ON DELETE RESTRICT,
    cantidad        NUMERIC(14,3) NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14,2) NOT NULL CHECK (precio_unitario >= 0),
    descuento_pct   NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (descuento_pct >= 0 AND descuento_pct <= 100),
    impuesto_pct    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (impuesto_pct >= 0 AND impuesto_pct <= 100),
    subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pago (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo          VARCHAR(30)  NOT NULL UNIQUE,
    cliente_id      UUID NOT NULL REFERENCES cliente(id) ON DELETE RESTRICT,
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    metodo          VARCHAR(20) NOT NULL
        CHECK (metodo IN ('EFECTIVO','TRANSFERENCIA','TARJETA','CHEQUE','CREDITO')),
    monto           NUMERIC(14,2) NOT NULL CHECK (monto > 0),
    fecha_pago      DATE NOT NULL DEFAULT CURRENT_DATE,
    referencia      VARCHAR(80),
    estado          VARCHAR(20) NOT NULL DEFAULT 'APLICADO'
        CHECK (estado IN ('PENDIENTE','APLICADO','ANULADO')),
    observacion     VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE aplicacion_pago (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pago_id         UUID NOT NULL REFERENCES pago(id) ON DELETE RESTRICT,
    factura_id      UUID NOT NULL REFERENCES factura(id) ON DELETE RESTRICT,
    monto_aplicado  NUMERIC(14,2) NOT NULL CHECK (monto_aplicado > 0),
    fecha_aplicacion DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cuenta_por_pagar (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    proveedor_id    UUID NOT NULL REFERENCES proveedor(id) ON DELETE RESTRICT,
    orden_compra_id UUID REFERENCES orden_compra(id) ON DELETE SET NULL,
    numero_documento VARCHAR(40) NOT NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','PARCIAL','PAGADA','ANULADA')),
    fecha_emision   DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vencimiento DATE NOT NULL,
    monto_total     NUMERIC(14,2) NOT NULL CHECK (monto_total > 0),
    monto_pagado    NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (monto_pagado >= 0),
    saldo_pendiente NUMERIC(14,2) NOT NULL CHECK (saldo_pendiente >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (proveedor_id, numero_documento),
    CONSTRAINT chk_cxp_fechas CHECK (fecha_vencimiento >= fecha_emision),
    CONSTRAINT chk_cxp_saldo CHECK (saldo_pendiente = monto_total - monto_pagado)
);

CREATE TABLE periodo_contable (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anio        INT NOT NULL CHECK (anio >= 2000 AND anio <= 2100),
    mes         INT NOT NULL CHECK (mes >= 1 AND mes <= 12),
    estado      VARCHAR(20) NOT NULL DEFAULT 'ABIERTO'
        CHECK (estado IN ('ABIERTO','CERRADO','BLOQUEADO')),
    fecha_inicio DATE NOT NULL,
    fecha_fin    DATE NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (anio, mes),
    CONSTRAINT chk_periodo_fechas CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE cuenta_contable (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id   UUID REFERENCES cuenta_contable(id) ON DELETE SET NULL,
    codigo      VARCHAR(20) NOT NULL UNIQUE,
    nombre      VARCHAR(180) NOT NULL,
    naturaleza  VARCHAR(10) NOT NULL CHECK (naturaleza IN ('DEUDORA','ACREDORA')),
    tipo        VARCHAR(20) NOT NULL
        CHECK (tipo IN ('ACTIVO','PASIVO','PATRIMONIO','INGRESO','GASTO','COSTO')),
    es_auxiliar BOOLEAN NOT NULL DEFAULT TRUE,
    activo      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_cuenta_self CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE asiento_contable (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    periodo_id      UUID NOT NULL REFERENCES periodo_contable(id) ON DELETE RESTRICT,
    codigo          VARCHAR(30) NOT NULL UNIQUE,
    fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
    concepto        VARCHAR(255) NOT NULL,
    referencia_tipo VARCHAR(40),
    referencia_id   UUID,
    estado          VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','CONTABILIZADO','ANULADO')),
    total_debe      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_debe >= 0),
    total_haber     NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_haber >= 0),
    usuario_id      UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- RF-01 (nivel asiento): debe = haber
    CONSTRAINT chk_asiento_balance CHECK (total_debe = total_haber)
);

CREATE TABLE partida_contable (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asiento_id      UUID NOT NULL REFERENCES asiento_contable(id) ON DELETE CASCADE,
    cuenta_id       UUID NOT NULL REFERENCES cuenta_contable(id) ON DELETE RESTRICT,
    descripcion     VARCHAR(255),
    debe            NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (debe >= 0),
    haber           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (haber >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- una partida va solo a un lado del mayor
    CONSTRAINT chk_partida_lado CHECK (NOT (debe > 0 AND haber > 0))
);

-- =============================================================================
-- 5. TRANSVERSALES: AUDITORÍA Y OUTBOX
-- =============================================================================

CREATE TABLE evento_auditoria (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entidad         VARCHAR(60) NOT NULL,
    entidad_id      UUID,
    accion          VARCHAR(20) NOT NULL
        CHECK (accion IN ('CREATE','UPDATE','DELETE','LOGIN','LOGOUT','APROBAR','RECHAZAR','ANULAR','CONFIRMAR')),
    usuario_id      UUID REFERENCES usuario(id) ON DELETE SET NULL,
    valores_anteriores JSONB,
    valores_nuevos  JSONB,
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(255),
    fecha           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inmutabilidad de la auditoría: prohibir UPDATE/DELETE
CREATE OR REPLACE FUNCTION fn_prevenir_mutacion_auditoria()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'evento_auditoria es inmutable: no se permiten UPDATE ni DELETE';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_evento_auditoria_inmutable
    BEFORE UPDATE OR DELETE ON evento_auditoria
    FOR EACH ROW EXECUTE FUNCTION fn_prevenir_mutacion_auditoria();

CREATE TABLE outbox_notificaciones (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    canal           VARCHAR(20) NOT NULL
        CHECK (canal IN ('IN_APP','EMAIL','SMS')),
    estado          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','ENVIANDO','ENVIADO','FALLIDO','DESCARTADO')),
    destinatario    VARCHAR(180) NOT NULL,
    asunto          VARCHAR(180),
    mensaje         TEXT NOT NULL,
    payload         JSONB,
    intentos        INT NOT NULL DEFAULT 0 CHECK (intentos >= 0),
    ultimo_error    VARCHAR(500),
    fecha_programada TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_envio     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- 6. ÍNDICES DE APOYO
-- =============================================================================

CREATE INDEX idx_empleado_depto ON empleado(departamento_id);
CREATE INDEX idx_usuario_empleado ON usuario(empleado_id);
CREATE INDEX idx_sesion_usuario ON sesion(usuario_id);
CREATE INDEX idx_producto_categoria ON producto(categoria_id);
CREATE INDEX idx_existencia_producto ON existencia(producto_id);
CREATE INDEX idx_existencia_almacen ON existencia(almacen_id);
CREATE INDEX idx_mov_inv_producto ON movimiento_inventario(producto_id, fecha);
CREATE INDEX idx_mov_inv_almacen ON movimiento_inventario(almacen_id, fecha);
CREATE INDEX idx_oc_proveedor ON orden_compra(proveedor_id);
CREATE INDEX idx_oc_estado ON orden_compra(estado);
CREATE INDEX idx_recepcion_oc ON recepcion_compra(orden_compra_id);
CREATE INDEX idx_ov_cliente ON orden_venta(cliente_id);
CREATE INDEX idx_ov_estado ON orden_venta(estado);
CREATE INDEX idx_factura_cliente ON factura(cliente_id);
CREATE INDEX idx_factura_estado ON factura(estado);
CREATE INDEX idx_pago_cliente ON pago(cliente_id);
CREATE INDEX idx_cxp_proveedor ON cuenta_por_pagar(proveedor_id);
CREATE INDEX idx_asiento_periodo ON asiento_contable(periodo_id);
CREATE INDEX idx_partida_asiento ON partida_contable(asiento_id);
CREATE INDEX idx_partida_cuenta ON partida_contable(cuenta_id);
CREATE INDEX idx_auditoria_entidad ON evento_auditoria(entidad, entidad_id);
CREATE INDEX idx_auditoria_fecha ON evento_auditoria(fecha);
CREATE INDEX idx_outbox_estado ON outbox_notificaciones(estado, fecha_programada);

