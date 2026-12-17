// Fastest Bulk IBAN Checksum Validator (ISO 13616 mod-97), pure Node stdlib.
// One pass over the input bytes. Spaces are skipped and a-z upper-cased as
// they come; the rearranged number is never built: the body (chars from
// position 4 on) is reduced mod 97 while scanning, and the head (first 4
// chars, always 6 expanded digits when the pattern holds) is folded in at
// the end via 10^6 mod 97 = 27, so total = body * 27 + head (mod 97).
// A line that is already known invalid (bad char, letter in the check
// digits, more than 34 non-space chars, fewer than 2 leading letters) is
// abandoned to a native newline search instead of being scanned byte by byte.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let id = '';
for (let k = 0; k < names.length; k++) {
  if (names[k].endsWith('.in')) { id = names[k].slice(0, -3); break; }
}
const buf = readFileSync(inDir + '/' + id + '.in');
const len = buf.length;

// Output is at most 11 bytes per line; lines average far more input than
// that, so twice the input size is generous. Grow only if ever needed.
let cap = len * 2 + 64;
let out = Buffer.allocUnsafe(cap);
let o = 0;

let i = 0;
while (i < len) {
  if (o + 11 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
    cap *= 2;
  }
  // First non-space byte: must be an ASCII letter for a CC answer.
  let c = buf[i];
  while (c === 32) { i++; c = buf[i]; }
  let u = c & 223;
  if (u < 65 || u > 90) {
    // XX INVALID (also covers empty line: c is the newline itself)
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    const nl = buf.indexOf(10, i);
    i = nl === -1 ? len : nl + 1;
    continue;
  }
  const cc0 = u;
  i++;
  c = buf[i];
  while (c === 32) { i++; c = buf[i]; }
  u = c & 223;
  if (u < 65 || u > 90) {
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    const nl = buf.indexOf(10, i);
    i = nl === -1 ? len : nl + 1;
    continue;
  }
  const cc1 = u;
  i++;
  // Check digits: positions 2 and 3 must be digits. The i >= len guard
  // keeps a final line without its LF (never in the tests) from reading
  // past the buffer and turning head into NaN.
  let head = (cc0 - 55) * 100 + (cc1 - 55);
  let bad = 0;
  for (let p = 0; p < 2; p++) {
    c = buf[i];
    while (c === 32) { i++; c = buf[i]; }
    if (i >= len || c < 48 || c > 57) { bad = 1; break; }
    head = head * 10 + (c - 48);
    i++;
  }
  let rem = 0;
  let n = 4;
  if (!bad) {
    // Body: positions 4.. must be [A-Z0-9]; fold into rem mod 97.
    // Reducing once rem passes 1e7 keeps it in fast integer range.
    for (;;) {
      c = buf[i];
      if (c === 10 || i >= len) break;
      i++;
      if (c === 32) continue;
      n++;
      if (n > 34) { bad = 1; break; }
      if (c >= 48 && c <= 57) {
        rem = rem * 10 + (c - 48);
      } else {
        u = c & 223;
        if (u < 65 || u > 90) { bad = 1; break; }
        rem = rem * 100 + (u - 55);
      }
      if (rem >= 10000000) rem %= 97;
    }
  }
  const valid = !bad && n >= 15 && (rem * 27 + head) % 97 === 1;
  out[o] = cc0; out[o + 1] = cc1; out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73;
    out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
  if (bad) {
    const nl = buf.indexOf(10, i);
    i = nl === -1 ? len : nl + 1;
  } else {
    i++; // skip the newline (or step past end)
  }
}
writeFileSync(outDir + '/' + id + '.out', out.subarray(0, o));
