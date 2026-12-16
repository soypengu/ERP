import { createHash } from 'crypto';
import {
  DEMO_USERS,
  comparePassword,
  signToken,
} from '../../shared/authMiddleware';
import { db } from '../../shared/db';
import { UnauthorizedError } from '../../shared/errors';
import type { AuthUser, JwtPayload } from '../../shared/types';
import { AuthRepository } from '../../repositories/authRepository';
import { demoStore } from '../../repositories/demoStore';
import { audit } from '../../shared/auditTrail';

export interface LoginResult {
  token: string;
  user: {
    id: string;
    username: string;
    email: string;
    roles: string[];
    permissions: string[];
    nombre: string;
    modo: 'POSTGRES' | 'DEMO';
  };
}

export class AuthService {
  async login(username: string, password: string, ip?: string, userAgent?: string): Promise<LoginResult> {
    if (db.isDemoMode) {
      return this.loginDemo(username, password);
    }

    const repo = new AuthRepository(db.asQueryable());
    const user = await repo.findUserWithRoles(username);
    if (!user || user.estado !== 'ACTIVO') {
      throw new UnauthorizedError('Credenciales inválidas o usuario inactivo');
    }
    if (!comparePassword(password, user.password_hash)) {
      throw new UnauthorizedError('Credenciales inválidas');
    }

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      roles: user.roles,
      permissions: user.permissions,
      empleadoId: user.empleado_id,
    };
    const token = signToken(payload);
    await repo.updateLastLogin(user.id);
    await repo.createSession({
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
    });

    await audit(
      db.asQueryable(),
      {
        entidad: 'usuario',
        entidadId: user.id,
        accion: 'LOGIN',
        usuarioId: user.id,
        ipAddress: ip ?? null,
        userAgent: userAgent ?? null,
      },
    ).catch(() => undefined);

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        nombre: `${user.nombres ?? ''} ${user.apellidos ?? ''}`.trim() || user.username,
        modo: 'POSTGRES',
      },
    };
  }

  private loginDemo(username: string, password: string): LoginResult {
    const user = DEMO_USERS.find(
      (u) => u.username === username || u.email === username,
    );
    if (!user || user.password !== password) {
      throw new UnauthorizedError('Credenciales inválidas (modo demo)');
    }
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      roles: user.roles,
      permissions: user.permissions,
      empleadoId: user.empleadoId,
    };
    demoStore.auditoria.push({
      id: crypto.randomUUID(),
      entidad: 'usuario',
      entidadId: user.id,
      accion: 'LOGIN',
      usuarioId: user.id,
      fecha: new Date().toISOString(),
    });
    return {
      token: signToken(payload),
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        nombre: user.nombre,
        modo: 'DEMO',
      },
    };
  }

  me(user: AuthUser): AuthUser & { modo: string } {
    return {
      ...user,
      modo: db.isDemoMode ? 'DEMO' : 'POSTGRES',
    };
  }
}

export const authService = new AuthService();
