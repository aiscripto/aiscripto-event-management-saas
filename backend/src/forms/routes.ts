import { Router, type Express, type Response } from 'express';
import { z } from 'zod';
import { createAuthGuards, type AuthenticatedRequest } from '../auth/middleware.ts';
import type { AuthRequestMeta, AuthService } from '../auth/service.ts';
import type { AppConfig } from '../config/config.ts';
import { ValidationError } from '../errors/app-error.ts';
import { asyncHandler } from '../middleware/error-handler.ts';
import { createTenantGuards, type TenantAuthenticatedRequest } from '../tenancy/middleware.ts';
import type { TenantService } from '../tenancy/service.ts';
import {
  createFormBodySchema,
  createFormFromTemplateBodySchema,
  createFormThemeBodySchema,
  createTemplateFromFormBodySchema,
  duplicateFormBodySchema,
  publishFormBodySchema,
  saveFormDraftBodySchema,
  saveFormLogicRulesBodySchema,
  submitPublicFormBodySchema,
  transitionFormStatusBodySchema,
  updateFormBodySchema,
  updateFormThemeBodySchema,
  uploadThemeAssetBodySchema,
  upsertFormAccessRuleBodySchema,
  upsertFormCollaboratorBodySchema,
  validateSubmissionPreviewBodySchema,
  verifyFormPasswordBodySchema,
} from './schemas.ts';
import type { FormService } from './service.ts';

const uuidParamSchema = z.string().uuid();

function parseBodyOrThrow<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        rule: issue.code,
        message: issue.message,
      })),
      'Invalid request payload.'
    );
  }
  return result.data;
}

function extractMeta(req: AuthenticatedRequest): AuthRequestMeta {
  return {
    ip: req.ip ?? req.socket.remoteAddress ?? undefined,
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    correlationId: req.correlationId,
  };
}

export function registerFormRoutes(
  app: Express,
  formService: FormService,
  tenantService: TenantService,
  authService: AuthService,
  config: AppConfig
): void {
  const authGuards = createAuthGuards(authService, {
    allowedOrigins: config.app.corsAllowedOrigins,
  });
  const tenantGuards = createTenantGuards(tenantService);
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const result = await formService.listForms(req.tenantContext!, {
        q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
        status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
        formKind: typeof req.query['formKind'] === 'string' ? req.query['formKind'] : undefined,
        eventId: typeof req.query['eventId'] === 'string' ? req.query['eventId'] : undefined,
        includeArchived: req.query['includeArchived'] === 'true',
        limit: req.query['limit'] ? Number(req.query['limit']) : 20,
        offset: req.query['offset'] ? Number(req.query['offset']) : 0,
      });
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createFormBodySchema, req.body);
      const bundle = await formService.createForm(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/templates',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const templates = await formService.listTemplates(req.tenantContext!, {
        q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
        category: typeof req.query['category'] === 'string' ? req.query['category'] : undefined,
      });
      res.status(200).json({
        data: { templates },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/from-template/:templateId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const templateId = String(req.params['templateId'] ?? '').trim();
      const input = parseBodyOrThrow(createFormFromTemplateBodySchema, req.body ?? {});
      const bundle = await formService.createFormFromTemplate(
        req.tenantContext!,
        templateId,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/templates/:templateId/duplicate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const templateId = String(req.params['templateId'] ?? '').trim();
      const template = await formService.duplicateTemplate(
        req.tenantContext!,
        templateId,
        extractMeta(req)
      );
      res.status(201).json({
        data: { template },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/templates/:templateId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const templateId = String(req.params['templateId'] ?? '').trim();
      const result = await formService.deleteTemplate(
        req.tenantContext!,
        templateId,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/themes',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const themes = await formService.listThemes(req.tenantContext!);
      res.status(200).json({
        data: { themes },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/themes',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createFormThemeBodySchema, req.body);
      const theme = await formService.createTheme(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: { theme },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/themes/assets',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(uploadThemeAssetBodySchema, req.body);
      const asset = await formService.uploadThemeAsset(req.tenantContext!, input);
      res.status(201).json({
        data: { asset },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/themes/:themeId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const tid = uuidParamSchema.safeParse(req.params['themeId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'themeId', rule: 'INVALID_UUID', message: 'Invalid theme UUID.' }]);
      }
      const patch = parseBodyOrThrow(updateFormThemeBodySchema, req.body);
      const theme = await formService.updateTheme(req.tenantContext!, tid.data, patch, extractMeta(req));
      res.status(200).json({
        data: { theme },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/themes/:themeId/duplicate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const rawId = String(req.params['themeId'] ?? '').trim();
      const theme = await formService.duplicateTheme(req.tenantContext!, rawId, extractMeta(req));
      res.status(201).json({
        data: { theme },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/themes/:themeId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const tid = uuidParamSchema.safeParse(req.params['themeId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'themeId', rule: 'INVALID_UUID', message: 'Invalid theme UUID.' }]);
      }
      const result = await formService.deleteTheme(req.tenantContext!, tid.data, extractMeta(req));
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:formId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const bundle = await formService.getFormById(req.tenantContext!, fid.data);
      res.status(200).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:formId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const patch = parseBodyOrThrow(updateFormBodySchema, req.body);
      const form = await formService.updateForm(req.tenantContext!, fid.data, patch, extractMeta(req));
      res.status(200).json({
        data: { form },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.put(
    '/:formId/draft',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const input = parseBodyOrThrow(saveFormDraftBodySchema, req.body);
      const bundle = await formService.saveDraftStructure(
        req.tenantContext!,
        fid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.put(
    '/:formId/logic',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid form UUID.' }]);
      }
      const input = parseBodyOrThrow(saveFormLogicRulesBodySchema, req.body);
      const result = await formService.saveLogicRules(
        req.tenantContext!,
        fid.data,
        input.rules,
        input.lockVersion,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/validate-preview',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid form UUID.' }]);
      }
      const input = parseBodyOrThrow(validateSubmissionPreviewBodySchema, req.body);
      const result = await formService.validateSubmissionPreview(
        req.tenantContext!,
        fid.data,
        input.answers
      );
      res.status(200).json({
        data: {
          valid: result.valid,
          errors: result.valid ? {} : result.errors,
          normalizedAnswers: result.valid ? result.normalizedAnswers : {},
          logic: {
            fieldVisibility: result.logic.fieldVisibility,
            fieldRequired: result.logic.fieldRequired,
            sectionVisibility: result.logic.sectionVisibility,
            skippedPages: Array.from(result.logic.skippedPages),
            navigateToPageKey: result.logic.navigateToPageKey,
            conditionalMessages: result.logic.conditionalMessages,
          },
        },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/save-as-template',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid form UUID.' }]);
      }
      const input = parseBodyOrThrow(createTemplateFromFormBodySchema, req.body);
      const template = await formService.createTemplateFromForm(
        req.tenantContext!,
        fid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { template },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/duplicate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid form UUID.' }]);
      }
      const input = parseBodyOrThrow(duplicateFormBodySchema, req.body ?? {});
      const bundle = await formService.duplicateForm(
        req.tenantContext!,
        fid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:formId/versions/compare',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      const fromId = uuidParamSchema.safeParse(req.query['from']);
      const toId = uuidParamSchema.safeParse(req.query['to']);
      if (!fid.success || !fromId.success || !toId.success) {
        throw new ValidationError([{ field: 'versions', rule: 'INVALID_UUID', message: 'Invalid form or version UUID.' }]);
      }
      const diff = await formService.compareVersions(
        req.tenantContext!,
        fid.data,
        fromId.data,
        toId.data
      );
      res.status(200).json({
        data: { diff },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/versions/:versionId/restore',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      const vid = uuidParamSchema.safeParse(req.params['versionId']);
      if (!fid.success || !vid.success) {
        throw new ValidationError([{ field: 'versionId', rule: 'INVALID_UUID', message: 'Invalid form or version UUID.' }]);
      }
      const bundle = await formService.restoreVersionAsDraft(
        req.tenantContext!,
        fid.data,
        vid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: bundle,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/publish',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'publish'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const input = parseBodyOrThrow(publishFormBodySchema, req.body ?? {});
      const result = await formService.publishForm(
        req.tenantContext!,
        fid.data,
        input.changeSummary,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:formId/versions',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const versions = await formService.listVersions(req.tenantContext!, fid.data);
      res.status(200).json({
        data: { versions },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:formId/versions/:versionId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      const vid = uuidParamSchema.safeParse(req.params['versionId']);
      if (!fid.success || !vid.success) {
        throw new ValidationError([{ field: 'versionId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const version = await formService.getVersionById(req.tenantContext!, fid.data, vid.data);
      res.status(200).json({
        data: { version },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:formId/status',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const input = parseBodyOrThrow(transitionFormStatusBodySchema, req.body);
      const form = await formService.transitionStatus(
        req.tenantContext!,
        fid.data,
        input.targetStatus,
        input.reason,
        extractMeta(req)
      );
      res.status(200).json({
        data: { form },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/:formId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const result = await formService.softDeleteForm(req.tenantContext!, fid.data, extractMeta(req));
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.put(
    '/:formId/access-rules',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'share'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const input = parseBodyOrThrow(upsertFormAccessRuleBodySchema, req.body);
      const accessRule = await formService.upsertAccessRule(
        req.tenantContext!,
        fid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { accessRule },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:formId/collaborators',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const collaborators = await formService.listCollaborators(req.tenantContext!, fid.data);
      res.status(200).json({
        data: { collaborators },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.put(
    '/:formId/collaborators',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'share'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'formId', rule: 'INVALID_UUID', message: 'Invalid formId.' }]);
      }
      const input = parseBodyOrThrow(upsertFormCollaboratorBodySchema, req.body);
      const collaborator = await formService.upsertCollaborator(
        req.tenantContext!,
        fid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { collaborator },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/:formId/collaborators/:userId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('form', 'share'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['formId']);
      const uid = uuidParamSchema.safeParse(req.params['userId']);
      if (!fid.success || !uid.success) {
        throw new ValidationError([{ field: 'userId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const result = await formService.removeCollaborator(
        req.tenantContext!,
        fid.data,
        uid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.use('/api/v1/tenants/current/forms', router);
}

export function registerPublicFormRoutes(
  app: Express,
  formService: FormService,
  authService?: AuthService,
  config?: AppConfig
): void {
  const router = Router();
  const optionalAuth =
    authService && config
      ? createAuthGuards(authService, { allowedOrigins: config.app.corsAllowedOrigins }).optionalAuth
      : (_req: AuthenticatedRequest, _res: Response, next: () => void) => next();

  router.get(
    '/assets/:tenantId/:fileId',
    asyncHandler(async (req, res: Response) => {
      const tenantId = String(req.params['tenantId'] ?? '').trim();
      const fileId = String(req.params['fileId'] ?? '').trim();
      const asset = await formService.downloadThemeAsset(tenantId, fileId);
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(asset.buffer);
    })
  );

  router.post(
    '/:orgSlug/:formSlug/verify-password',
    asyncHandler(async (req, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '').trim();
      const formSlug = String(req.params['formSlug'] ?? '').trim();
      const body = parseBodyOrThrow(verifyFormPasswordBodySchema, req.body);
      const result = await formService.verifyPublicFormPassword(
        orgSlug,
        formSlug,
        body.password,
        req.ip ?? req.socket.remoteAddress ?? undefined
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        data: result,
        meta: { correlationId: (req as AuthenticatedRequest).correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:orgSlug/:formSlug/submit',
    optionalAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '').trim();
      const formSlug = String(req.params['formSlug'] ?? '').trim();
      const body = parseBodyOrThrow(submitPublicFormBodySchema, req.body);
      const result = await formService.submitPublicForm(
        orgSlug,
        formSlug,
        body,
        req.auth?.userId,
        extractMeta(req)
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:orgSlug/:formSlug',
    optionalAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '').trim();
      const formSlug = String(req.params['formSlug'] ?? '').trim();
      const result = await formService.getPublicFormBySlug(orgSlug, formSlug, req.auth?.userId);
      res.setHeader(
        'Cache-Control',
        result.requiresPassword || result.form.accessMode !== 'PUBLIC'
          ? 'no-store'
          : 'public, max-age=60, stale-while-revalidate=120'
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );
  app.use('/api/v1/public/forms', router);
}
