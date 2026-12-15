// Page types and recommended schema types (generator skill, step 1).
export const PAGE_TYPES = [
  'Corporate homepage', 'Branded medicine', 'Prescribing information', 'Safety information', 'Disease education', 'FAQ',
  'Clinical study', 'HCP resource', 'Video', 'About', 'Savings / access', 'Other',
] as const;
export type PageType = (typeof PAGE_TYPES)[number];

export const RECOMMEND: Record<PageType, { primary: string[]; supporting: string[] }> = {
  'Corporate homepage': { primary: ['Organization', 'WebSite'], supporting: ['WebPage'] },
  'Branded medicine': { primary: ['MedicalWebPage', 'Drug'], supporting: ['Organization', 'BreadcrumbList', 'MedicalCondition', 'ApprovedIndication'] },
  'Prescribing information': { primary: ['MedicalWebPage', 'Drug'], supporting: ['DrugStrength', 'ApprovedIndication', 'MedicalContraindication', 'DoseSchedule', 'Organization', 'BreadcrumbList'] },
  'Safety information': { primary: ['MedicalWebPage', 'Drug'], supporting: ['MedicalContraindication', 'BreadcrumbList'] },
  'Disease education': { primary: ['MedicalWebPage', 'MedicalCondition'], supporting: ['Person', 'BreadcrumbList', 'MedicalTest'] },
  FAQ: { primary: ['FAQPage'], supporting: ['MedicalWebPage', 'BreadcrumbList'] },
  'Clinical study': { primary: ['MedicalWebPage', 'MedicalTrial'], supporting: ['Drug', 'MedicalCondition', 'Organization', 'BreadcrumbList'] },
  'HCP resource': { primary: ['MedicalWebPage', 'Drug'], supporting: ['DrugStrength', 'ApprovedIndication', 'MedicalContraindication', 'DoseSchedule', 'BreadcrumbList'] },
  Video: { primary: ['VideoObject'], supporting: ['MedicalWebPage', 'Person', 'BreadcrumbList'] },
  About: { primary: ['AboutPage', 'Organization'], supporting: ['Person'] },
  'Savings / access': { primary: ['WebPage'], supporting: ['Organization', 'BreadcrumbList'] },
  Other: { primary: ['WebPage'], supporting: ['Organization', 'BreadcrumbList'] },
};
