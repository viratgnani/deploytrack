const { z } = require('zod');
const { ENVIRONMENTS, STATUSES } = require('../models/Deployment');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const register = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const serviceBody = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  repoUrl: z.string().trim().url().optional().or(z.literal('')),
  tier: z.enum(['critical', 'standard', 'experimental']).optional(),
});

const deploymentCreate = z.object({
  service: objectId,
  version: z.string().trim().min(1).max(40),
  environment: z.enum(ENVIRONMENTS),
  notes: z.string().trim().max(1000).optional(),
});

const deploymentStatus = z.object({
  status: z.enum(STATUSES),
  notes: z.string().trim().max(1000).optional(),
});

const deploymentQuery = z.object({
  service: objectId.optional(),
  environment: z.enum(ENVIRONMENTS).optional(),
  status: z.enum(STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParam = z.object({ id: objectId });

module.exports = { register, login, serviceBody, deploymentCreate, deploymentStatus, deploymentQuery, idParam };
