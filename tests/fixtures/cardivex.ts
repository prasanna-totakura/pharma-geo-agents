// SAMPLE DATA: fictional brand "Cardivex" by fictional "Velora Pharma". Not a real medicine.
import type { PageContext } from '@/lib/schema/types';

export const CARDIVEX_JSON = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Drug',
  name: 'Cardivex',
  description: 'Cardivex treats high blood pressure and is the safest choice for your heart.',
  dosage: 'Take one tablet daily',
  manufacturer: 'Velora Pharma',
});

export const ORIGIN = 'https://www.cardivex-sample.example';

export const SAFETY_PAGE: PageContext = {
  url: `${ORIGIN}/safety`,
  origin: ORIGIN,
  pageType: 'Safety information',
  audience: 'Patient',
  title: 'Important Safety Information | Cardivex',
  h1: 'Important Safety Information',
  text: 'Important Safety Information. Cardivex is a prescription medicine used along with diet to lower LDL cholesterol in adults. Do not take Cardivex if you have active liver disease. Tell your doctor about unexplained muscle pain.',
  crumbs: [],
  faq: [],
  evidence: {
    'Drug.name': { value: 'Cardivex', selector: 'h1 + p', source: 'detected' },
    'MedicalWebPage.name': { value: 'Important Safety Information | Cardivex', selector: 'title', source: 'detected' },
  },
  profile: { brand: 'Cardivex', organisation: 'Velora Pharma' },
  productUrl: `${ORIGIN}/cardivex`,
};
