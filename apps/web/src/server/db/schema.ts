import type { Fact, Part, Release, Source, Tour, Vec3 } from '@bm/shared';
import { sql } from 'drizzle-orm';
import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const at = (n: string) => timestamp(n, { withTimezone: true, mode: 'date' });
const created = at('created_at').notNull().defaultNow();
const updated = at('updated_at').notNull().defaultNow().$onUpdate(() => new Date());
export const STATES = ['draft', 'review', 'approved'] as const;
export type ReviewState = (typeof STATES)[number];
export const ROLES = ['member', 'editor', 'reviewer', 'owner'] as const;
export type Role = (typeof ROLES)[number];
const state = text('state').$type<ReviewState>().notNull().default('approved');

/* ------------------------------------------------- people and sessions */
export const user = pgTable('user', {
  id: text('id').primaryKey(), name: text('name').notNull(), email: text('email').notNull().unique(), emailVerified: boolean('email_verified').notNull().default(false), image: text('image'),
  role: text('role').$type<Role>().notNull().default('member'), twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false), createdAt: created, updatedAt: updated,
});
export const session = pgTable('session', {
  id: text('id').primaryKey(), token: text('token').notNull().unique(), userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), expiresAt: at('expires_at').notNull(), ipAddress: text('ip_address'), userAgent: text('user_agent'), createdAt: created, updatedAt: updated,
}, (t) => [index('session_user').on(t.userId)]);
export const account = pgTable('account', {
  id: text('id').primaryKey(), accountId: text('account_id').notNull(), providerId: text('provider_id').notNull(), userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), accessToken: text('access_token'), refreshToken: text('refresh_token'), idToken: text('id_token'), accessTokenExpiresAt: at('access_token_expires_at'), refreshTokenExpiresAt: at('refresh_token_expires_at'), scope: text('scope'), password: text('password'), createdAt: created, updatedAt: updated,
}, (t) => [index('account_user').on(t.userId)]);
export const verification = pgTable('verification', { id: text('id').primaryKey(), identifier: text('identifier').notNull(), value: text('value').notNull(), expiresAt: at('expires_at').notNull(), createdAt: created, updatedAt: updated }, (t) => [index('verification_identifier').on(t.identifier)]);
export const twoFactor = pgTable('two_factor', { id: text('id').primaryKey(), secret: text('secret').notNull(), backupCodes: text('backup_codes').notNull(), userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), verified: boolean('verified').default(true), failedVerificationCount: integer('failed_verification_count').default(0), lockedUntil: at('locked_until') }, (t) => [index('two_factor_user').on(t.userId)]);
export const passkey = pgTable('passkey', { id: text('id').primaryKey(), name: text('name'), publicKey: text('public_key').notNull(), userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), credentialID: text('credential_id').notNull(), counter: integer('counter').notNull(), deviceType: text('device_type').notNull(), backedUp: boolean('backed_up').notNull(), transports: text('transports'), createdAt: at('created_at'), aaguid: text('aaguid') }, (t) => [index('passkey_user').on(t.userId), index('passkey_credential').on(t.credentialID)]);
/** Used by sign-in and by our own actions, so limits hold across several servers. */
export const rateLimit = pgTable('rate_limit', { id: text('id').primaryKey(), key: text('key').notNull().unique(), count: integer('count').notNull(), lastRequest: bigint('last_request', { mode: 'number' }).notNull() });

/* ------------------------------------------------- cars and engines, kept apart so that an engine can be shared */
export const engine = pgTable('engine', { slug: text('slug').primaryKey(), name: text('name').notNull(), layout: text('layout').notNull() });
export const engineTune = pgTable('engine_tune', { slug: text('slug').primaryKey(), engine: text('engine').notNull().references(() => engine.slug), name: text('name').notNull() });
export const car = pgTable('car', { slug: text('slug').primaryKey(), name: text('name').notNull(), short: text('short').notNull(), code: text('code').notNull() });
export const carVariant = pgTable('car_variant', { slug: text('slug').primaryKey(), car: text('car').notNull().references(() => car.slug, { onDelete: 'cascade' }), name: text('name').notNull(), engineTune: text('engine_tune').references(() => engineTune.slug), main: boolean('main').notNull().default(false) });
export const system = pgTable('system', { slug: text('slug').primaryKey(), name: text('name').notNull(), summary: text('summary').notNull(), position: integer('position').notNull(), flows: jsonb('flows').$type<string[]>().notNull(), packages: jsonb('packages').$type<string[]>().notNull(), explode: jsonb('explode').$type<Vec3>().notNull() });

/** What a part is. The same part can sit in several cars. */
export const part = pgTable('part', {
  slug: text('slug').primaryKey(), name: text('name').notNull(), what: text('what').notNull(), does: text('does').notNull(), simple: text('simple').notNull(), engineer: text('engineer').notNull(),
  whyText: text('why_text'), whySource: text('why_source').references(() => source.id), synonyms: jsonb('synonyms').$type<string[]>().notNull(), materials: jsonb('materials').$type<NonNullable<Part['materials']>>(), oldSlugs: jsonb('old_slugs').$type<string[]>().notNull().default([]),
  state, updatedAt: updated, updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
});
/** Where it sits in one car. */
export const partPlacement = pgTable('part_placement', {
  car: text('car').notNull().references(() => car.slug, { onDelete: 'cascade' }), part: text('part').notNull().references(() => part.slug, { onDelete: 'cascade' }), system: text('system').notNull().references(() => system.slug), parent: text('parent'),
  position: integer('position').notNull(), explode: jsonb('explode').$type<Vec3>().notNull(), geometry: text('geometry').$type<Part['geometry']>().notNull(), variant: text('variant').$type<'xdrive'>(),
  label: jsonb('label').$type<Vec3>(),
}, (t) => [primaryKey({ columns: [t.car, t.part] }), index('placement_system').on(t.system)]);
export const partLink = pgTable('part_link', { from: text('from_part').notNull().references(() => part.slug, { onDelete: 'cascade' }), to: text('to_part').notNull().references(() => part.slug, { onDelete: 'cascade' }), position: integer('position').notNull() }, (t) => [primaryKey({ columns: [t.from, t.to] }), index('part_link_to').on(t.to)]);

export const source = pgTable('source', { id: text('id').primaryKey(), title: text('title').notNull(), publisher: text('publisher').notNull(), official: boolean('official').notNull(), url: text('url').notNull(), published: text('published').notNull(), checked: text('checked').notNull() });
export const fact = pgTable('fact', { id: text('id').primaryKey(), part: text('part').notNull(), label: text('label').notNull(), value: text('value').notNull(), si: jsonb('si').$type<NonNullable<Fact['si']>>(), variant: text('variant').notNull(), market: text('market').notNull(), year: text('year').notNull(), note: text('note'), position: integer('position').notNull(), state, updatedAt: updated, updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }) }, (t) => [index('fact_part').on(t.part)]);
export const factSource = pgTable('fact_source', { fact: text('fact').notNull().references(() => fact.id, { onDelete: 'cascade' }), source: text('source').notNull().references(() => source.id) }, (t) => [primaryKey({ columns: [t.fact, t.source] })]);

/* ------------------------------------------------- 3D files and how they connect to parts */
export const modelPackage = pgTable('model_package', { name: text('name').primaryKey(), file: text('file').notNull(), bytes: integer('bytes').notNull(), triangles: integer('triangles').notNull(), licence: text('licence').notNull().default('Original work of this project') });
export const nodeBinding = pgTable('node_binding', { node: text('node').primaryKey(), part: text('part').notNull().references(() => part.slug, { onDelete: 'cascade' }), position: integer('position').notNull() }, (t) => [index('node_part').on(t.part)]);
export const cameraView = pgTable('camera_view', { part: text('part').primaryKey().references(() => part.slug, { onDelete: 'cascade' }), dir: jsonb('dir').$type<Vec3>().notNull(), zoom: text('zoom').notNull() });

export const tour = pgTable('tour', { slug: text('slug').primaryKey(), name: text('name').notNull(), summary: text('summary').notNull(), position: integer('position').notNull() });
export const tourStep = pgTable('tour_step', { tour: text('tour').notNull().references(() => tour.slug, { onDelete: 'cascade' }), position: integer('position').notNull(), step: jsonb('step').$type<Tour['steps'][number]>().notNull() }, (t) => [primaryKey({ columns: [t.tour, t.position] })]);

/** A complete frozen copy of everything visitors can see. Never changed after it is written. */
export const release = pgTable('release', {
  id: serial('id').primaryKey(), snapshot: jsonb('snapshot').$type<Release>().notNull(), note: text('note').notNull(), active: boolean('active').notNull().default(false), publishedBy: text('published_by').references(() => user.id, { onDelete: 'set null' }), createdAt: created,
}, (t) => [uniqueIndex('one_active_release').on(t.active).where(sql`${t.active}`)]);
export const searchDoc = pgTable('search_doc', { release: integer('release').notNull().references(() => release.id, { onDelete: 'cascade' }), kind: text('kind').notNull(), slug: text('slug').notNull(), title: text('title').notNull(), detail: text('detail').notNull(), words: text('words').notNull(), body: text('body').notNull() }, (t) => [
  index('search_release').on(t.release), index('search_text').using('gin', sql`to_tsvector('english', ${t.title} || ' ' || ${t.words} || ' ' || ${t.body})`), index('search_trigram').using('gin', sql`${t.title} gin_trgm_ops`)]);

/* ------------------------------------------------- what visitors add */
export const garageItem = pgTable('garage_item', { id: uuid('id').primaryKey().defaultRandom(), userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), kind: text('kind').$type<'view' | 'part'>().notNull(), ref: text('ref').notNull(), name: text('name').notNull(), query: text('query').notNull().default(''), createdAt: created }, (t) => [index('garage_user').on(t.userId), uniqueIndex('garage_part_once').on(t.userId, t.ref).where(sql`${t.kind} = 'part'`)]);
export const note = pgTable('note', { userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }), part: text('part').notNull(), text: text('text').notNull(), updatedAt: updated }, (t) => [primaryKey({ columns: [t.userId, t.part] })]);
export const correction = pgTable('correction', { id: uuid('id').primaryKey().defaultRandom(), userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }), part: text('part').notNull(), text: text('text').notNull(), url: text('url').notNull(), state: text('state').$type<'open' | 'accepted' | 'declined'>().notNull().default('open'), reply: text('reply'), createdAt: created, decidedBy: text('decided_by').references(() => user.id, { onDelete: 'set null' }) }, (t) => [index('correction_state').on(t.state), index('correction_user').on(t.userId)]);
export const upload = pgTable('upload', { id: uuid('id').primaryKey().defaultRandom(), userId: text('user_id').references(() => user.id, { onDelete: 'set null' }), key: text('key').notNull().unique(), name: text('name').notNull(), maxBytes: integer('max_bytes').notNull(), bytes: integer('bytes'), state: text('state').$type<'waiting' | 'checking' | 'ready' | 'rejected'>().notNull().default('waiting'), report: jsonb('report').$type<string[]>(), createdAt: created });
export const auditLog = pgTable('audit_log', { id: serial('id').primaryKey(), userId: text('user_id').references(() => user.id, { onDelete: 'set null' }), actor: text('actor').notNull(), action: text('action').notNull(), target: text('target').notNull(), before: jsonb('before'), after: jsonb('after'), createdAt: created }, (t) => [index('audit_created').on(t.createdAt)]);
/** Work to hand over to other services. Written in the same transaction as the change it belongs to. */
export const outbox = pgTable('outbox', { id: serial('id').primaryKey(), kind: text('kind').notNull(), payload: jsonb('payload').$type<Record<string, unknown>>().notNull(), createdAt: created, sentAt: at('sent_at'), attempts: integer('attempts').notNull().default(0) }, (t) => [index('outbox_open').on(t.id).where(sql`${t.sentAt} is null`)]);
export type SourceRow = Source;
