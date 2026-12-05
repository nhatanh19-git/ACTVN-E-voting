import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.controller.js';
import type { UsersService } from './users.service.js';
import {
  listUsersQuerySchema,
  type CreateUserInput,
  type UpdateUserInput,
} from './users.validation.js';

export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  list = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = listUsersQuerySchema.parse(req.query);
      const users = await this.usersService.listUsers(query);
      res.status(200).json({ data: users });
    } catch (err) {
      next(err);
    }
  };

  getById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = await this.usersService.getUserById(req.params.id);
      res.status(200).json({ data: user });
    } catch (err) {
      next(err);
    }
  };

  create = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const created = await this.usersService.createUser(
        req.body as CreateUserInput,
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  };

  update = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.usersService.updateUser(
        req.params.id,
        req.body as UpdateUserInput,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  lock = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.usersService.lockUser(
        req.authUser!.id,
        req.params.id,
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  unlock = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.usersService.unlockUser(req.params.id);
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  };
}
