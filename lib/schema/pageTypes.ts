// Page types and recommended schema types (generator skill, step 1).
export const PAGE_TYPES = [
  'Corporate homepage', 'Branded medicine', 'Prescribing information', 'Safety information', 'Disease education', 'FAQ',
  'Clinical study', 'HCP resource', 'Video', 'About', 'Savings / access', 'Other',
] as const;
export type PageType = (typeof PAGE_TYPES)[number];

/**
 * Recommended types per page type, from the Pharma & Medical Schema Library (docs/pharma-medical-schema-library.md),
 * Part 21 mapping matrix. Primary types are always recommended; supporting types only when the page shows evidence
 * (a visible FAQ, a PI link, an ISI section, an AE reporting line, ...). Gated medical values stay empty until MLR approval.
 * Never Product/Offer on Rx pages (R7); never Review/AggregateRating on an Rx Drug (R6).
 */
export const RECOMMEND: Record<PageType, { primary: string[]; supporting: string[] }> = {
  // Part 21 row: corporate homepage → Organization + WebSite (+ ContactPoint, R9).
  'Corporate homepage': { primary: ['Organization', 'WebSite'], supporting: ['WebPage', 'ContactPoint'] },
  // Row: brand homepage / product page → MedicalWebPage → Drug, MedicalTherapy wrapper (C2), MedicalCondition,
  // DigitalDocument (PI, H7), Organization + AE ContactPoint (R9), BreadcrumbList, FAQPage when Q&A is visible (H2).
  'Branded medicine': { primary: ['MedicalWebPage', 'Drug'], supporting: ['MedicalTherapy', 'MedicalCondition', 'ApprovedIndication', 'DigitalDocument', 'FAQPage', 'Organization', 'ContactPoint', 'BreadcrumbList'] },
  // Row: PI page → DigitalDocument about the Drug, label sections gated.
  'Prescribing information': { primary: ['MedicalWebPage', 'Drug'], supporting: ['DigitalDocument', 'MedicalTherapy', 'DrugStrength', 'ApprovedIndication', 'MedicalContraindication', 'DoseSchedule', 'Organization', 'ContactPoint', 'BreadcrumbList'] },
  // Row: safety / ISI page → MedicalWebPage → Drug (warning, R3) + MedicalTherapy with adverse outcomes (C2).
  'Safety information': { primary: ['MedicalWebPage', 'Drug', 'MedicalTherapy'], supporting: ['MedicalContraindication', 'DigitalDocument', 'ContactPoint', 'FAQPage', 'BreadcrumbList'] },
  // Row: disease education → MedicalWebPage → MedicalCondition (no Drug on unbranded pages, R4).
  'Disease education': { primary: ['MedicalWebPage', 'MedicalCondition'], supporting: ['FAQPage', 'Person', 'MedicalTest', 'BreadcrumbList'] },
  FAQ: { primary: ['FAQPage'], supporting: ['MedicalWebPage', 'BreadcrumbList'] },
  // Row: efficacy / trial results → MedicalTrial + Drug, with fair balance.
  'Clinical study': { primary: ['MedicalWebPage', 'MedicalTrial'], supporting: ['Drug', 'MedicalTherapy', 'MedicalCondition', 'Organization', 'BreadcrumbList'] },
  // Row: HCP dosing / resources → Drug + DoseSchedule, PI DigitalDocument.
  'HCP resource': { primary: ['MedicalWebPage', 'Drug'], supporting: ['MedicalTherapy', 'DrugStrength', 'ApprovedIndication', 'MedicalContraindication', 'DoseSchedule', 'DigitalDocument', 'FAQPage', 'BreadcrumbList'] },
  Video: { primary: ['VideoObject'], supporting: ['MedicalWebPage', 'Person', 'BreadcrumbList'] },
  About: { primary: ['AboutPage', 'Organization'], supporting: ['Person', 'ContactPoint'] },
  // Row: savings / support → WebPage → Service + ContactPoint (no Offer on Rx pages).
  'Savings / access': { primary: ['WebPage', 'Service'], supporting: ['ContactPoint', 'FAQPage', 'DigitalDocument', 'Organization', 'BreadcrumbList'] },
  Other: { primary: ['WebPage'], supporting: ['FAQPage', 'Organization', 'BreadcrumbList'] },
};
