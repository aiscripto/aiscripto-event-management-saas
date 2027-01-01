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
      return { valid: false, error: `${field.label} is required.` };
    }
    return { valid: true, normalized: null };
  }

  const cfg = field.validation ?? {};

  switch (field.fieldType) {
    case 'NUMBER':
    case 'CURRENCY':
    case 'RATING':
    case 'SCALE': {
      const num = typeof rawValue === 'number' ? rawValue : Number(rawValue);
      if (!Number.isFinite(num)) return { valid: false, error: `${field.label} must be a valid number.` };
      if (cfg.min !== undefined && num < cfg.min) return { valid: false, error: `${field.label} must be >= ${cfg.min}.` };
      if (cfg.max !== undefined && num > cfg.max) return { valid: false, error: `${field.label} must be <= ${cfg.max}.` };
      return { valid: true, normalized: num };
    }

    case 'CHECKBOX':
    case 'YES_NO': {
      if (typeof rawValue === 'boolean') return { valid: true, normalized: rawValue };
      if (rawValue === 'true' || rawValue === 'yes') return { valid: true, normalized: true };
      if (rawValue === 'false' || rawValue === 'no') return { valid: true, normalized: false };
      return { valid: false, error: `${field.label} must be a boolean.` };
    }

    case 'EMAIL': {
      const str = String(rawValue).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
        return { valid: false, error: `${field.label} must be a valid email address.` };
      }
      return { valid: true, normalized: str };
    }

    case 'WEBSITE': {
      const str = String(rawValue).trim();
      if (!/^https?:\/\/\S+$/i.test(str)) {
        return { valid: false, error: `${field.label} must start with http:// or https://.` };
      }
      return { valid: true, normalized: str };
    }

    case 'MULTIPLE_CHOICE':
    case 'MULTI_SELECT': {
      const arr = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
      if (cfg.minSelect !== undefined && arr.length < cfg.minSelect) {
        return { valid: false, error: `Select at least ${cfg.minSelect} option(s) for ${field.label}.` };
      }
      if (cfg.maxSelect !== undefined && arr.length > cfg.maxSelect) {
        return { valid: false, error: `Select at most ${cfg.maxSelect} option(s) for ${field.label}.` };
      }
      return { valid: true, normalized: arr };
    }

    case 'DATE':
    case 'DATETIME': {
      const d = new Date(String(rawValue));
      if (Number.isNaN(d.getTime())) {
        return { valid: false, error: `${field.label} must be a valid date.` };
      }
      return { valid: true, normalized: d.toISOString() };
    }

    default: {
      if (typeof rawValue === 'object') {
        return { valid: true, normalized: rawValue };
      }
      const str = String(rawValue).trim();
      if (cfg.minLength !== undefined && str.length < cfg.minLength) {
        return { valid: false, error: `${field.label} must be at least ${cfg.minLength} characters.` };
      }
      if (cfg.maxLength !== undefined && str.length > cfg.maxLength) {
        return { valid: false, error: `${field.label} must be at most ${cfg.maxLength} characters.` };
      }
      if (cfg.pattern) {
        try {
          if (!new RegExp(cfg.pattern).test(str)) {
            return { valid: false, error: `${field.label} does not match required format.` };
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
