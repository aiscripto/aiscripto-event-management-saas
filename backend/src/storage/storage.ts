import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AppConfig } from '../config/config.ts';
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
  UnsupportedFileError,
} from '../errors/app-error.ts';

export type StorageVisibility = 'quarantine' | 'private' | 'public';

export interface StoredObjectMetadata {
  readonly objectKey: string;
  readonly tenantId: string;
  readonly visibility: StorageVisibility;
  readonly originalFilename: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly createdAt: string;
}

export interface UploadObjectInput {
  tenantId: string;
  module: string;
  visibility?: StorageVisibility;
  originalFilename: string;
  contentType: string;
  data: Buffer;
}

export interface SignedDownloadResult {
  url: string;
  expiresAt: string;
}

export interface ObjectStoragePort {
  readonly providerName: string;
  upload(input: UploadObjectInput): Promise<StoredObjectMetadata>;
  download(
    tenantId: string,
    objectKey: string
  ): Promise<{ metadata: StoredObjectMetadata; data: Buffer }>;
  getMetadata(tenantId: string, objectKey: string): Promise<StoredObjectMetadata>;
  delete(tenantId: string, objectKey: string): Promise<void>;
  createSignedDownloadUrl(
    tenantId: string,
    objectKey: string,
    ttlSeconds?: number
  ): Promise<SignedDownloadResult>;
}

const SAFE_SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;
const DEFAULT_ALLOWED_CONTENT_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export function sanitizeFilename(rawName: string): string {
  const base = path
    .basename(rawName)
    .replace(/[^\w.\- ]+/g, '_')
    .trim();
  if (!base || base === '.' || base === '..') {
    return 'unnamed-file';
  }
  return base.slice(0, 128);
}

export function buildTenantObjectKey(tenantId: string, moduleName: string): string {
  if (!SAFE_SEGMENT.test(tenantId)) {
    throw new BadRequestError('Invalid tenant identifier for object storage key.');
  }
  if (!SAFE_SEGMENT.test(moduleName)) {
    throw new BadRequestError('Invalid module identifier for object storage key.');
  }
  const year = new Date().getUTCFullYear();
  return `tenants/${tenantId}/${moduleName}/${year}/${crypto.randomUUID()}`;
}

export function validateTenantObjectKey(tenantId: string, objectKey: string): void {
  if (!SAFE_SEGMENT.test(tenantId)) {
    throw new BadRequestError('Invalid tenant identifier.');
  }
  if (
    !objectKey ||
    objectKey.includes('..') ||
    objectKey.includes('\0') ||
    objectKey.includes('\\') ||
    objectKey.startsWith('/')
  ) {
    throw new BadRequestError('Invalid object storage key.');
  }
  const expectedPrefix = `tenants/${tenantId}/`;
  if (!objectKey.startsWith(expectedPrefix)) {
    // Conceal existence of foreign-tenant keys with 404.
    throw new NotFoundError('Requested file was not found.');
  }
}

function resolveConfinedPath(baseDir: string, relativeKey: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativeKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new BadRequestError('Object path escapes storage boundary.');
  }
  return resolvedTarget;
}

/**
 * Private local filesystem adapter strictly for development & isolated testing.
 * Files are never served directly via public static URLs.
 */
export class LocalFilesystemStorageAdapter implements ObjectStoragePort {
  public readonly providerName = 'local';
  private readonly baseDir: string;
  private readonly maxUploadBytes: number;
  private readonly allowedContentTypes: ReadonlySet<string>;
  private readonly signingKey: Buffer;

  constructor(options: {
    baseDir: string;
    maxUploadBytes: number;
    allowedContentTypes?: ReadonlySet<string>;
    signingKey?: string;
  }) {
    this.baseDir = path.resolve(options.baseDir);
    this.maxUploadBytes = options.maxUploadBytes;
    this.allowedContentTypes = options.allowedContentTypes ?? DEFAULT_ALLOWED_CONTENT_TYPES;
    this.signingKey = options.signingKey
      ? Buffer.from(options.signingKey, 'utf8')
      : crypto.randomBytes(32);
  }

  async upload(input: UploadObjectInput): Promise<StoredObjectMetadata> {
    if (input.data.byteLength === 0) {
      throw new UnsupportedFileError('Empty files are not permitted.');
    }
    if (input.data.byteLength > this.maxUploadBytes) {
      throw new UnsupportedFileError(
        `File exceeds maximum allowed size of ${this.maxUploadBytes} bytes.`
      );
    }
    const normalizedMime = input.contentType.split(';')[0]?.trim().toLowerCase() ?? '';
    if (!this.allowedContentTypes.has(normalizedMime)) {
      throw new UnsupportedFileError('File MIME type is not permitted.');
    }

    const objectKey = buildTenantObjectKey(input.tenantId, input.module);
    const visibility = input.visibility ?? 'quarantine';
    const dataPath = resolveConfinedPath(this.baseDir, objectKey);
    const metaPath = resolveConfinedPath(this.baseDir, `${objectKey}.meta.json`);

    const metadata: StoredObjectMetadata = {
      objectKey,
      tenantId: input.tenantId,
      visibility,
      originalFilename: sanitizeFilename(input.originalFilename),
      contentType: normalizedMime,
      sizeBytes: input.data.byteLength,
      sha256: crypto.createHash('sha256').update(input.data).digest('hex'),
      createdAt: new Date().toISOString(),
    };

    await fs.mkdir(path.dirname(dataPath), { recursive: true });
    await fs.writeFile(dataPath, input.data);
    await fs.writeFile(metaPath, JSON.stringify(metadata, null, 2), 'utf8');

    return metadata;
  }

  async getMetadata(tenantId: string, objectKey: string): Promise<StoredObjectMetadata> {
    validateTenantObjectKey(tenantId, objectKey);
    const metaPath = resolveConfinedPath(this.baseDir, `${objectKey}.meta.json`);
    try {
      const raw = await fs.readFile(metaPath, 'utf8');
      const metadata = JSON.parse(raw) as StoredObjectMetadata;
      if (metadata.tenantId !== tenantId) {
        throw new NotFoundError('Requested file was not found.');
      }
      return metadata;
    } catch (err) {
      if (err instanceof NotFoundError || err instanceof BadRequestError) throw err;
      throw new NotFoundError('Requested file was not found.');
    }
  }

  async download(
    tenantId: string,
    objectKey: string
  ): Promise<{ metadata: StoredObjectMetadata; data: Buffer }> {
    const metadata = await this.getMetadata(tenantId, objectKey);
    const dataPath = resolveConfinedPath(this.baseDir, objectKey);
    try {
      const data = await fs.readFile(dataPath);
      return { metadata, data };
    } catch {
      throw new NotFoundError('Requested file was not found.');
    }
  }

  async delete(tenantId: string, objectKey: string): Promise<void> {
    await this.getMetadata(tenantId, objectKey);
    const dataPath = resolveConfinedPath(this.baseDir, objectKey);
    const metaPath = resolveConfinedPath(this.baseDir, `${objectKey}.meta.json`);
    await Promise.allSettled([fs.rm(dataPath, { force: true }), fs.rm(metaPath, { force: true })]);
  }

  async createSignedDownloadUrl(
    tenantId: string,
    objectKey: string,
    ttlSeconds = 300
  ): Promise<SignedDownloadResult> {
    await this.getMetadata(tenantId, objectKey);
    const boundedTtl = Math.min(Math.max(Math.trunc(ttlSeconds), 30), 900);
    const expiresEpoch = Math.floor(Date.now() / 1000) + boundedTtl;
    const payload = `${tenantId}:${objectKey}:${expiresEpoch}`;
    const signature = crypto
      .createHmac('sha256', this.signingKey)
      .update(payload)
      .digest('base64url');

    return {
      url: `/api/v1/files/download?key=${encodeURIComponent(objectKey)}&exp=${expiresEpoch}&sig=${signature}`,
      expiresAt: new Date(expiresEpoch * 1000).toISOString(),
    };
  }
}

/**
 * Fail-closed placeholder until the S3/R2 SDK adapter is bound in Phase 12 (Prompt 056).
 */
export class UnconfiguredS3StorageAdapter implements ObjectStoragePort {
  public readonly providerName = 's3';

  private fail(): never {
    throw new ServiceUnavailableError(
      'S3 object storage adapter is not configured in this environment.'
    );
  }

  async upload(_input: UploadObjectInput): Promise<StoredObjectMetadata> {
    return this.fail();
  }

  async download(
    _tenantId: string,
    _objectKey: string
  ): Promise<{ metadata: StoredObjectMetadata; data: Buffer }> {
    return this.fail();
  }

  async getMetadata(_tenantId: string, _objectKey: string): Promise<StoredObjectMetadata> {
    return this.fail();
  }

  async delete(_tenantId: string, _objectKey: string): Promise<void> {
    return this.fail();
  }

  async createSignedDownloadUrl(
    _tenantId: string,
    _objectKey: string,
    _ttlSeconds?: number
  ): Promise<SignedDownloadResult> {
    return this.fail();
  }
}

export function createObjectStorage(config: AppConfig): ObjectStoragePort {
  if (config.storage.provider === 's3') {
    return new UnconfiguredS3StorageAdapter();
  }
  return new LocalFilesystemStorageAdapter({
    baseDir: config.storage.localRoot,
    maxUploadBytes: config.storage.maxUploadBytes,
  });
}
