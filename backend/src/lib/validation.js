import { z } from 'zod';
import { HttpError } from './errors.js';

export const TASK_STATUSES = ['backlog', 'in_progress', 'review', 'done'];
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const PROJECT_STATUSES = ['active', 'archived'];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;
const PROJECT_KEY_REGEX = /^[A-Z0-9]{2,6}$/;

export const uuidSchema = z.string().regex(UUID_REGEX, 'Must be a valid UUID');
export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export function isValidDateString(value) {
  if (!DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export const dueDateSchema = z
  .string()
  .regex(DATE_REGEX, 'Use YYYY-MM-DD format')
  .refine(isValidDateString, 'Invalid calendar date');

const titleSchema = z
  .string()
  .trim()
  .min(3, 'Title must be at least 3 characters')
  .max(160, 'Title must be 160 characters or fewer');

const descriptionSchema = z
  .string()
  .trim()
  .max(4000, 'Description must be 4000 characters or fewer');

const tagsSchema = z
  .array(z.string().trim().min(1, 'Tags cannot be empty').max(24, 'Tags must be 24 characters or fewer'))
  .max(8, 'Use at most 8 tags')
  .transform((tags) => {
    const seen = new Set();
    const result = [];
    for (const tag of tags) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(tag);
      }
    }
    return result;
  });

export const createTaskSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional(),
    projectId: uuidSchema,
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    assigneeId: uuidSchema.nullable().optional(),
    dueDate: dueDateSchema.nullable().optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    projectId: uuidSchema.optional(),
    status: taskStatusSchema.optional(),
    priority: taskPrioritySchema.optional(),
    assigneeId: uuidSchema.nullable().optional(),
    dueDate: dueDateSchema.nullable().optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

const projectNameSchema = z
  .string()
  .trim()
  .min(2, 'Project name must be at least 2 characters')
  .max(80, 'Project name must be 80 characters or fewer');

const projectKeySchema = z
  .string()
  .trim()
  .min(2, 'Key must be at least 2 characters')
  .max(6, 'Key must be 6 characters or fewer')
  .transform((value) => value.toUpperCase())
  .refine((value) => PROJECT_KEY_REGEX.test(value), 'Key may contain only letters and numbers');

const projectDescriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must be 500 characters or fewer');

const projectColorSchema = z.string().regex(HEX_COLOR_REGEX, 'Color must be a hex value like #b8f24a');

export const createProjectSchema = z
  .object({
    name: projectNameSchema,
    key: projectKeySchema,
    description: projectDescriptionSchema.optional(),
    color: projectColorSchema.optional(),
    status: projectStatusSchema.optional(),
  })
  .strict();

export const updateProjectSchema = z
  .object({
    name: projectNameSchema.optional(),
    key: projectKeySchema.optional(),
    description: projectDescriptionSchema.optional(),
    color: projectColorSchema.optional(),
    status: projectStatusSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const createCommentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(1000, 'Comment must be 1000 characters or fewer'),
  })
  .strict();

export function parseBody(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.length ? issue.path.join('.') : '(body)',
      message: issue.message,
    }));
    throw new HttpError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  return result.data;
}

export function parseUuidParam(value, label = 'id') {
  const result = uuidSchema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} must be a valid UUID`, [
      { path: label, message: 'Must be a valid UUID' },
    ]);
  }
  return result.data;
}

export function parseLimit(value, { fallback = 40, max = 100 } = {}) {
  if (value === undefined || value === '') return fallback;
  const number = Number.parseInt(String(value), 10);
  if (!Number.isFinite(number) || number < 1) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'limit must be a positive integer');
  }
  return Math.min(number, max);
}
