import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAuth } from './AuthProvider';
import {
  descargarCsv,
  imprimirReporte,
  toCsv,
  type ExportColumn,
  type ExportMeta,
} from './report.service';
import { notify } from './notification.service';

/**
 * ReportExporter — botones CSV real + Vista imprimible/PDF
 * con encabezado corporativo TechSupply Solutions.
 */
export interface ReportExporterProps {
  titulo: string;
  columnas: ExportColumn[];
  filas: Array<Record<string, unknown>>;
  filtros?: string[];
  nombreArchivo?: string;
  className?: string;
}

export function ReportExporter({
  titulo,
  columnas,
  filas,
  filtros = [],
  nombreArchivo,
  className,
}: ReportExporterProps) {
  const { session } = useAuth();

  const meta: ExportMeta = {
    titulo,
    empresa: 'TechSupply Solutions',
    filtros,
    generadoPor: session?.nombreCompleto ?? session?.nombreAcceso ?? 'Sistema',
    fecha: new Date().toLocaleString('es-ES'),
  };

  function exportarCsv() {
    const csv = toCsv(columnas, filas, meta);
    const nombre =
      nombreArchivo ??
      `${titulo.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    descargarCsv(nombre, csv);
    notify.exito('CSV generado', `Se descargó ${nombre} (${filas.length} filas)`, 'Reportería');
  }

  function exportarPdf() {
    imprimirReporte(columnas, filas, meta);
    notify.info('Vista imprimible', 'Use el diálogo de impresión para guardar como PDF', 'Reportería');
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ''}`}>
      <button type="button" className="btn-secondary" onClick={exportarCsv} title="Exportar CSV">
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
        CSV
      </button>
      <button type="button" className="btn-secondary" onClick={exportarPdf} title="Vista imprimible / PDF">
        <Printer className="h-4 w-4 text-brand-600" />
        Imprimir / PDF
      </button>
      <span className="text-xs text-slate-400 inline-flex items-center gap-1">
        <Download className="h-3 w-3" />
        {filas.length} filas
      </span>
    </div>
  );
}
