export interface VerificationEmailTemplateParams {
  readonly fullName: string;
  readonly verificationUrl: string;
  readonly expiresInHours: number;
  readonly appName?: string;
  readonly supportEmail?: string;
}

export interface RenderedEmailTemplate {
  readonly templateName: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Renders the transactional account verification email in both accessible HTML
 * and plain-text formats. Escapes all user-provided values to prevent HTML/header injection.
 */
export function renderVerificationEmail(
  params: VerificationEmailTemplateParams
): RenderedEmailTemplate {
  const appName = sanitizeHeaderValue(params.appName ?? 'EventFlow OS');
  const safeName = escapeHtml(params.fullName.trim() || 'there');
  const plainName = params.fullName.trim() || 'there';
  const safeUrl = escapeHtml(params.verificationUrl);
  const hoursLabel = params.expiresInHours === 1 ? '1 hour' : `${params.expiresInHours} hours`;

  const subject = `Verify your ${appName} email address`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #e2e8f0;">
              <span style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(appName)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">Verify your email address</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#334155;">
                Thanks for creating your ${escapeHtml(appName)} account. Confirm your email address to activate sign-in and secure your workspace.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="border-radius:8px;background-color:#2563eb;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Verify email address
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#64748b;">
                This verification link is single-use and expires in <strong>${escapeHtml(hoursLabel)}</strong>.
              </p>
              <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#64748b;">
                If the button does not work, copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 24px 0;font-size:12px;line-height:1.5;word-break:break-all;color:#2563eb;">
                ${safeUrl}
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
                If you did not create an account on ${escapeHtml(appName)}, you can safely ignore this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${plainName},`,
    '',
    `Thanks for creating your ${appName} account. Please verify your email address by opening the link below:`,
    '',
    params.verificationUrl,
    '',
    `This verification link is single-use and expires in ${hoursLabel}.`,
    '',
    `If you did not create an account on ${appName}, you can safely ignore this email.`,
  ].join('\n');

  return {
    templateName: 'account_verification',
    subject,
    html,
    text,
  };
}

export interface PasswordResetEmailTemplateParams {
  readonly fullName: string;
  readonly resetUrl: string;
  readonly expiresInMinutes: number;
  readonly appName?: string;
}

/**
 * Renders the transactional password reset email in both HTML and plain text.
 * Escapes all user-provided fields to prevent HTML or header injection.
 */
export function renderPasswordResetEmail(
  params: PasswordResetEmailTemplateParams
): RenderedEmailTemplate {
  const appName = sanitizeHeaderValue(params.appName ?? 'EventFlow OS');
  const safeName = escapeHtml(params.fullName.trim() || 'there');
  const plainName = params.fullName.trim() || 'there';
  const safeUrl = escapeHtml(params.resetUrl);
  const ttlLabel =
    params.expiresInMinutes === 60
      ? '1 hour'
      : params.expiresInMinutes === 1
        ? '1 minute'
        : `${params.expiresInMinutes} minutes`;

  const subject = `Reset your ${appName} password`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #e2e8f0;">
              <span style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(appName)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">Reset your password</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#334155;">
                We received a request to reset the password for your ${escapeHtml(appName)} account. Use the button below to choose a new password.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="border-radius:8px;background-color:#2563eb;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Reset password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#64748b;">
                This reset link is single-use and expires in <strong>${escapeHtml(ttlLabel)}</strong>. Completing the reset will sign you out of all active devices.
              </p>
              <p style="margin:0 0 24px 0;font-size:12px;line-height:1.5;word-break:break-all;color:#2563eb;">
                ${safeUrl}
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
                If you did not request a password reset, you can safely ignore this email. Your password will not be changed.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${plainName},`,
    '',
    `We received a request to reset the password for your ${appName} account. Open the link below to set a new password:`,
    '',
    params.resetUrl,
    '',
    `This reset link is single-use and expires in ${ttlLabel}. Completing the reset will sign you out of all active devices.`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  return {
    templateName: 'password_reset',
    subject,
    html,
    text,
  };
}

export interface PasswordChangedEmailTemplateParams {
  readonly fullName: string;
  readonly changedAtIso: string;
  readonly reason: 'change' | 'reset';
  readonly appName?: string;
}

/**
 * Security notification email sent whenever an account's password is changed or reset.
 */
export function renderPasswordChangedEmail(
  params: PasswordChangedEmailTemplateParams
): RenderedEmailTemplate {
  const appName = sanitizeHeaderValue(params.appName ?? 'EventFlow OS');
  const safeName = escapeHtml(params.fullName.trim() || 'there');
  const plainName = params.fullName.trim() || 'there';
  const actionLabel = params.reason === 'reset' ? 'reset' : 'changed';
  const subject = `Your ${appName} password was ${actionLabel}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #e2e8f0;">
              <span style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(appName)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">Password ${escapeHtml(actionLabel)}</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">
                This is a security notice confirming that your ${escapeHtml(appName)} password was ${escapeHtml(actionLabel)} on <strong>${escapeHtml(params.changedAtIso)}</strong>.
              </p>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                If you did not authorize this change, contact your workspace administrator immediately and reset your password.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${plainName},`,
    '',
    `This is a security notice confirming that your ${appName} password was ${actionLabel} on ${params.changedAtIso}.`,
    '',
    'If you did not authorize this change, contact your workspace administrator immediately and reset your password.',
  ].join('\n');

  return {
    templateName: 'password_changed_notice',
    subject,
    html,
    text,
  };
}

export interface SecurityAlertEmailTemplateParams {
  readonly fullName: string;
  readonly eventTitle: string;
  readonly eventDetail: string;
  readonly occurredAtIso: string;
  readonly appName?: string;
}

/**
 * Security notification email for MFA enrollment/disablement, recovery code usage/regeneration,
 * and sign-ins from unrecognized devices.
 */
export function renderSecurityAlertEmail(
  params: SecurityAlertEmailTemplateParams
): RenderedEmailTemplate {
  const appName = sanitizeHeaderValue(params.appName ?? 'EventFlow OS');
  const safeName = escapeHtml(params.fullName.trim() || 'there');
  const plainName = params.fullName.trim() || 'there';
  const safeTitle = escapeHtml(params.eventTitle);
  const safeDetail = escapeHtml(params.eventDetail);
  const subject = `${appName} Security Alert: ${sanitizeHeaderValue(params.eventTitle)}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #e2e8f0;">
              <span style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(appName)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.3;font-weight:700;color:#0f172a;">${safeTitle}</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">${safeDetail}</p>
              <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#64748b;">
                Timestamp: <strong>${escapeHtml(params.occurredAtIso)}</strong>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
                If you did not recognize this activity, reset your password immediately and review your active sessions.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${plainName},`,
    '',
    `${params.eventTitle}`,
    params.eventDetail,
    '',
    `Timestamp: ${params.occurredAtIso}`,
    '',
    'If you did not recognize this activity, reset your password immediately and review your active sessions.',
  ].join('\n');

  return {
    templateName: 'security_alert',
    subject,
    html,
    text,
  };
}

export interface OrganizationInvitationEmailTemplateParams {
  readonly organizationName: string;
  readonly roleName: string;
  readonly inviteUrl: string;
  readonly expiresInDays: number;
  readonly appName?: string;
}

export function renderOrganizationInvitationEmail(
  params: OrganizationInvitationEmailTemplateParams
): RenderedEmailTemplate {
  const appName = sanitizeHeaderValue(params.appName ?? 'EventFlow OS');
  const safeOrg = escapeHtml(params.organizationName.trim());
  const safeRole = escapeHtml(params.roleName.trim());
  const safeUrl = escapeHtml(params.inviteUrl);
  const daysLabel = params.expiresInDays === 1 ? '1 day' : `${params.expiresInDays} days`;

  const subject = `You're invited to join ${sanitizeHeaderValue(params.organizationName)} on ${appName}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
        <tr><td style="padding:24px 32px;border-bottom:1px solid #e2e8f0;"><strong style="font-size:18px;">${escapeHtml(appName)}</strong></td></tr>
        <tr><td style="padding:32px;">
          <h1 style="margin:0 0 16px 0;font-size:20px;">Organization Invitation</h1>
          <p style="margin:0 0 16px 0;font-size:15px;color:#334155;">
            You have been invited to join <strong>${safeOrg}</strong> with the role <strong>${safeRole}</strong>.
          </p>
          <p style="margin:0 0 24px 0;">
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#ffffff;font-weight:600;text-decoration:none;border-radius:8px;">
              Accept Invitation
            </a>
          </p>
          <p style="margin:0 0 8px 0;font-size:13px;color:#64748b;">This invitation expires in ${escapeHtml(daysLabel)} and can only be accepted once.</p>
          <p style="margin:0;font-size:12px;word-break:break-all;color:#2563eb;">${safeUrl}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `You have been invited to join ${params.organizationName.trim()} on ${appName} as ${params.roleName.trim()}.`,
    '',
    'Open the link below to accept or decline your invitation:',
    params.inviteUrl,
    '',
    `This invitation expires in ${daysLabel} and can only be accepted once.`,
  ].join('\n');

  return {
    templateName: 'organization_invitation',
    subject,
    html,
    text,
  };
}
