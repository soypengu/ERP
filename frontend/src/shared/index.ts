/** Barrel de componentes reutilizables — Fase 2 (7 contratos). */
export { AuthProvider, useAuth } from './AuthProvider';
export { AuthGuard } from './AuthGuard';
export { LoginScreen } from './LoginScreen';
export { AdvancedSearchTable } from './AdvancedSearchTable';
export type { ColumnaTabla, AdvancedSearchTableProps } from './AdvancedSearchTable';
export { ReportExporter } from './ReportExporter';
export { DocumentActions } from './DocumentActions';
export type { DocumentActionsProps } from './DocumentActions';
export {
  toCsv,
  descargarCsv,
  imprimirReporte,
  imprimirDocumento,
  construirHtmlImprimible,
  construirDocumentoHtml,
  descargarDocumentoCsv,
} from './report.service';
export type { ExportColumn, ExportMeta, DocumentoMeta, DocumentoFila } from './report.service';
export { AuditTrailModal } from './AuditTrailModal';
export { AuditLoggerService } from './AuditLoggerService';
export { NotificationCenter } from './NotificationCenter';
export {
  notify,
  agregarNotificacion,
  marcarComoLeida,
  marcarTodasLeidas,
  contarNoLeidas,
  subscribeNotificaciones,
  subscribeToasts,
} from './notification.service';
export { ValidationEngine, validarCampos, validarObjeto } from './ValidationEngine';
export type { ReglaCampo, CampoValidable } from './ValidationEngine';
export { GenericCrudView, InputFactory } from './GenericCrudView';
export type { GenericCrudViewProps } from './GenericCrudView';
