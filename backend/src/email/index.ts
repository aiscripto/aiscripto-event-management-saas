import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import { createEmailProviderFromConfig } from './providers.ts';
import { createEmailService, type EmailService } from './service.ts';

export {
  createEmailProviderFromConfig,
  createLogEmailProvider,
  createPostmarkEmailProvider,
  createResendEmailProvider,
  createSmtpEmailProvider,
  createUnconfiguredEmailProvider,
} from './providers.ts';
export { createEmailService, type EmailService, type EmailServiceOptions } from './service.ts';
export {
  renderOrganizationInvitationEmail,
  renderPasswordChangedEmail,
  renderPasswordResetEmail,
  renderSecurityAlertEmail,
  renderVerificationEmail,
  type OrganizationInvitationEmailTemplateParams,
  type PasswordChangedEmailTemplateParams,
  type PasswordResetEmailTemplateParams,
  type RenderedEmailTemplate,
  type SecurityAlertEmailTemplateParams,
  type VerificationEmailTemplateParams,
} from './templates.ts';
export {
  EmailProviderError,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProviderName,
  type EmailProviderPort,
  type EmailProviderSendResult,
} from './types.ts';

export function createDefaultEmailService(config: AppConfig, logger: Logger): EmailService {
  const provider = createEmailProviderFromConfig(config, logger);
  return createEmailService({
    provider,
    logger,
    defaultFromAddress: config.email.fromAddress,
    defaultFromName: config.email.fromName,
    defaultReplyTo: config.email.replyTo,
  });
}
