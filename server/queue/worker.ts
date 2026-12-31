import 'dotenv/config';
import { type Job, Worker } from 'bullmq';
import { loadConfig } from '../config/config.ts';
import { createLoggerFromConfig, runWithRequestContext } from '../logging/logger.ts';
import {
  type BaseJobEnvelope,
  buildQueueConnectionConfig,
  QUEUE_NAMES,
  type QueueName,
  validateJobEnvelope,
} from './queue.ts';

const WORKER_SHUTDOWN_TIMEOUT_MS = 25_000;

export function resolveQueueForRole(role: string): QueueName {
  switch (role) {
    case 'worker-critical':
      return QUEUE_NAMES.CRITICAL;
    case 'worker-workflows':
      return QUEUE_NAMES.WORKFLOWS;
    case 'worker-rendering':
      return QUEUE_NAMES.RENDERING;
    case 'worker-campaigns':
      return QUEUE_NAMES.CAMPAIGNS;
    case 'worker-batch':
      return QUEUE_NAMES.BATCH;
    default:
      return QUEUE_NAMES.WORKFLOWS;
  }
}

/**
 * Infrastructure worker bootstrap (Prompt 020).
 * No business job handlers are registered yet; unknown job types fail fast and are logged safely.
 */
async function startWorker(): Promise<void> {
  const config = loadConfig(process.env);
  const logger = createLoggerFromConfig(config);

  if (!config.redis.queueUrl) {
    logger.warn(
      { event: 'worker.not_configured', role: config.app.role },
      'REDIS_QUEUE_URL is not configured. Worker foundation exiting cleanly without starting consumers.'
    );
    return;
  }

  const queueName = resolveQueueForRole(config.app.role);
  const worker = new Worker<BaseJobEnvelope>(
    queueName,
    async (job: Job<BaseJobEnvelope>) => {
      validateJobEnvelope(job.data);
      return runWithRequestContext(
        {
          correlationId: job.data.correlationId,
          method: 'JOB',
          path: `${queueName}/${job.data.jobType}`,
          startTimeMs: Date.now(),
        },
        async () => {
          logger.info(
            {
              event: 'worker.job.received',
              queue: queueName,
              jobId: job.id,
              jobType: job.data.jobType,
              tenantId: job.data.tenantId,
              attempt: job.attemptsMade + 1,
            },
            'Background job received'
          );
          // Business handlers will be registered in Phase 17+ modules.
          throw new Error(`No handler registered for job type "${job.data.jobType}".`);
        }
      );
    },
    {
      prefix: config.queue.prefix,
      connection: buildQueueConnectionConfig(config.redis.queueUrl),
      concurrency: config.queue.workerConcurrency,
    }
  );

  worker.on('completed', (job) => {
    logger.info(
      { event: 'worker.job.completed', queue: queueName, jobId: job.id, jobType: job.name },
      'Background job completed'
    );
  });

  worker.on('failed', (job, err) => {
    logger.error(
      {
        event: 'worker.job.failed',
        queue: queueName,
        jobId: job?.id,
        jobType: job?.name,
        attemptsMade: job?.attemptsMade,
        maxAttempts: job?.opts.attempts,
        err,
      },
      'Background job failed'
    );
  });

  worker.on('error', (err) => {
    logger.error({ event: 'worker.error', queue: queueName, err }, 'Worker runtime error');
  });

  logger.info(
    {
      event: 'worker.started',
      role: config.app.role,
      queue: queueName,
      concurrency: config.queue.workerConcurrency,
    },
    'Background worker started'
  );

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ event: 'worker.shutdown.started', signal }, 'Draining background worker...');

    const forceTimer = setTimeout(() => {
      logger.error({ event: 'worker.shutdown.timeout' }, 'Worker shutdown timed out');
      process.exit(1);
    }, WORKER_SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    void worker.close().finally(() => {
      clearTimeout(forceTimer);
      logger.info({ event: 'worker.shutdown.completed' }, 'Worker stopped cleanly');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

const isDirectExecution = process.argv[1] !== undefined && process.argv[1].endsWith('worker.ts');

if (isDirectExecution) {
  startWorker().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Worker failed to start: ${message}`);
    process.exit(1);
  });
}
