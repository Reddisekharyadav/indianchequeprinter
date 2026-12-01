import React from 'react';
import { createRoot } from 'react-dom/client';
import { getBankLayout } from 'indianchequeprinter/layouts';
import { ChequePreview } from 'indianchequeprinter/react';

const scaffold = getBankLayout('SBI');

function App() {
  return <main>
    <h1>Billing system cheque preview</h1>
    <p>{scaffold.bank}: {scaffold.verified ? 'verified' : 'blank, unverified layout scaffold'}</p>
    <ChequePreview template={scaffold.template} data={{ payee: 'Example supplier', amount: 1250 }} />
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
