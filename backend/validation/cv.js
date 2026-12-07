const PHONE_REGEX = /^\+?[\d\s\-().]{7,20}$/;
const WHITESPACE_REGEX = /\s/;
const MAX_NAME_LENGTH = 100;
const MAX_TEXT_LENGTH = 5000;
const TEXT_OR_LIST_FIELDS = ['experience', 'education', 'skills'];

/**
 * Email formato patikra be reguliariosios išraiškos (pakeičia /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
 * kurią SonarJS žymėjo kaip slow-regex). Taisyklės tos pačios:
 * be tarpų, lygiai vienas '@', netuščia vietinė dalis, domene yra taškas ne pirmoje ir ne paskutinėje pozicijoje.
 */
function isValidEmail(value) {
  if (WHITESPACE_REGEX.test(value)) {
    return false;
  }

  const parts = value.split('@');
  if (parts.length !== 2 || parts[0] === '') {
    return false;
  }

  const domain = parts[1];
  const dotIndex = domain.indexOf('.', 1);
  return dotIndex !== -1 && dotIndex < domain.length - 1;
}

function isValidPhone(value) {
  return PHONE_REGEX.test(value);
}

function validateName(name) {
  if (typeof name !== 'string' || name.trim() === '') {
    return 'name yra privalomas';
  }

  if (name.trim().length > MAX_NAME_LENGTH) {
    return `name negali būti ilgesnis nei ${MAX_NAME_LENGTH} simbolių`;
  }

  return null;
}

function validateOptionalFormat(value, isValid, message) {
  if (value == null) {
    return null;
  }

  return typeof value === 'string' && isValid(value.trim()) ? null : message;
}

function validateOptionalTextOrList(field, value) {
  if (value == null || Array.isArray(value)) {
    return null;
  }

  if (typeof value !== 'string') {
    return `${field} turi būti tekstas arba masyvas`;
  }

  return value.length > MAX_TEXT_LENGTH ? `${field} negali viršyti ${MAX_TEXT_LENGTH} simbolių` : null;
}

function validateCvInput(input) {
  const errors = [
    validateName(input.name),
    validateOptionalFormat(input.email, isValidEmail, 'email formatas neteisingas'),
    validateOptionalFormat(input.phone, isValidPhone, 'phone formatas neteisingas (pvz. +370 600 00000)'),
    ...TEXT_OR_LIST_FIELDS.map((field) => validateOptionalTextOrList(field, input[field])),
  ];

  return errors.filter(Boolean);
}

module.exports = { validateCvInput };
