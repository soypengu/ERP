import { Router } from 'express';
import { authController } from './authController';
import { mastersController } from './mastersController';
import { inventoryController } from './inventoryController';
import { purchasesController } from './purchasesController';
import { salesController } from './salesController';
import { accountingController } from './accountingController';
import { hrController } from './hrController';
import { auditController, notificationsController, reportsController } from './reportsController';
import { securityController } from './securityController';

export const apiRouter = Router();

apiRouter.use('/auth', authController);
apiRouter.use('/masters', mastersController);
apiRouter.use('/inventory', inventoryController);
apiRouter.use('/purchases', purchasesController);
apiRouter.use('/sales', salesController);
apiRouter.use('/accounting', accountingController);
apiRouter.use('/hr', hrController);
apiRouter.use('/audit', auditController);
apiRouter.use('/notifications', notificationsController);
apiRouter.use('/reports', reportsController);
apiRouter.use('/security', securityController);
