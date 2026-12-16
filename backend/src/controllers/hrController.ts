import { Router, type NextFunction, type Request, type Response } from 'express';
import { hrService } from '../domain/services/hrService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const hrController = Router();

hrController.use(authenticate);

hrController.get('/departments', authorize('HR_READ'), async (_req, res, next) => {
  try {
    res.json(await hrService.listDepartamentos());
  } catch (err) {
    next(err);
  }
});

hrController.get('/employees', authorize('HR_READ'), async (_req, res, next) => {
  try {
    res.json(await hrService.listEmpleados());
  } catch (err) {
    next(err);
  }
});

hrController.post('/employees', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await hrService.createEmpleado({
        codigo: String(b.codigo ?? ''),
        numeroDocumento: String(b.numeroDocumento ?? ''),
        nombres: String(b.nombres ?? ''),
        apellidos: String(b.apellidos ?? ''),
        email: String(b.email ?? ''),
        telefono: b.telefono as string | undefined,
        fechaIngreso: String(b.fechaIngreso ?? new Date().toISOString().slice(0, 10)),
        fechaNacimiento: b.fechaNacimiento as string | undefined,
        departamentoId: b.departamentoId as string | undefined,
        puestoId: b.puestoId as string | undefined,
        salarioBase: b.salarioBase !== undefined ? Number(b.salarioBase) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

hrController.put('/employees/:id', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.json(
      await hrService.updateEmpleado(req.params.id, {
        nombres: b.nombres as string | undefined,
        apellidos: b.apellidos as string | undefined,
        email: b.email as string | undefined,
        telefono: b.telefono as string | undefined,
        departamentoId: b.departamentoId as string | undefined,
        puestoId: b.puestoId as string | undefined,
        salarioBase: b.salarioBase !== undefined ? Number(b.salarioBase) : undefined,
        estado: b.estado as string | undefined,
      }, req.user!),
    );
  } catch (err) {
    next(err);
  }
});

hrController.post('/attendance', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await hrService.marcarAsistencia({
        empleadoId: String(b.empleadoId ?? ''),
        fecha: String(b.fecha ?? new Date().toISOString().slice(0, 10)),
        horaEntrada: b.horaEntrada as string | undefined,
        horaSalida: b.horaSalida as string | undefined,
        estado: String(b.estado ?? 'PRESENTE'),
        observacion: b.observacion as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

hrController.get('/attendance', authorize('HR_READ'), async (req, res, next) => {
  try {
    res.json(await hrService.listAsistencias(req.query.fecha as string | undefined));
  } catch (err) {
    next(err);
  }
});

hrController.post('/vacations', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await hrService.createSolicitudVacaciones({
        empleadoId: String(b.empleadoId ?? ''),
        fechaInicio: String(b.fechaInicio ?? ''),
        fechaFin: String(b.fechaFin ?? ''),
        diasSolicitados: Number(b.diasSolicitados ?? 0),
        motivo: b.motivo as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

hrController.get('/vacations', authorize('HR_READ'), async (_req, res, next) => {
  try {
    res.json(await hrService.listarSolicitudes());
  } catch (err) {
    next(err);
  }
});

hrController.post('/vacations/:id/approve', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const estado = req.body?.estado === 'RECHAZADA' ? 'RECHAZADA' : 'APROBADA';
    res.json(await hrService.aprobarVacaciones(req.params.id, estado, req.user!));
  } catch (err) {
    next(err);
  }
});

/**
 * Nómina — valida RH-03: no duplicar empleado en la misma nómina.
 */
hrController.post('/payrolls', authorize('HR_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await hrService.createNomina(
        {
          codigo: String(b.codigo ?? ''),
          periodo: String(b.periodo ?? ''),
          tipo: b.tipo as string | undefined,
          fechaInicio: String(b.fechaInicio ?? ''),
          fechaFin: String(b.fechaFin ?? ''),
          detalles: (b.detalles as Array<{
            empleadoId: string;
            salarioBase: number;
            bonificaciones?: number;
            horasExtra?: number;
            descuentos?: number;
          }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

hrController.get('/payrolls', authorize('HR_READ'), async (_req, res, next) => {
  try {
    res.json(await hrService.listNominas());
  } catch (err) {
    next(err);
  }
});

hrController.get('/payrolls/:id/details', authorize('HR_READ'), async (req, res, next) => {
  try {
    res.json(await hrService.listDetallesNomina(req.params.id));
  } catch (err) {
    next(err);
  }
});

hrController.get('/budgets', authorize('HR_READ', 'REPORTS_READ'), async (_req, res, next) => {
  try {
    res.json(await hrService.presupuestoDepartamentos());
  } catch (err) {
    next(err);
  }
});
