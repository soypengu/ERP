import { Router, type NextFunction, type Request, type Response } from 'express';
import { authService } from '../domain/services/authService';
import { authenticate } from '../shared/authMiddleware';

export const authController = Router();

authController.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password } = req.body as { username?: string; password?: string };
    if (!username || !password) {
      res.status(400).json({ error: 'username y password son obligatorios' });
      return;
    }
    const result = await authService.login(
      username,
      password,
      req.ip,
      req.headers['user-agent'],
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authController.get('/me', authenticate, (req: Request, res: Response) => {
  res.json(authService.me(req.user!));
});
