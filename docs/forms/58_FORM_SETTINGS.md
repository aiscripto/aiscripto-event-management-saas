# 58 — Form Settings System

**Prompt:** 058 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. General & Operational Settings (`formSettingsSchema`)
- **General**: `publicTitle`, `publicDescription`, `internalDescription`, `language`, `timezone`, `category`, `slug`, `status`, `eventId`.
- **Confirmation**: `confirmationMode` (`MESSAGE` | `REDIRECT` | `CONFIRMATION_PAGE`), `confirmationTitle`, `confirmationMessage`, `redirectUrl`, `nextStepsText`.
- **Notifications Foundation**: `notifications.notifyOwnerOnSubmit`, `notifications.sendConfirmationToRespondent`, `notifications.ownerEmails`, `notifications.replyToEmail`.
- **Event Integration**: `eventIntegration.respectEventRegistrationWindow`, `eventIntegration.registrationCategoryId`, `eventIntegration.checkEventCapacity`.
