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

const venueAddressSchema = z
  .object({
    street1: z.string().trim().max(200).optional(),
    street2: z.string().trim().max(200).optional(),
    city: z.string().trim().max(100).optional(),
    stateRegion: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(32).optional(),
    country: z.string().trim().max(80).optional(),
    instructions: z.string().trim().max(1000).optional(),
  })
  .strict();

const venueContactSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().email().max(255).optional(),
    phone: z.string().trim().max(40).optional(),
    websiteUrl: safeHttpsUrl.optional(),
  })
  .strict();

const virtualPlatformMetaSchema = z
  .object({
    platformName: z.string().trim().max(80).optional(),
    meetingUrl: safeHttpsUrl.optional(),
    accessInstructions: z.string().trim().max(1000).optional(),
    publicVisibility: z.enum(['PUBLIC', 'REGISTERED_ONLY', 'HIDDEN']).optional(),
  })
  .strict();

export const createVenueBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(2).max(63).optional(),
    venueType: z.enum(['PHYSICAL', 'VIRTUAL', 'HYBRID']).default('PHYSICAL'),
    description: z.string().trim().max(2000).nullable().optional(),
    address: venueAddressSchema.optional(),
    contact: venueContactSchema.optional(),
    timezone: timezoneSchema.default('UTC'),
    maxCapacity: z.number().int().min(0).max(5_000_000).nullable().optional(),
    imageFileId: z.string().uuid().nullable().optional(),
    accessibilityNotes: z.string().trim().max(2000).nullable().optional(),
    virtualPlatformMeta: virtualPlatformMetaSchema.optional(),
    privateAccessSecret: z.string().trim().max(512).nullable().optional(),
  })
  .strict();

export const updateVenueBodySchema = createVenueBodySchema.partial().strict();

export const createVenueRoomBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    code: z.string().trim().max(32).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    floor: z.string().trim().max(40).nullable().optional(),
    capacity: z.number().int().min(0).max(1_000_000).nullable().optional(),
    roomType: z.string().trim().min(2).max(32).optional(),
    status: z.enum(['ACTIVE', 'MAINTENANCE']).optional(),
    accessibilityNotes: z.string().trim().max(1000).nullable().optional(),
    amenities: z.record(z.string().max(64), z.union([z.boolean(), z.string().max(128), z.number()])).optional(),
  })
  .strict();

export const updateVenueRoomBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    code: z.string().trim().max(32).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    floor: z.string().trim().max(40).nullable().optional(),
    capacity: z.number().int().min(0).max(1_000_000).nullable().optional(),
    roomType: z.string().trim().min(2).max(32).optional(),
    status: z.enum(['ACTIVE', 'MAINTENANCE', 'ARCHIVED']).optional(),
    accessibilityNotes: z.string().trim().max(1000).nullable().optional(),
    amenities: z.record(z.string().max(64), z.union([z.boolean(), z.string().max(128), z.number()])).optional(),
  })
  .strict();

export const createSessionBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(5000).nullable().optional(),
    sessionType: z.string().trim().min(2).max(24).optional(),
    status: z.enum(['DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    trackId: z.string().uuid().nullable().optional(),
    venueId: z.string().uuid().nullable().optional(),
    roomId: z.string().uuid().nullable().optional(),
    roomName: z.string().trim().max(120).nullable().optional(),
    virtualUrl: safeHttpsUrl.nullable().optional(),
    privateAccessSecret: z.string().trim().max(512).nullable().optional(),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    capacity: z.number().int().min(0).max(1_000_000).nullable().optional(),
    registrationRequired: z.boolean().optional(),
    allowWaitlist: z.boolean().optional(),
    allowConflictOverride: z.boolean().optional(),
  })
  .strict();

export const updateSessionBodySchema = createSessionBodySchema.partial().strict();

export const createTrackBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().min(2).max(63).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    colorHex: hexColor.nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const updateTrackBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    colorHex: hexColor.nullable().optional(),
    status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

const speakerSocialLinksSchema = z
  .object({
    linkedin: safeHttpsUrl.nullable().optional(),
    x: safeHttpsUrl.nullable().optional(),
    github: safeHttpsUrl.nullable().optional(),
    youtube: safeHttpsUrl.nullable().optional(),
  })
  .strict();

export const createSpeakerProfileBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    title: z.string().trim().max(140).nullable().optional(),
    organization: z.string().trim().max(160).nullable().optional(),
    bio: z.string().trim().max(5000).nullable().optional(),
    websiteUrl: safeHttpsUrl.nullable().optional(),
    photoFileId: z.string().uuid().nullable().optional(),
    socialLinks: speakerSocialLinksSchema.optional(),
    expertiseTags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    privateEmail: z.string().trim().email().max(255).nullable().optional(),
    privateNotes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const updateSpeakerProfileBodySchema = createSpeakerProfileBodySchema
  .extend({ status: z.enum(['ACTIVE', 'ARCHIVED']).optional() })
  .partial()
  .strict();

export const addEventSpeakerBodySchema = z
  .object({
    speakerProfileId: z.string().uuid().nullable().optional(),
    fullName: z.string().trim().min(2).max(160).optional(),
    title: z.string().trim().max(140).nullable().optional(),
    organization: z.string().trim().max(160).nullable().optional(),
    bio: z.string().trim().max(5000).nullable().optional(),
    websiteUrl: safeHttpsUrl.nullable().optional(),
    photoFileId: z.string().uuid().nullable().optional(),
    socialLinks: speakerSocialLinksSchema.optional(),
    expertiseTags: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    privateNotes: z.string().trim().max(2000).nullable().optional(),
    isFeatured: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const updateEventSpeakerBodySchema = z
  .object({
    fullName: z.string().trim().min(2).max(160).optional(),
    title: z.string().trim().max(140).nullable().optional(),
    organization: z.string().trim().max(160).nullable().optional(),
    bio: z.string().trim().max(5000).nullable().optional(),
    websiteUrl: safeHttpsUrl.nullable().optional(),
    isFeatured: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    privateNotes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const setSessionSpeakersBodySchema = z
  .object({
    speakers: z
      .array(
        z
          .object({
            speakerId: z.string().uuid(),
            speakerRole: z.enum(['KEYNOTE', 'SPEAKER', 'MODERATOR', 'PANELIST', 'HOST']).optional(),
            sortOrder: z.number().int().min(0).max(100).optional(),
          })
          .strict()
      )
      .max(20),
  })
  .strict();

const registrationFieldConfigSchema = z
  .object({
    key: z.string().trim().min(1).max(64),
    label: z.string().trim().min(1).max(100),
    enabled: z.boolean(),
    required: z.boolean(),
  })
  .strict();

export const updateRegistrationConfigBodySchema = z
  .object({
    enabled: z.boolean().optional(),
    regOpenAt: z.string().datetime({ offset: true }).nullable().optional(),
    regCloseAt: z.string().datetime({ offset: true }).nullable().optional(),
    registrationFormId: z.string().uuid().nullable().optional(),
    timezone: timezoneSchema.optional(),
    mode: z.enum(['OPEN', 'INVITE_ONLY', 'APPROVAL_REQUIRED']).optional(),
    visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).optional(),
    instructions: z.string().trim().max(3000).nullable().optional(),
    confirmationMessage: z.string().trim().max(2000).nullable().optional(),
    organizerContactEmail: z.string().trim().email().max(255).nullable().optional(),
    requireApproval: z.boolean().optional(),
    allowWaitlist: z.boolean().optional(),
    maxRegistrations: z.number().int().min(1).max(5_000_000).nullable().optional(),
    maxPerOrder: z.number().int().min(1).max(100).optional(),
    duplicateEmailPolicy: z.enum(['BLOCK', 'ALLOW_MULTIPLE', 'UPDATE_EXISTING']).optional(),
    minimumAge: z.number().int().min(13).max(120).nullable().optional(),
    allowedEmailDomains: z.array(z.string().trim().min(3).max(120)).max(50).optional(),
    consentRequired: z.boolean().optional(),
    consentText: z.string().trim().max(2000).nullable().optional(),
    termsUrl: safeHttpsUrl.nullable().optional(),
    privacyUrl: safeHttpsUrl.nullable().optional(),
    cancellationPolicy: z.string().trim().max(2000).nullable().optional(),
    defaultFields: z.array(registrationFieldConfigSchema).max(30).optional(),
  })
  .strict();

const REG_CAT_TYPES = [
  'GENERAL_ADMISSION',
  'VIP',
  'SPEAKER',
  'SPONSOR',
  'EXHIBITOR',
  'STAFF',
  'VOLUNTEER',
  'MEDIA',
  'INVITE_ONLY',
  'CUSTOM',
] as const;

export const createRegistrationCategoryBodySchema = z
  .object({
    code: z.string().trim().min(2).max(63).optional(),
    categoryType: z.enum(REG_CAT_TYPES).default('GENERAL_ADMISSION'),
    label: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000).nullable().optional(),
    visibility: z.enum(['PUBLIC', 'UNLISTED', 'PRIVATE']).optional(),
    isActive: z.boolean().optional(),
    requiresApproval: z.boolean().optional(),
    inviteOnly: z.boolean().optional(),
    maxQuantity: z.number().int().min(0).max(1_000_000).nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    restrictions: z.record(z.string().max(64), z.union([z.string().max(200), z.boolean(), z.number()])).optional(),
  })
  .strict();

export const updateRegistrationCategoryBodySchema = createRegistrationCategoryBodySchema
  .omit({ code: true })
  .partial()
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

export const updateEventCapacityBodySchema = z
  .object({
    capacity: z.number().int().min(0).max(5_000_000).nullable(),
    reservedDelta: z.number().int().min(-1_000_000).max(1_000_000).optional(),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

export const updateCategoryCapacityBodySchema = z
  .object({
    maxQuantity: z.number().int().min(0).max(5_000_000).nullable(),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

export const updateSessionCapacityBodySchema = z
  .object({
    capacity: z.number().int().min(0).max(1_000_000).nullable(),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

export const allocateCapacityBodySchema = z
  .object({
    idempotencyKey: z.string().trim().min(4).max(160),
    quantity: z.number().int().min(1).max(10_000),
    allocationType: z.enum(['RESERVED', 'OCCUPIED']).default('OCCUPIED'),
    categoryId: z.string().uuid().nullable().optional(),
    sessionId: z.string().uuid().nullable().optional(),
    reason: z.string().trim().max(512).optional(),
  })
  .strict();

export const releaseCapacityBodySchema = z
  .object({
    reason: z.string().trim().min(3).max(512).optional(),
  })
  .strict();

export const joinWaitlistBodySchema = z
  .object({
    email: z.string().trim().email().max(255),
    fullName: z.string().trim().min(2).max(160),
    quantityRequested: z.number().int().min(1).max(20).optional(),
    categoryId: z.string().uuid().nullable().optional(),
    sessionId: z.string().uuid().nullable().optional(),
    notes: z.string().trim().max(512).nullable().optional(),
  })
  .strict();

export const updateWaitlistStatusBodySchema = z
  .object({
    status: z.enum(['WAITING', 'OFFERED', 'ACCEPTED', 'EXPIRED', 'REMOVED', 'DECLINED']),
    offerExpiryHours: z.number().int().min(1).max(720).optional(),
    notes: z.string().trim().max(512).nullable().optional(),
  })
  .strict();

export const updatePublicPageConfigBodySchema = z
  .object({
    accentColor: hexColor.optional(),
    backgroundStyle: z.enum(['light', 'slate', 'warm']).optional(),
    fontPair: z.enum(['modern', 'editorial', 'mono']).optional(),
    buttonStyle: z.enum(['solid', 'outline', 'pill']).optional(),
    ctaLabel: z.string().trim().min(2).max(60).optional(),
    showHero: z.boolean().optional(),
    showAbout: z.boolean().optional(),
    showSchedule: z.boolean().optional(),
    showSpeakers: z.boolean().optional(),
    showVenue: z.boolean().optional(),
    showSponsors: z.boolean().optional(),
    showRegistrationCta: z.boolean().optional(),
    showFooter: z.boolean().optional(),
    footerText: z.string().trim().max(300).nullable().optional(),
    sponsors: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(120),
            tier: z.string().trim().min(1).max(40),
            websiteUrl: safeHttpsUrl.nullable().optional(),
          })
          .strict()
      )
      .max(24)
      .optional(),
  })
  .strict();

export const bulkArchiveEventsBodySchema = z
  .object({
    eventIds: z.array(z.string().uuid()).min(1).max(100),
    reason: z.string().trim().max(512).optional(),
  })
  .strict();

export const bulkAssignCategoryBodySchema = z
  .object({
    eventIds: z.array(z.string().uuid()).min(1).max(100),
    categoryId: z.string().uuid(),
  })
  .strict();

export const exportEventsBodySchema = z
  .object({
    eventIds: z.array(z.string().uuid()).max(500).optional(),
  })
  .strict();
