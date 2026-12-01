# Next.js App Router consumer

The App Router example uses a server action to create a blank PDF with `indianchequeprinter/pdf`, then downloads it in the client component. It accepts dimensions from the user and includes no assumed bank field positions.

```sh
npm ci --prefix examples
npm run --prefix examples build
```

The `203 × 92 mm` initial values are an unverified baseline; confirm measurements from the physical leaf. PDF generation uses the optional `pdf-lib` integration.
