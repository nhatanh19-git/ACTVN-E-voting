import { Router } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { validateBody } from '../../core/validate.js';
import { requireRole } from '../access/access.routes.js';
import { requireAuth } from '../auth/auth.routes.js';
import { UsersController } from './users.controller.js';
import { PrismaUsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';
import { createUserSchema, updateUserSchema } from './users.validation.js';

const usersRepository = new PrismaUsersRepository();
export const usersService = new UsersService(usersRepository);
const usersController = new UsersController(usersService);

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole(['SYSTEM_ADMIN']));

usersRouter.get('/', usersController.list);
usersRouter.get('/:id', usersController.getById);
usersRouter.post(
  '/',
  csrfProtection,
  validateBody(createUserSchema),
  usersController.create,
);
usersRouter.patch(
  '/:id',
  csrfProtection,
  validateBody(updateUserSchema),
  usersController.update,
);
usersRouter.post('/:id/lock', csrfProtection, usersController.lock);
usersRouter.post('/:id/unlock', csrfProtection, usersController.unlock);
