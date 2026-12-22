import { TextEncoder, TextDecoder } from "util";
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
Object.defineProperty(global, "crypto", {
  value: require("crypto").webcrypto,
  configurable: true,
});
