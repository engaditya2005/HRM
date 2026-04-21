import express from 'express';
import { CacheService } from "core/cache/cache.service";
import { UserController } from './user.controller';
import { UserValidationsHRM } from './user.validation';
import { verifyToken, authorizeRoles } from '../../middleware/jwtAuth.middleware';
import { validateRequest } from '../../middleware/auth.middleware';
import { z } from 'zod';

export function createUserRoutes(_cache: CacheService): express.Router {
  const router = express.Router();

  router.use(verifyToken);

// Create user
router.post(
  '/',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN'),
  validateRequest(UserValidationsHRM.createUserValidationSchema),
  UserController.createUser
);

// Get users
router.get(
  '/',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(UserValidationsHRM.paginationValidationSchema),
  UserController.getUserList
);

// Count users
router.get(
  '/count',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(
    z.object({
      query: z.object({
        role: z.string().optional(),
      }),
    })
  ),
  UserController.countUsers
);

// Get user by ID
router.get(
  '/:id',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().min(1, 'User ID is required'),
      }),
    })
  ),
  UserController.getUserById
);

//get user by id is the dkd

// Update user
router.put(
  '/:id',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().min(1, 'User ID is required'),
      }),
      body: UserValidationsHRM.updateUserProfileValidationSchema.shape.body,
    })
  ),
  UserController.updateUser
);

// Reset user password
router.put(
  '/:id/reset-password',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().min(1, 'User ID is required'),
      }),
      body: z
        .object({
          password: z.string().min(6, 'Password must be at least 6 characters').max(100),
          confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters').max(100),
        })
        .refine((data) => data.password === data.confirmPassword, { message: "Passwords don't match" }),
    })
  ),
  UserController.resetUserPassword
);

// Delete user
router.delete(
  '/:id',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().min(1, 'User ID is required'),
      }),
    })
  ),
  UserController.deleteUser
);

  return router;
}

