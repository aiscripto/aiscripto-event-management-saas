import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildTenantObjectKey,
  LocalFilesystemStorageAdapter,
  sanitizeFilename,
  UnconfiguredS3StorageAdapter,
  validateTenantObjectKey,
} from '../../server/storage/storage.ts';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'event-saas-storage-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('Object storage foundation (server/storage/storage.ts)', () => {
  it('sanitizes filenames and generates tenant-isolated UUID keys', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('..')).toBe('unnamed-file');

    const key = buildTenantObjectKey('tenant-alpha', 'uploads');
    expect(key.startsWith('tenants/tenant-alpha/uploads/')).toBe(true);
  });

  it('rejects path traversal and conceals foreign-tenant keys with 404', () => {
    expect(() => validateTenantObjectKey('tenant-a', '../tenant-b/file')).toThrow();
    expect(() => validateTenantObjectKey('tenant-a', '/etc/passwd')).toThrow();
    expect(() => validateTenantObjectKey('tenant-a', 'tenants/tenant-b/docs/2026/uuid')).toThrow(
      /not found/i
    );
  });

  it('supports upload, metadata, download, signed URL, and delete with strict isolation', async () => {
    const dir = await makeTempDir();
    const adapter = new LocalFilesystemStorageAdapter({
      baseDir: dir,
      maxUploadBytes: 1024,
      signingKey: 'test-only-signing-key-32-bytes-ok',
    });

    const content = Buffer.from('hello private attachment', 'utf8');
    const meta = await adapter.upload({
      tenantId: 'tenant-1',
      module: 'attachments',
      originalFilename: 'speaker brief.txt',
      contentType: 'text/plain',
      data: content,
    });

    expect(meta.sizeBytes).toBe(content.byteLength);
    expect(meta.visibility).toBe('quarantine');
    expect(meta.sha256).toHaveLength(64);

    // Foreign tenant cannot read or delete
    await expect(adapter.getMetadata('tenant-2', meta.objectKey)).rejects.toThrow(/not found/i);
    await expect(adapter.delete('tenant-2', meta.objectKey)).rejects.toThrow(/not found/i);

    const downloaded = await adapter.download('tenant-1', meta.objectKey);
    expect(downloaded.data.equals(content)).toBe(true);

    const signed = await adapter.createSignedDownloadUrl('tenant-1', meta.objectKey, 120);
    expect(signed.url).toContain('sig=');
    expect(signed.url).not.toContain('http://');

    await adapter.delete('tenant-1', meta.objectKey);
    await expect(adapter.getMetadata('tenant-1', meta.objectKey)).rejects.toThrow(/not found/i);
  });

  it('enforces file size limits and MIME allowlist', async () => {
    const dir = await makeTempDir();
    const adapter = new LocalFilesystemStorageAdapter({ baseDir: dir, maxUploadBytes: 16 });

    await expect(
      adapter.upload({
        tenantId: 'tenant-1',
        module: 'attachments',
        originalFilename: 'big.txt',
        contentType: 'text/plain',
        data: Buffer.alloc(64, 'a'),
      })
    ).rejects.toThrow(/maximum allowed size/i);

    await expect(
      adapter.upload({
        tenantId: 'tenant-1',
        module: 'attachments',
        originalFilename: 'bad.sh',
        contentType: 'application/x-sh',
        data: Buffer.from('echo hi'),
      })
    ).rejects.toThrow(/not permitted/i);
  });

  it('fails closed for unconfigured S3 adapter', async () => {
    const s3 = new UnconfiguredS3StorageAdapter();
    await expect(
      s3.upload({
        tenantId: 'tenant-1',
        module: 'attachments',
        originalFilename: 'doc.pdf',
        contentType: 'application/pdf',
        data: Buffer.from('pdf'),
      })
    ).rejects.toThrow(/not configured/i);
  });
});
