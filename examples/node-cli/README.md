# Node.js CLI consumer

This minimal Node.js example imports the published package API, accepts caller-measured dimensions from command-line arguments, formats a rupee amount, and generates print-preview HTML without assuming any bank coordinates.

```sh
npm ci --prefix examples
node examples/node-cli/index.mjs 203 92
```

The dimensions above are only a sample baseline. Measure the physical cheque and pass its actual size before using it for printing.
