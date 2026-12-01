'use client';

import { useState, useTransition } from 'react';
import { createBlankChequePdf } from './actions';

export default function Home() {
  const [widthMm, setWidthMm] = useState('203');
  const [heightMm, setHeightMm] = useState('92');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  function download() {
    startTransition(() => {
      void createBlankChequePdf(Number(widthMm), Number(heightMm)).then((values) => {
        const bytes = Uint8Array.from(values);
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'measured-cheque.pdf';
        link.click();
        URL.revokeObjectURL(url);
        setMessage('Blank PDF generated at the configured dimensions.');
      }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'PDF generation failed.'));
    });
  }

  return <main>
    <h1>Next.js cheque PDF integration</h1>
    <p>Enter measured dimensions. This example creates a blank layout and adds no bank coordinates.</p>
    <label>Width (mm) <input type="number" value={widthMm} onChange={(event) => setWidthMm(event.target.value)} /></label>
    <label>Height (mm) <input type="number" value={heightMm} onChange={(event) => setHeightMm(event.target.value)} /></label>
    <button disabled={pending} onClick={download}>{pending ? 'Generating…' : 'Generate PDF'}</button>
    <p role="status">{message}</p>
  </main>;
}
