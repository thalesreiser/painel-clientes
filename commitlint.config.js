export default {
  extends: ['@commitlint/config-conventional'],
  // Subjects may start with a proper noun (Aurora, ADR 004); see PR #23.
  rules: { 'subject-case': [0] },
};
