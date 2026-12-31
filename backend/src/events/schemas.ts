import { z } from 'zod';
import {
  EVENT_FORMATS,
  EVENT_MEDIA_KINDS,
  EVENT_REGISTRATION_STATUSES,
  EVENT_TYPES,
  EVENT_VISIBILITIES,
  isValidIanaTimezone,
} from './constants.ts';

const safeHttpsUrl = z
  .string()
  .trim()
  .url()
  .max(512)
  .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://');

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code like #2563EB');

export const eventBrandingSchema = z
  .object({
    logoFileId: z.string().uuid().nullable().optional(),
    accentColor: hexColor.nullable().optional(),
    bannerAlt: z.string().trim().max(200).nullable().optional(),
    galleryFileIds: z.array(z.string().uuid()).max(12).optional(),
  })
  .strict();

export const eventOrganizerMetaSchema = z
  .object({
    organizerName: z.string().trim().min(1).max(160).nullable().optional(),
    contactEmail: z.string().trim().email().max(255).nullable().optional(),
    websiteUrl: safeHttpsUrl.nullable().optional(),
    socialLinks: z
      .object({
        linkedin: safeHttpsUrl.nullable().optional(),
        x: safeHttpsUrl.nullable().optional(),
        instagram: safeHttpsUrl.nullable().optional(),
        youtube: safeHttpsUrl.nullable().optional(),
      })
      .strict()
      .optional(),
    customMetadata: z.record(z.string().max(64), z.string().max(256)).optional(),
  })
  .strict();

export const eventLocationDetailsSchema = z
  .object({
    venueName: z.string().trim().max(160).nullable().optional(),
    addressLine1: z.string().trim().max(200).nullable().optional(),
    addressLine2: z.string().trim().max(200).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    stateRegion: z.string().trim().max(100).nullable().optional(),
    postalCode: z.string().trim().max(32).nullable().optional(),
    country: z.string().trim().max(80).nullable().optional(),
    roomDetails: z.string().trim().max(200).nullable().optional(),
    virtualDescription: z.string().trim().max(1000).nullable().optional(),
    virtualPlatform: z.string().trim().max(80).nullable().optional(),
    privateAccessNotes: z.string().trim().max(500).nullable().optional(),
    inPersonCapacity: z.number().int().min(1).max(1_000_000).nullable().optional(),
    virtualCapacity: z.number().int().min(1).max(1_000_000).nullable().optional(),
  })
  .strict();

const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidIanaTimezone, 'Must be a valid IANA timezone (e.g. America/New_York, UTC).');

export const createEventBodySchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    subtitle: z.string().trim().max(300).nullable().optional(),
    slug: z.string().trim().min(3).max(63).optional(),
    eventType: z.enum(EVENT_TYPES).default('CONFERENCE'),
    eventFormat: z.enum(EVENT_FORMATS).default('IN_PERSON'),
    summary: z.string().trim().min(5).max(500),
    descriptionHtml: z.string().trim().max(30_000).nullable().optional(),
    categoryIds: z.array(z.string().uuid()).max(5).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    timezone: timezoneSchema.default('UTC'),
    visibility: z.enum(EVENT_VISIBILITIES).default('PUBLIC'),
    registrationStatus: z.enum(EVENT_REGISTRATION_STATUSES).default('NOT_OPEN'),
    regOpenAt: z.string().datetime({ offset: true }).nullable().optional(),
    regCloseAt: z.string().datetime({ offset: true }).nullable().optional(),
    capacity: z.number().int().min(0).max(5_000_000).nullable().optional(),
    venueId: z.string().uuid().nullable().optional(),
    virtualJoinUrl: safeHttpsUrl.nullable().optional(),
    bannerFileId: z.string().uuid().nullable().optional(),
    branding: eventBrandingSchema.optional(),
    organizerMeta: eventOrganizerMetaSchema.optional(),
    locationDetails: eventLocationDetailsSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const start = new Date(data.startAt).getTime();
    const end = new Date(data.endAt).getTime();
    if (!(end > start)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'End date and time must be strictly after start date and time.',
      });
    }
    if (data.regOpenAt && data.regCloseAt) {
      if (!(new Date(data.regCloseAt).getTime() > new Date(data.regOpenAt).getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['regCloseAt'],
          message: 'Registration close date must be after registration open date.',
        });
      }
    }
  });

export const updateEventBodySchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    subtitle: z.string().trim().max(300).nullable().optional(),
    slug: z.string().trim().min(3).max(63).optional(),
    eventType: z.enum(EVENT_TYPES).optional(),
    eventFormat: z.enum(EVENT_FORMATS).optional(),
    summary: z.string().trim().min(5).max(500).optional(),
    descriptionHtml: z.string().trim().max(30_000).nullable().optional(),
    categoryIds: z.array(z.string().uuid()).max(5).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    startAt: z.string().datetime({ offset: true }).optional(),
    endAt: z.string().datetime({ offset: true }).optional(),
    timezone: timezoneSchema.optional(),
    visibility: z.enum(EVENT_VISIBILITIES).optional(),
    registrationStatus: z.enum(EVENT_REGISTRATION_STATUSES).optional(),
    regOpenAt: z.string().datetime({ offset: true }).nullable().optional(),
    regCloseAt: z.string().datetime({ offset: true }).nullable().optional(),
    capacity: z.number().int().min(0).max(5_000_000).nullable().optional(),
    venueId: z.string().uuid().nullable().optional(),
    virtualJoinUrl: safeHttpsUrl.nullable().optional(),
    bannerFileId: z.string().uuid().nullable().optional(),
    branding: eventBrandingSchema.optional(),
    organizerMeta: eventOrganizerMetaSchema.optional(),
    locationDetails: eventLocationDetailsSchema.optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const eventReasonBodySchema = z
  .object({
    reason: z.string().trim().min(3).max(512).optional(),
  })
  .strict();

export const createEventCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z.string().trim().min(2).max(63).optional(),
    colorHex: hexColor.nullable().optional(),
    icon: z.string().trim().max(48).nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const uploadEventMediaBodySchema = z
  .object({
    kind: z.enum(EVENT_MEDIA_KINDS).default('BANNER'),
    eventId: z.string().uuid().nullable().optional(),
    filename: z.string().trim().min(1).max(200),
    contentType: z.string().trim().min(3).max(128),
    dataBase64: z.string().min(16).max(7_200_000),
  })
  .strict();

export const publishEventBodySchema = z
  .object({
    reason: z.string().trim().min(3).max(512).optional(),
    openRegistration: z.boolean().optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const schedulePublishBodySchema = z
  .object({
    scheduledPublishAt: z.string().datetime({ offset: true }),
    reason: z.string().trim().min(3).max(512).optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const unpublishEventBodySchema = z
  .object({
    reason: z.string().trim().min(3).max(512).optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const cancelEventBodySchema = z
  .object({
    reason: z.string().trim().min(5).max(512),
    confirmCancellation: z.literal(true),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const transitionEventStatusBodySchema = z
  .object({
    targetStatus: z.enum(['ONGOING', 'COMPLETED', 'ARCHIVED', 'DRAFT']),
    reason: z.string().trim().min(3).max(512).optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const updateRegistrationStatusBodySchema = z
  .object({
    registrationStatus: z.enum(EVENT_REGISTRATION_STATUSES),
    reason: z.string().trim().min(3).max(512).optional(),
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventBodySchema>;
export type UpdateEventInput = z.infer<typeof updateEventBodySchema>;
export type CreateEventCategoryInput = z.infer<typeof createEventCategoryBodySchema>;
export type UploadEventMediaInput = z.infer<typeof uploadEventMediaBodySchema>;
export type PublishEventInput = z.infer<typeof publishEventBodySchema>;
export type SchedulePublishInput = z.infer<typeof schedulePublishBodySchema>;
export type UnpublishEventInput = z.infer<typeof unpublishEventBodySchema>;
export type CancelEventInput = z.infer<typeof cancelEventBodySchema>;
export type TransitionEventStatusInput = z.infer<typeof transitionEventStatusBodySchema>;
export type UpdateRegistrationStatusInput = z.infer<typeof updateRegistrationStatusBodySchema>;
