'use client';
export function PrintButton() {
  return <button className="btn sm pri" onClick={() => window.print()}>Print / save as PDF</button>;
}
