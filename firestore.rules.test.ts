import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default-deny safety net', () => {
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules validates all 12 blueprint collections', () => {
  const collections = [
    'users',
    'children',
    'categories',
    'schoolLevels',
    'courses',
    'trainers',
    'teacherApplications',
    'enrollments',
    'sessions',
    'certificates',
    'notifications',
    'settings',
  ];
  for (const col of collections) {
    assert.ok(rules.includes(`match /${col}/`), `Missing rules for ${col}`);
  }
});

test('firestore.rules enforces email_verified for admin and prevents blanket signed-in list on PII', () => {
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(!/allow list:\s*if isSignedIn\(\);/.test(rules));
  assert.ok(!/allow read:\s*if isSignedIn\(\);/.test(rules));
});

test('firestore.rules includes validation blueprints and affectedKeys guards on updates', () => {
  assert.ok(rules.includes('isValidUser(incoming())'));
  assert.ok(rules.includes('isValidEnrollment(incoming())'));
  assert.ok(rules.includes('affectedKeys().hasOnly'));
  assert.ok(rules.includes('incoming().createdAt == request.time'));
});

test('firestore.rules enforces strict role immutability once a user is registered', () => {
  const userBlockMatch = rules.match(/match \/users\/\{userId\} \{([\s\S]*?)\n    \}/);
  assert.ok(userBlockMatch, 'Missing match /users/{userId} block');
  const userBlock = userBlockMatch[1];
  const updateBlockMatch = userBlock.match(/allow update:([\s\S]*?)allow delete:/);
  assert.ok(updateBlockMatch, 'Missing allow update block in /users/{userId}');
  const updateBlock = updateBlockMatch[1];
  assert.ok(updateBlock.includes('incoming().role == existing().role'));
  // Ensure role check appears before the isAdmin() branch so even admins cannot alter role
  assert.ok(
    updateBlock.indexOf('incoming().role == existing().role') < updateBlock.indexOf('isAdmin()')
  );
  // Ensure role is not in any affectedKeys().hasOnly list inside /users/{userId}
  assert.ok(!/hasOnly\([^)]*'role'/.test(updateBlock));
});

test('firestore.rules enforces public read and admin-only validated writes on /settings', () => {
  const settingsBlockMatch = rules.match(/match \/settings\/\{settingId\} \{([\s\S]*?)\n    \}/);
  assert.ok(settingsBlockMatch, 'Missing match /settings/{settingId} block');
  const settingsBlock = settingsBlockMatch[1];
  assert.ok(settingsBlock.includes('allow get: if isValidId(settingId);'));
  assert.ok(settingsBlock.includes('allow list: if true;'));
  assert.ok(settingsBlock.includes('isValidSiteSettings(incoming())'));
  assert.ok(settingsBlock.includes('allow create, update: if isAdmin()'));
  assert.ok(settingsBlock.includes('allow delete: if isAdmin()'));
});
