import { FileDown, Printer } from 'lucide-react';
import {
  descargarCsv,
  imprimirDocumento,
  toCsv,
  type DocumentoFila,
  type DocumentoMeta,
  type ExportColumn,
} from './report.service';
import { notify } from './notification.service';
import { useAuth } from './AuthProvider';

/**
 * DocumentActions — botones de documento formal por área:
 * Orden de Compra, Cotización, Factura, Balance, Fiscal, Recibo de Nómina.
 */
export interface DocumentActionsProps {
  meta: DocumentoMeta;
  columnas: Array<{ key: string; label: string; num?: boolean }>;
  filas: DocumentoFila[];
  /** Columnas alternativas para CSV tabular (opcional). */
  csvColumnas?: ExportColumn[];
  csvFilas?: Array<Record<string, unknown>>;
  etiqueta?: string;
  className?: string;
}

export function DocumentActions({
  meta,
  columnas,
  filas,
  csvColumnas,
  csvFilas,
  etiqueta = 'Documento',
  className,
}: DocumentActionsProps) {
  const { session, sede } = useAuth();

  const metaCompleta: DocumentoMeta = {
    ...meta,
    fecha: meta.fecha || new Date().toLocaleString('es-ES'),
    usuario: meta.usuario || session?.nombreCompleto || session?.nombreAcceso || 'Sistema',
    sede: meta.sede || sede,
    empresa: 'TechSupply Solutions',
  };

  function imprimir() {
    imprimirDocumento(metaCompleta, columnas, filas);
    notify.info('Documento generado', `${meta.titulo} listo para imprimir o guardar como PDF`, etiqueta);
  }

  function descargar() {
    const cols = csvColumnas ?? [
      ...columnas.map((c) => ({ key: c.key, label: c.label })),
    ];
    const filasCsv =
      csvFilas ??
      filas.map((f) => ({
        concepto: f.concepto,
        cantidad: f.cantidad ?? '',
        precio: f.precio ?? '',
        importe: f.importe ?? '',
      }));
    // Prepend metadatos del documento
    const preludio: Array<Record<string, unknown>> = [
      { concepto: `${metaCompleta.titulo} N° ${metaCompleta.numero}` },
      { concepto: `Fecha: ${metaCompleta.fecha}` },
      { concepto: `Usuario: ${metaCompleta.usuario}` },
      { concepto: `Sede: ${metaCompleta.sede}` },
      { concepto: '' },
    ];
    (metaCompleta.totales ?? []).forEach((t) => {
      preludio.push({ concepto: t.label, importe: t.valor });
    });
    const csv = toCsv(cols, [...preludio, ...filasCsv], {
      titulo: meta.titulo,
      empresa: 'TechSupply Solutions',
      generadoPor: metaCompleta.usuario,
      fecha: metaCompleta.fecha,
    });
    const nombre = `${meta.titulo.toLowerCase().replace(/\s+/g, '-')}-${meta.numero}.csv`.replace(/[^\w.-]/g, '');
    descargarCsv(nombre, csv);
    notify.exito('CSV generado', `${nombre} descargado`, etiqueta);
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ''}`}>
      <button type="button" className="btn-secondary" onClick={imprimir} title={`Imprimir / PDF ${meta.titulo}`}>
        <Printer className="h-4 w-4 text-brand-600" />
        Imprimir {etiqueta}
      </button>
      <button type="button" className="btn-secondary" onClick={descargar} title={`Descargar CSV ${meta.titulo}`}>
        <FileDown className="h-4 w-4 text-emerald-600" />
        Descargar CSV
      </button>
    </div>
  );
}
