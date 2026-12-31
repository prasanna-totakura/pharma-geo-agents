// Server-side configuration. Never log secret values.
export const config = {
  model: () => process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-5-5',
  llmEnabled: () => !!process.env.ANTHROPIC_API_KEY?.trim(),
  competitorsEnabled: () => process.env.FEATURE_COMPETITORS === 'true',
  userAgent: () => process.env.CRAWL_USER_AGENT?.trim() || 'SchemaIntelligenceBot/0.1 (+structured-data audit; respects robots.txt)',
  pageLimit: () => Math.min(Math.max(Number(process.env.CRAWL_PAGE_LIMIT) || 25, 1), 200),
};
