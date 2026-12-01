# Express consumer

This small Express server exposes a JSON-to-preview route using the framework-independent `renderChequeHtml` API. The package validates templates and escapes displayed text before generating markup.

```sh
npm ci --prefix examples
node examples/express/index.mjs
```

POST a measured template and cheque data to `/preview`. This sample binds to loopback and should not be exposed publicly without application-specific authentication, authorization, CSRF, and request validation.
