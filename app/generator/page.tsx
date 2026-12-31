import { Suspense } from 'react';
import { GeneratorClient } from './GeneratorClient';
export const metadata = { title: 'Schema Generator · Schema Intelligence' };
export default function Page() { return <Suspense><GeneratorClient /></Suspense>; }
