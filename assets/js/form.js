/**
 * Picto — Contact & Artist Submission Form Validation (contact.html)
 * Performs RegExp validation across Name, Email, Phone, Subject, and Message.
 * Renders all inline feedback and confirmation messages strictly via textContent (XSS-safe)
 * and uses custom toast notifications without window.alert().
 */

import { showToast } from './storage.js';
import { formatCountPhrase, t } from './i18n.js';

export const NAME_REGEX = /^[\p{L}'’ -]{2,80}$/u;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_CHARS_REGEX = /^\+?[\d\s().-]{10,22}$/;

/**
 * Validate contact form values and return localized field-level error strings.
 * @param {{ name: string, email: string, phone: string, subject: string, message: string }} values
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateContactFields(values) {
  const errors = {};

  const name = (values.name || '').trim();
  const email = (values.email || '').trim();
  const phone = (values.phone || '').trim();
  const subject = (values.subject || '').trim();
  const message = (values.message || '').trim();

  if (name.length < 2) {
    errors.name = t('contact.errNameShort');
  } else if (!NAME_REGEX.test(name)) {
    errors.name = t('contact.errNameInvalid');
  }

  if (!email) {
    errors.email = t('contact.errEmailEmpty');
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = t('contact.errEmailInvalid');
  }

  const normalizedDigits = phone.replace(/\D/g, '');
  if (!phone) {
    errors.phone = t('contact.errPhoneEmpty');
  } else if (
    !PHONE_CHARS_REGEX.test(phone) ||
    normalizedDigits.length < 10 ||
    normalizedDigits.length > 15
  ) {
    errors.phone = t('contact.errPhoneInvalid');
  }

  if (!subject) {
    errors.subject = t('contact.errTopicEmpty');
  }

  if (message.length < 10) {
    errors.message = t('contact.errMsgShort');
  } else if (message.length > 1500) {
    errors.message = t('contact.errMsgLong');
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function initContactForm() {
  const form = /** @type {HTMLFormElement | null} */ (document.getElementById('contact-form'));
  if (!form) {
    return;
  }

  const fields = {
    name: /** @type {HTMLInputElement | null} */ (document.getElementById('contact-name')),
    email: /** @type {HTMLInputElement | null} */ (document.getElementById('contact-email')),
    phone: /** @type {HTMLInputElement | null} */ (document.getElementById('contact-phone')),
    subject: /** @type {HTMLSelectElement | null} */ (document.getElementById('contact-subject')),
    message: /** @type {HTMLTextAreaElement | null} */ (
      document.getElementById('contact-message')
    ),
  };

  const errorEls = {
    name: document.getElementById('error-name'),
    email: document.getElementById('error-email'),
    phone: document.getElementById('error-phone'),
    subject: document.getElementById('error-subject'),
    message: document.getElementById('error-message'),
  };

  const messageCounter = document.getElementById('message-char-count');
  const statusBanner = document.getElementById('form-status-banner');
  const statusTitle = document.getElementById('form-status-title');
  const statusDetail = document.getElementById('form-status-detail');

  const touched = new Set();
  /** @type {null | { type: 'error', count: number } | { type: 'success', name: string, subjectValue: string }} */
  let lastBannerState = null;

  const getLocalizedSubjectLabel = (subjectValue) => {
    if (!fields.subject) {
      return subjectValue;
    }
    const opts = Array.from(fields.subject.options || fields.subject.querySelectorAll('option') || []);
    const matched = opts.find((opt) => opt.value === subjectValue);
    return matched && matched.textContent ? matched.textContent.trim() : subjectValue;
  };

  const renderStatusBanner = () => {
    if (!statusBanner || !statusTitle || !statusDetail || !lastBannerState) {
      return;
    }
    statusBanner.classList.remove('hidden');
    if (lastBannerState.type === 'error') {
      statusBanner.className =
        'mt-6 rounded-2xl border border-red-200 bg-red-50/80 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200';
      statusTitle.textContent = t('contact.bannerErrTitle');
      statusDetail.textContent = formatCountPhrase('fieldsNeedAttention', lastBannerState.count);
    } else {
      statusBanner.className =
        'mt-6 rounded-2xl border border-sage-600/30 bg-sage-50 p-4 text-sm text-sage-900 dark:border-sage-500/40 dark:bg-sage-950/60 dark:text-sage-200';
      statusTitle.textContent = t('contact.bannerOkTitle');
      statusDetail.textContent = t('contact.bannerOkDetail', {
        name: lastBannerState.name,
        subject: getLocalizedSubjectLabel(lastBannerState.subjectValue),
      });
    }
  };

  const readValues = () => ({
    name: fields.name?.value || '',
    email: fields.email?.value || '',
    phone: fields.phone?.value || '',
    subject: fields.subject?.value || '',
    message: fields.message?.value || '',
  });

  const renderFieldError = (fieldKey, errorMessage) => {
    const input = fields[fieldKey];
    const errorEl = errorEls[fieldKey];
    const hasError = Boolean(errorMessage);

    if (input) {
      input.classList.toggle('field-invalid', hasError);
      input.setAttribute('aria-invalid', String(hasError));
    }

    if (errorEl) {
      errorEl.textContent = errorMessage || '';
      errorEl.classList.toggle('hidden', !hasError);
    }
  };

  const updateMessageCounter = () => {
    if (!fields.message || !messageCounter) {
      return;
    }
    const count = fields.message.value.trim().length;
    messageCounter.textContent = formatCountPhrase('charsCount', count, 1500);
  };

  Object.entries(fields).forEach(([key, input]) => {
    if (!input) {
      return;
    }
    input.addEventListener('blur', () => {
      touched.add(key);
      const { errors } = validateContactFields(readValues());
      renderFieldError(key, errors[key]);
    });

    const liveEvent = input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(liveEvent, () => {
      if (key === 'message') {
        updateMessageCounter();
      }
      if (touched.has(key)) {
        const { errors } = validateContactFields(readValues());
        renderFieldError(key, errors[key]);
      }
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const values = readValues();
    const { valid, errors } = validateContactFields(values);

    Object.keys(fields).forEach((key) => {
      touched.add(key);
      renderFieldError(key, errors[key]);
    });

    if (!valid) {
      lastBannerState = { type: 'error', count: Object.keys(errors).length };
      renderStatusBanner();

      const firstInvalidKey = Object.keys(fields).find((key) => Boolean(errors[key]));
      if (firstInvalidKey && fields[firstInvalidKey]) {
        fields[firstInvalidKey].focus();
      }

      showToast(t('contact.toastErr'), 'error');
      return;
    }

    const cleanName = values.name.trim();
    const cleanSubject = values.subject.trim();

    lastBannerState = { type: 'success', name: cleanName, subjectValue: cleanSubject };
    renderStatusBanner();

    showToast(t('contact.toastOk', { name: cleanName }), 'success', 4500);

    form.reset();
    touched.clear();
    Object.keys(fields).forEach((key) => renderFieldError(key, ''));
    updateMessageCounter();
  });

  window.addEventListener('picto:lang-changed', () => {
    updateMessageCounter();
    if (touched.size > 0) {
      const { errors } = validateContactFields(readValues());
      touched.forEach((key) => renderFieldError(key, errors[key]));
    }
    renderStatusBanner();
  });

  updateMessageCounter();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContactForm);
} else {
  initContactForm();
}
