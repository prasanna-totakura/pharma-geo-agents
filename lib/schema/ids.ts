// Stable @id scheme (generator skill). The Drug @id is shared by every page about the brand.
export const orgId = (origin: string) => `${origin}/#organization`;
export const siteId = (origin: string) => `${origin}/#website`;
export const drugId = (productUrl: string) => `${productUrl.replace(/#.*$/, '')}#drug`;
export const pageId = (url: string) => `${url.replace(/#.*$/, '')}#webpage`;
export const nodeId = (url: string, frag: string) => `${url.replace(/#.*$/, '')}#${frag}`;
