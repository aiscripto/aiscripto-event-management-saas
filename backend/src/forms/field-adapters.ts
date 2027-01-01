/**
 * Reusable Field Validation & Answer Serialization Adapters (PROMPT 054).
 */
import type { FormFieldType } from './constants.ts';

export interface FieldValidationConfig {
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly pattern?: string;
  readonly min?: number;
  readonly max?: number;
  readonly minSelect?: number;
  readonly maxSelect?: number;
  readonly allowOther?: boolean;
  readonly scaleMin?: number;
  readonly scaleMax?: number;
  readonly minDate?: string;
  readonly maxDate?: string;
  readonly disablePast?: boolean;
  readonly allowedMimes?: readonly string[];
  readonly maxFileSizeMb?: number;
  readonly maxFiles?: number;
  readonly customErrorMessage?: string;
}

export interface FieldAdapterInput {
  readonly fieldKey: string;
  readonly fieldType: FormFieldType | string;
  readonly label: string;
  readonly isRequired: boolean;
  readonly validation?: FieldValidationConfig;
  readonly options?: ReadonlyArray<{ readonly value: string; readonly label: string }> | null;
}

export interface SerializedSubmissionAnswer {
  readonly valueText: string | null;
  readonly valueNumber: number | null;
  readonly valueBool: boolean | null;
  readonly valueDate: Date | null;
  readonly valueJson: unknown | null;
}

const LAYOUT_TYPES = new Set(['HEADING', 'DESCRIPTION', 'DIVIDER', 'SPACER', 'PAGE_BREAK']);

export function validateFieldAnswer(
  field: FieldAdapterInput,
  rawValue: unknown
): { readonly valid: true; readonly normalized: unknown } | { readonly valid: false; readonly error: string } {
  if (LAYOUT_TYPES.has(field.fieldType)) {
    return { valid: true, normalized: null };
  }

  const isEmpty =
    rawValue === undefined ||
    rawValue === null ||
    rawValue === '' ||
    (Array.isArray(rawValue) && rawValue.length === 0);

  if (isEmpty) {
    if (field.isRequired) {
      return { valid: false, error: field.validation?.customErrorMessage || `${field.label} is required.` };
    }
    return { valid: true, normalized: null };
  }

  const cfg = field.validation ?? {};
  const fail = (fallback: string) => ({
    valid: false as const,
    error: cfg.customErrorMessage || fallback,
  });

  switch (field.fieldType) {
    case 'NUMBER':
    case 'CURRENCY':
    case 'RATING':
    case 'SCALE': {
      const num = typeof rawValue === 'number' ? rawValue : Number(rawValue);
      if (!Number.isFinite(num)) return fail(`${field.label} must be a valid number.`);
      if (cfg.min !== undefined && num < cfg.min) return fail(`${field.label} must be >= ${cfg.min}.`);
      if (cfg.max !== undefined && num > cfg.max) return fail(`${field.label} must be <= ${cfg.max}.`);
      return { valid: true, normalized: num };
    }

    case 'CHECKBOX':
    case 'YES_NO': {
      if (typeof rawValue === 'boolean') return { valid: true, normalized: rawValue };
      if (rawValue === 'true' || rawValue === 'yes') return { valid: true, normalized: true };
      if (rawValue === 'false' || rawValue === 'no') return { valid: true, normalized: false };
      return fail(`${field.label} must be a boolean.`);
    }

    case 'EMAIL': {
      const str = String(rawValue).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
        return fail(`${field.label} must be a valid email address.`);
      }
      return { valid: true, normalized: str };
    }

    case 'PHONE': {
      const str = String(rawValue).trim();
      if (!/^\+?[0-9\s\-().]{7,20}$/.test(str)) {
        return fail(`${field.label} must be a valid phone number.`);
      }
      return { valid: true, normalized: str };
    }

    case 'WEBSITE': {
      const str = String(rawValue).trim();
      if (!/^https?:\/\/\S+$/i.test(str)) {
        return fail(`${field.label} must start with http:// or https://.`);
      }
      return { valid: true, normalized: str };
    }

    case 'MULTIPLE_CHOICE':
    case 'MULTI_SELECT': {
      const arr = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
      if (cfg.minSelect !== undefined && arr.length < cfg.minSelect) {
        return fail(`Select at least ${cfg.minSelect} option(s) for ${field.label}.`);
      }
      if (cfg.maxSelect !== undefined && arr.length > cfg.maxSelect) {
        return fail(`Select at most ${cfg.maxSelect} option(s) for ${field.label}.`);
      }
      return { valid: true, normalized: arr };
    }

    case 'DATE':
    case 'DATETIME': {
      const d = new Date(String(rawValue));
      if (Number.isNaN(d.getTime())) {
        return fail(`${field.label} must be a valid date.`);
      }
      if (cfg.disablePast && d.getTime() < Date.now() - 86_400_000) {
        return fail(`${field.label} cannot be in the past.`);
      }
      if (cfg.minDate && d.getTime() < new Date(cfg.minDate).getTime()) {
        return fail(`${field.label} must be on or after ${cfg.minDate}.`);
      }
      if (cfg.maxDate && d.getTime() > new Date(cfg.maxDate).getTime()) {
        return fail(`${field.label} must be on or before ${cfg.maxDate}.`);
      }
      return { valid: true, normalized: d.toISOString() };
    }

    case 'FILE_UPLOAD':
    case 'IMAGE_UPLOAD': {
      const items = (Array.isArray(rawValue) ? rawValue : [rawValue]) as Array<{
        name?: string;
        sizeBytes?: number;
        mimeType?: string;
      }>;
      if (cfg.maxFiles !== undefined && items.length > cfg.maxFiles) {
        return fail(`Upload at most ${cfg.maxFiles} file(s) for ${field.label}.`);
      }
      for (const item of items) {
        if (
          cfg.allowedMimes &&
          cfg.allowedMimes.length > 0 &&
          item?.mimeType &&
          !cfg.allowedMimes.includes(item.mimeType)
        ) {
          return fail(`File type ${item.mimeType} is not allowed for ${field.label}.`);
        }
        if (
          cfg.maxFileSizeMb !== undefined &&
          typeof item?.sizeBytes === 'number' &&
          item.sizeBytes > cfg.maxFileSizeMb * 1024 * 1024
        ) {
          return fail(`File exceeds maximum size of ${cfg.maxFileSizeMb} MB for ${field.label}.`);
        }
      }
      return { valid: true, normalized: rawValue };
    }

    default: {
      if (typeof rawValue === 'object') {
        return { valid: true, normalized: rawValue };
      }
      const str = String(rawValue).trim();
      if (cfg.minLength !== undefined && str.length < cfg.minLength) {
        return fail(`${field.label} must be at least ${cfg.minLength} characters.`);
      }
      if (cfg.maxLength !== undefined && str.length > cfg.maxLength) {
        return fail(`${field.label} must be at most ${cfg.maxLength} characters.`);
      }
      if (cfg.pattern) {
        try {
          if (!new RegExp(cfg.pattern).test(str)) {
            return fail(`${field.label} does not match required format.`);
          }
        } catch {
          // Ignore invalid user regex safely
        }
      }
      return { valid: true, normalized: str };
    }
  }
}

export function serializeFieldAnswer(
  field: FieldAdapterInput,
  normalizedValue: unknown
): SerializedSubmissionAnswer {
  if (normalizedValue === null || normalizedValue === undefined) {
    return { valueText: null, valueNumber: null, valueBool: null, valueDate: null, valueJson: null };
  }

  switch (field.fieldType) {
    case 'NUMBER':
    case 'CURRENCY':
    case 'RATING':
    case 'SCALE':
    case 'CALCULATION':
      return {
        valueText: String(normalizedValue),
        valueNumber: Number(normalizedValue),
        valueBool: null,
        valueDate: null,
        valueJson: null,
      };
    case 'CHECKBOX':
    case 'YES_NO':
      return {
        valueText: normalizedValue ? 'true' : 'false',
        valueNumber: null,
        valueBool: Boolean(normalizedValue),
        valueDate: null,
        valueJson: null,
      };
    case 'DATE':
    case 'DATETIME':
      return {
        valueText: String(normalizedValue),
        valueNumber: null,
        valueBool: null,
        valueDate: new Date(String(normalizedValue)),
        valueJson: null,
      };
    case 'MULTIPLE_CHOICE':
    case 'MULTI_SELECT':
    case 'ADDRESS':
    case 'DATE_RANGE':
    case 'MATRIX':
    case 'FILE_UPLOAD':
    case 'IMAGE_UPLOAD':
      return {
        valueText: null,
        valueNumber: null,
        valueBool: null,
        valueDate: null,
        valueJson: normalizedValue,
      };
    default:
      return {
        valueText: String(normalizedValue),
        valueNumber: null,
        valueBool: null,
        valueDate: null,
        valueJson: null,
      };
  }
}
