// Jest 27 doesn't expose this Node.js global to tests, and undici needs it.
const {ReadableStream} = require('stream/web')

globalThis.ReadableStream = ReadableStream
