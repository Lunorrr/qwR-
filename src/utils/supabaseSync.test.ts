import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPABASE_SCHEMA_SQL,
  isSupabaseConfigured,
  normalizeSupabaseConfig,
  validateSupabaseUrl,
} from './supabaseSync';

test('validateSupabaseUrl accepts HTTPS projects and localhost dev urls and rejects unsafe schemes', () => {
  assert.equal(validateSupabaseUrl('https://xyzcompany.supabase.co'), true);
  assert.equal(validateSupabaseUrl('http://localhost:54321'), true);
  assert.equal(validateSupabaseUrl('javascript:alert(1)'), false);
  assert.equal(validateSupabaseUrl('http://remote-insecure.example.com'), false);
  assert.equal(validateSupabaseUrl(''), false);
});

test('normalizeSupabaseConfig & isSupabaseConfigured validate credentials and defaults', () => {
  const valid = normalizeSupabaseConfig({
    url: 'https://demo.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sample',
    enabled: true,
  });
  assert.equal(isSupabaseConfigured(valid), true);
  assert.equal(valid.autoSyncSettings, true);

  const disabled = normalizeSupabaseConfig({
    url: 'https://demo.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.sample',
    enabled: false,
  });
  assert.equal(isSupabaseConfigured(disabled), false);

  const shortKey = normalizeSupabaseConfig({
    url: 'https://demo.supabase.co',
    anonKey: 'short',
    enabled: true,
  });
  assert.equal(isSupabaseConfigured(shortKey), false);
});

test('SUPABASE_SCHEMA_SQL declares idempotent tables and realtime publication', () => {
  assert.match(SUPABASE_SCHEMA_SQL, /create table if not exists public\.lux_chat_messages/);
  assert.match(SUPABASE_SCHEMA_SQL, /create table if not exists public\.lux_user_settings/);
  assert.match(SUPABASE_SCHEMA_SQL, /alter publication supabase_realtime add table/);
});
