// Database schema (Drizzle, Postgres). Works on PGlite locally and Neon on Vercel.
import { boolean, integer, jsonb, pgTable, serial, text, timestamp, index } from 'drizzle-orm/pg-core';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const audits = pgTable('audits', {
  id: id(),
  name: text('name').notNull(),
  startUrl: text('start_url').notNull(),
  origin: text('origin').notNull(),
  mode: text('mode').notNull(), // 'single' | 'list' | 'domain' | 'sitemap'
  pageLimit: integer('page_limit').notNull().default(25),
  status: text('status').notNull().default('queued'), // queued | running | paused | complete | failed
  leaseUntil: timestamp('lease_until', { withTimezone: true }),
  // Brand profile plus audit setup (market, domains in scope, sitemap URL); jsonb, so no migration is needed.
  profile: jsonb('profile').$type<{ brand?: string; molecule?: string; organisation?: string; market?: string; domains?: string[]; sitemapUrl?: string; siteType?: string; siteTypeDetected?: string; siteTypeReason?: string; aiCrawlersBlocked?: string[] }>().notNull().default({}),
  robotsNote: text('robots_note'),
  createdAt: created(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const auditUrls = pgTable('audit_urls', {
  id: serial('id').primaryKey(),
  auditId: text('audit_id').notNull().references(() => audits.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  position: integer('position').notNull(),
  state: text('state').notNull().default('pending'), // pending | done | skipped | error
  reason: text('reason'),
  attemptedAt: timestamp('attempted_at', { withTimezone: true }),
}, (t) => [index('audit_urls_audit_idx').on(t.auditId, t.position)]);

export const pages = pgTable('pages', {
  id: id(),
  auditId: text('audit_id').notNull().references(() => audits.id, { onDelete: 'cascade' }),
  url: text('url').notNull(),
  finalUrl: text('final_url').notNull(),
  httpStatus: integer('http_status'),
  pageType: text('page_type').notNull(),
  audience: text('audience').notNull(),
  classifiedBy: text('classified_by').notNull().default('rules'), // rules | llm | analyst
  typeConfirmed: boolean('type_confirmed').notNull().default(false),
  title: text('title').notNull().default(''),
  h1: text('h1').notNull().default(''),
  text: text('text').notNull().default(''),
  crumbs: jsonb('crumbs').$type<{ name: string; url: string }[]>().notNull().default([]),
  faq: jsonb('faq').$type<{ q: string; a: string; selector: string }[]>().notNull().default([]),
  existingJsonld: text('existing_jsonld').notNull().default(''),
  evidence: jsonb('evidence').$type<Record<string, { value: string; selector: string; source: string; note?: string }>>().notNull().default({}),
  segments: jsonb('segments').$type<{ id: string; selector: string; text: string }[]>().notNull().default([]),
  geo: jsonb('geo').$type<Record<string, unknown>>().notNull().default({}),
  health: jsonb('health').$type<Record<string, unknown>>().notNull().default({}),
  score: integer('score'),
  createdAt: created(),
}, (t) => [index('pages_audit_idx').on(t.auditId)]);

export const findings = pgTable('findings', {
  id: id(),
  auditId: text('audit_id').notNull().references(() => audits.id, { onDelete: 'cascade' }),
  pageId: text('page_id').notNull().references(() => pages.id, { onDelete: 'cascade' }),
  key: text('key').notNull(), // validator finding id (rule:path)
  rule: text('rule').notNull(),
  severity: text('severity').notNull(),
  layer: text('layer').notNull(),
  message: text('message').notNull(),
  path: text('path').notNull().default(''),
  why: text('why'),
  fix: jsonb('fix'),
  // Rule category (config/rules.json): must | should | optional | conditional | restricted | notAllowed. Null: not category-based.
  category: text('category'),
  /** One line naming the category or rule ID that raised the finding. */
  reason: text('reason'),
  /** Who must act: seo | mlr | not_exportable (Part E routing). */
  owner: text('owner'),
  state: text('state').notNull().default('open'), // open | resolved | accepted | mlr_pending | mlr_approved
  createdAt: created(),
}, (t) => [index('findings_page_idx').on(t.pageId)]);

export const decisions = pgTable('decisions', {
  id: id(),
  auditId: text('audit_id').notNull().references(() => audits.id, { onDelete: 'cascade' }),
  pageId: text('page_id'),
  findingId: text('finding_id'),
  kind: text('kind').notNull(), // confirm_type | accept | mlr_approve | mlr_reject | resolve | undo
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
  actor: text('actor').notNull().default('analyst'),
  undone: boolean('undone').notNull().default(false),
  createdAt: created(),
});

export const schemaVersions = pgTable('schema_versions', {
  id: id(),
  auditId: text('audit_id').references(() => audits.id, { onDelete: 'cascade' }),
  pageId: text('page_id'),
  url: text('url').notNull(),
  source: text('source').notNull(), // generated | fixed | manual
  jsonld: text('jsonld').notNull(),
  score: integer('score'),
  blocked: boolean('blocked').notNull().default(false),
  createdAt: created(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  auditId: text('audit_id').references(() => audits.id, { onDelete: 'cascade' }),
  level: text('level').notNull().default('info'),
  message: text('message').notNull(),
  createdAt: created(),
});
