/**
 * Reportería — exportación CSV real y vista imprimible/PDF.
 * Funciones puras: map/filter/reduce sobre las filas ya filtradas.
 */
export interface ExportColumn {
  key: string;
  label: string;
  formatear?: (valor: unknown, fila: Record<string, unknown>) => string;
}

export interface ExportMeta {
  titulo: string;
  empresa?: string;
  filtros?: string[];
  generadoPor?: string;
  fecha?: string;
}

function escapeCsv(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Genera CSV descargable a partir de columnas + filas. */
export function toCsv(
  columnas: ExportColumn[],
  filas: Array<Record<string, unknown>>,
  meta?: ExportMeta,
): string {
  const encabezado = columnas.map((c) => escapeCsv(c.label)).join(',');
  const cuerpo = filas
    .map((fila) =>
      columnas
        .map((c) => {
          const raw = fila[c.key];
          const val = c.formatear ? c.formatear(raw, fila) : raw;
          return escapeCsv(val);
        })
        .join(','),
    )
    .join('\n');

  const preludio = meta
    ? [
        `# ${meta.empresa ?? 'TechSupply Solutions'}`,
        `# ${meta.titulo}`,
        `# Fecha: ${meta.fecha ?? new Date().toLocaleString('es-ES')}`,
        meta.filtros && meta.filtros.length > 0 ? `# Filtros: ${meta.filtros.join(' | ')}` : '',
        meta.generadoPor ? `# Generado por: ${meta.generadoPor}` : '',
        '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return `${preludio}${encabezado}\n${cuerpo}\n`;
}

/** Dispara la descarga de un archivo CSV con UTF-8 BOM (Excel abre bien acentos y ñ). */
export function descargarCsv(nombreArchivo: string, contenido: string): void {
  const bom = '﻿';
  const blob = new Blob([bom, contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo.endsWith('.csv') ? nombreArchivo : `${nombreArchivo}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Construye el HTML de la vista imprimible con encabezado corporativo. */
export function construirHtmlImprimible(
  columnas: ExportColumn[],
  filas: Array<Record<string, unknown>>,
  meta: ExportMeta,
): string {
  const filasHtml = filas
    .map(
      (fila) =>
        `<tr>${columnas
          .map((c) => {
            const raw = fila[c.key];
            const val = c.formatear ? c.formatear(raw, fila) : raw ?? '';
            return `<td>${String(val)}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${meta.titulo} — TechSupply Solutions</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 32px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #4f46e5; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { font-size: 22px; font-weight: 700; color: #312e81; }
  .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .meta { font-size: 11px; color: #475569; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: #e0e7ff; color: #312e81; text-align: left; padding: 8px 10px; border: 1px solid #c7d2fe; }
  td { padding: 7px 10px; border: 1px solid #e2e8f0; }
  tr:nth-child(even) td { background: #f8fafc; }
  .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">TechSupply Solutions</div>
      <div class="sub">ERP · Componentes Electrónicos · Documento generado automáticamente</div>
    </div>
    <div class="sub" style="text-align:right">
      ${meta.fecha ?? new Date().toLocaleString('es-ES')}<br/>
      ${meta.generadoPor ? `Usuario: ${meta.generadoPor}` : ''}
    </div>
  </div>
  <h1>${meta.titulo}</h1>
  <div class="meta">
    ${meta.filtros && meta.filtros.length > 0 ? `Filtros aplicados: ${meta.filtros.join(' · ')}` : 'Sin filtros aplicados'}
    · Total de registros: ${filas.length}
  </div>
  <table>
    <thead><tr>${columnas.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead>
    <tbody>${filasHtml}</tbody>
  </table>
  <div class="footer">ERP TechSupply Solutions — confidencial. Impreso desde el sistema de gestión.</div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
}

/** Abre la vista imprimible (luego el usuario puede guardar como PDF). */
export function imprimirReporte(
  columnas: ExportColumn[],
  filas: Array<Record<string, unknown>>,
  meta: ExportMeta,
): void {
  const html = construirHtmlImprimible(columnas, filas, meta);
  const win = window.open('', '_blank', 'width=1100,height=800');
  if (!win) {
    alert('Permita las ventanas emergentes para generar la vista imprimible.');
    return;
  }
  win.document.write(html);
  win.document.close();
}

/* ─── Documentos formales por área ──────────────────────────────────── */

export interface DocumentoCampo {
  label: string;
  valor: string;
}

export interface DocumentoFila {
  concepto: string;
  cantidad?: string;
  precio?: string;
  importe?: string;
}

export interface DocumentoMeta {
  titulo: string;
  numero: string;
  fecha: string;
  usuario: string;
  sede: string;
  empresa?: string;
  /** Bloque de datos del cliente/proveedor/empleado. */
  tercero?: DocumentoCampo[];
  /** Totales al pie (Subtotal, IVA, Total…). */
  totales?: DocumentoCampo[];
  observaciones?: string;
}

function estilosDocumento(): string {
  return `
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 28px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start;
              border-bottom: 3px solid #4f46e5; padding-bottom: 14px; margin-bottom: 18px; }
    .logo { display: flex; align-items: center; gap: 12px; }
    .logo-badge { width: 48px; height: 48px; border-radius: 12px; background: #4f46e5;
                  color: #fff; display: flex; align-items: center; justify-content: center;
                  font-size: 22px; font-weight: 700; }
    .brand { font-size: 22px; font-weight: 700; color: #312e81; }
    .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    .doc-meta { text-align: right; font-size: 11px; color: #475569; line-height: 1.7; }
    .doc-meta strong { color: #1e293b; }
    h1 { font-size: 18px; margin: 0 0 6px; color: #312e81; letter-spacing: 0.3px; }
    .numero { font-size: 12px; color: #64748b; margin-bottom: 14px; }
    .tercero { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px;
               background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;
               padding: 12px 16px; margin-bottom: 16px; }
    .tercero .campo { font-size: 12px; }
    .tercero .campo .lbl { color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; }
    .tercero .campo .val { color: #1e293b; font-weight: 600; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th { background: #e0e7ff; color: #312e81; text-align: left; padding: 9px 12px;
         border: 1px solid #c7d2fe; font-size: 11px; text-transform: uppercase; letter-spacing: 0.3px; }
    td { padding: 8px 12px; border: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .totales { margin-left: auto; width: 280px; border-collapse: collapse; }
    .totales td { padding: 8px 12px; border: none; }
    .totales .total-row td { border-top: 2px solid #4f46e5; font-weight: 700; font-size: 15px; color: #312e81; }
    .obs { margin-top: 18px; padding: 12px; background: #f8fafc; border-left: 3px solid #c7d2fe;
           font-size: 11px; color: #475569; }
    .footer { margin-top: 28px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px;
              display: flex; justify-content: space-between; }
    .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 48px; }
    .firma { text-align: center; font-size: 11px; color: #475569; }
    .firma .linea { border-top: 1px solid #94a3b8; margin-bottom: 6px; }
    @media print { .no-print { display: none; } body { margin: 12px; } }
  </style>`;
}

/** Construye un documento formal (OC, factura, recibo…) con encabezado corporativo. */
export function construirDocumentoHtml(
  meta: DocumentoMeta,
  columnas: Array<{ key: string; label: string; num?: boolean }>,
  filas: DocumentoFila[],
): string {
  const empresa = meta.empresa ?? 'TechSupply Solutions';
  const filasHtml = filas
    .map(
      (f) => `<tr>
        <td>${f.concepto}</td>
        <td class="num">${f.cantidad ?? ''}</td>
        <td class="num">${f.precio ?? ''}</td>
        <td class="num">${f.importe ?? ''}</td>
      </tr>`,
    )
    .join('');

  const terceroHtml = (meta.tercero ?? [])
    .map(
      (c) => `<div class="campo"><div class="lbl">${c.label}</div><div class="val">${c.valor}</div></div>`,
    )
    .join('');

  const totalesHtml = (meta.totales ?? [])
    .map(
      (t, i) =>
        `<tr class="${i === (meta.totales ?? []).length - 1 ? 'total-row' : ''}">
          <td style="text-align:right">${t.label}</td>
          <td class="num"><strong>${t.valor}</strong></td>
        </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${meta.titulo} ${meta.numero} — ${empresa}</title>
${estilosDocumento()}
</head>
<body>
  <div class="header">
    <div class="logo">
      <div class="logo-badge">T</div>
      <div>
        <div class="brand">${empresa}</div>
        <div class="sub">ERP · Componentes Electrónicos · Documento oficial</div>
      </div>
    </div>
    <div class="doc-meta">
      <div><strong>${meta.titulo}</strong></div>
      <div>N° ${meta.numero}</div>
      <div>Fecha: ${meta.fecha}</div>
      <div>Usuario: ${meta.usuario}</div>
      <div>Sede: ${meta.sede}</div>
    </div>
  </div>

  <h1>${meta.titulo}</h1>
  <div class="numero">Documento generado automáticamente por el ERP TechSupply Solutions</div>

  ${terceroHtml ? `<div class="tercero">${terceroHtml}</div>` : ''}

  <table>
    <thead>
      <tr>
        ${columnas.map((c) => `<th class="${c.num ? 'num' : ''}">${c.label}</th>`).join('')}
      </tr>
    </thead>
    <tbody>${filasHtml}</tbody>
  </table>

  ${totalesHtml ? `<table class="totales">${totalesHtml}</table>` : ''}

  ${meta.observaciones ? `<div class="obs"><strong>Observaciones:</strong> ${meta.observaciones}</div>` : ''}

  <div class="firmas">
    <div class="firma"><div class="linea"></div>Elaborado por<br/>${meta.usuario}</div>
    <div class="firma"><div class="linea"></div>Conformidad / Recibido</div>
  </div>

  <div class="footer">
    <span>${empresa} · Documento confidencial</span>
    <span>Generado el ${meta.fecha}</span>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;
}

/** Abre un documento formal listo para imprimir / guardar como PDF. */
export function imprimirDocumento(
  meta: DocumentoMeta,
  columnas: Array<{ key: string; label: string; num?: boolean }>,
  filas: DocumentoFila[],
): void {
  const html = construirDocumentoHtml(meta, columnas, filas);
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    alert('Permita las ventanas emergentes para generar el documento.');
    return;
  }
  win.document.write(html);
  win.document.close();
}

/** Descarga el contenido de un documento como CSV (UTF-8 BOM). */
export function descargarDocumentoCsv(nombre: string, lineas: Array<[string, string]>): void {
  const contenido = lineas.map(([k, v]) => `${escapeCsv(k)},${escapeCsv(v)}`).join('\n');
  descargarCsv(nombre, contenido);
}
