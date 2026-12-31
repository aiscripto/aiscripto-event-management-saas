import { type JobsOptions, Queue, type QueueOptions } from 'bullmq';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';

/**
 * Approved priority-isolated BullMQ queues per ADR-005 & DOC-013.
 * Actual business workflow processors are registered in later phases (Phase 17+).
 */
export const QUEUE_NAMES = {
  CRITICAL: 'q-critical',
  WORKFLOWS: 'q-workflows',
  RENDERING: 'q-rendering',
  CAMPAIGNS: 'q-campaigns',
  BATCH: 'q-batch',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface BaseJobEnvelope<TPayload = unknown> {
  tenantId: string;
  correlationId: string;
  jobType: string;
  enqueuedAt: string;
  payload: TPayload;
}

export interface QueueConnectionConfig {
  url: string;
  maxRetriesPerRequest: null;
  enableReadyCheck: boolean;
  tls?: { rejectUnauthorized: boolean };
}

export function buildDefaultJobOptions(config: AppConfig): JobsOptions {
  return {
    attempts: config.queue.defaultAttempts,
    backoff: {
      type: 'exponential',
      delay: config.queue.backoffDelayMs,
    },
    removeOnComplete: {
      age: 24 * 60 * 60, // Keep completed records for 24h
      count: 1_000,
    },
    removeOnFail: {
      age: 7 * 24 * 60 * 60, // Retain failed jobs for 7d inspection/DLQ triage
      count: 5_000,
    },
  };
}

export function buildQueueConnectionConfig(redisQueueUrl: string): QueueConnectionConfig {
  const isTls = redisQueueUrl.startsWith('rediss://');
  return {
    url: redisQueueUrl,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    tls: isTls ? { rejectUnauthorized: true } : undefined,
  };
}

export function validateJobEnvelope(envelope: BaseJobEnvelope): void {
  if (!envelope.tenantId || typeof envelope.tenantId !== 'string') {
    throw new Error('Background job envelope missing mandatory tenantId.');
  }
  if (!envelope.correlationId || typeof envelope.correlationId !== 'string') {
    throw new Error('Background job envelope missing mandatory correlationId.');
  }
  if (!envelope.jobType || typeof envelope.jobType !== 'string') {
    throw new Error('Background job envelope missing mandatory jobType.');
  }
}

export interface QueueStatusSnapshot {
  configured: boolean;
  queues: readonly QueueName[];
  defaultAttempts: number;
  backoffDelayMs: number;
  workerConcurrency: number;
}

export interface QueueManager {
  readonly configured: boolean;
  getStatus(): QueueStatusSnapshot;
  getQueue(name: QueueName): Queue | null;
  close(): Promise<void>;
}

/**
 * Lazy BullMQ queue manager bound to the isolated REDIS_QUEUE_URL pool.
 */
export function createQueueManager(config: AppConfig, logger: Logger): QueueManager {
  const registry = new Map<QueueName, Queue>();
  const configured = Boolean(config.redis.queueUrl);
  const allQueues = Object.values(QUEUE_NAMES);

  const getQueue = (name: QueueName): Queue | null => {
    if (!config.redis.queueUrl) {
      return null;
    }
    const existing = registry.get(name);
    if (existing) {
      return existing;
    }

    const queueOptions: QueueOptions = {
      prefix: config.queue.prefix,
      connection: buildQueueConnectionConfig(config.redis.queueUrl),
      defaultJobOptions: buildDefaultJobOptions(config),
    };

    const queue = new Queue(name, queueOptions);
    queue.on('error', (err) => {
      logger.warn(
        { event: 'queue.error', queue: name, err: { message: err.message } },
        'Queue connection error'
      );
    });
    registry.set(name, queue);
    return queue;
  };

  return {
    configured,

    getStatus(): QueueStatusSnapshot {
      return {
        configured,
        queues: allQueues,
        defaultAttempts: config.queue.defaultAttempts,
        backoffDelayMs: config.queue.backoffDelayMs,
        workerConcurrency: config.queue.workerConcurrency,
      };
    },

    getQueue,

    async close(): Promise<void> {
      const queues = [...registry.values()];
      await Promise.allSettled(queues.map((q) => q.close()));
      registry.clear();
      if (queues.length > 0) {
        logger.info(
          { event: 'queue.manager.closed', count: queues.length },
          'BullMQ queues closed cleanly'
        );
      }
    },
  };
}
