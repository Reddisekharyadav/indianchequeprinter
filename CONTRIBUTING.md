# Contributing

## Proposing a measured bank layout

Bank templates shipped by this package are blank and unverified. Do not infer field coordinates from screenshots, websites, or another bank's cheque.

1. Measure the physical cheque leaf width and height in millimeters. Record the measurement method and date.
2. With the leaf oriented as it will be printed, measure each field's top-left X/Y position from the same origin. Record optional field width/height and the measurement precision.
3. Use synthetic values in tests. Do not commit a cheque image, signature, account number, cheque number, MICR data, payee details, or other personal or financial data.
4. Create a `MeasuredLayoutFixture` with a unique fixture ID, measurement source description, date, exact dimensions, and field coordinates.
5. Add a test that calls `verifyLayoutAgainstFixture` and asserts that a changed dimension or field coordinate is rejected.
6. Submit the template and test for review. A fixture documents the evidence; it does not independently prove the source sample was authentic or representative.

No measured physical bank layouts are currently included. Keep `verified: false` until maintainers review the measurement evidence and test.

## Development

```sh
npm ci
npm test
npm ci --prefix examples
npm run --prefix examples build
```

Never include credentials or real cheque data in a pull request, test fixture, issue, or log.
