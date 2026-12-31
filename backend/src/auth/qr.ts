/**
 * Zero-dependency ISO/IEC 18004 QR Code (Byte mode, Error Correction Level L, Versions 1-10)
 * SVG generator for TOTP otpauth:// URIs.
 * Generates QR codes strictly on the server so TOTP secrets are NEVER sent to third-party APIs.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a]! + GF_LOG[b]!) % 255]!;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ poly[j]!;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ (rem[0] ?? 0);
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j += 1) {
      rem[j] = (rem[j] ?? 0) ^ gfMul(gen[j + 1]!, factor);
    }
  }
  return rem;
}

interface QrVersionSpec {
  readonly version: number;
  readonly totalCodewords: number;
  readonly ecPerBlock: number;
  readonly blocksGroup1: number;
  readonly dataPerBlock1: number;
  readonly blocksGroup2: number;
  readonly dataPerBlock2: number;
  readonly alignCoords: readonly number[];
}

// ISO/IEC 18004 EC Level L specs for Versions 1–10 (supports up to 271 bytes)
const QR_VERSIONS_L: readonly QrVersionSpec[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 7, blocksGroup1: 1, dataPerBlock1: 19, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 10, blocksGroup1: 1, dataPerBlock1: 34, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 15, blocksGroup1: 1, dataPerBlock1: 55, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 20, blocksGroup1: 1, dataPerBlock1: 80, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 26, blocksGroup1: 1, dataPerBlock1: 108, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 18, blocksGroup1: 2, dataPerBlock1: 68, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 20, blocksGroup1: 2, dataPerBlock1: 78, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 24, blocksGroup1: 2, dataPerBlock1: 97, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecPerBlock: 30, blocksGroup1: 2, dataPerBlock1: 116, blocksGroup2: 0, dataPerBlock2: 0, alignCoords: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecPerBlock: 18, blocksGroup1: 2, dataPerBlock1: 68, blocksGroup2: 2, dataPerBlock2: 69, alignCoords: [6, 28, 50] },
];

// Format info bits for EC Level L (01) with mask pattern 0 (000): 111011111000100
const FORMAT_BITS_L_MASK0 = 0b111011111000100;

// Version info bits for Versions 7-10
const VERSION_INFO_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

function selectVersion(byteLen: number): QrVersionSpec {
  for (const spec of QR_VERSIONS_L) {
    const dataCapacity =
      spec.blocksGroup1 * spec.dataPerBlock1 + spec.blocksGroup2 * spec.dataPerBlock2;
    const headerBits = spec.version <= 9 ? 12 : 20; // 4-bit mode + 8/16-bit length
    const usableBytes = Math.floor((dataCapacity * 8 - headerBits - 4) / 8);
    if (byteLen <= usableBytes) {
      return spec;
    }
  }
  throw new Error('QR payload exceeds supported Version 10 capacity.');
}

function encodeDataCodewords(payload: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const dataCapacity =
    spec.blocksGroup1 * spec.dataPerBlock1 + spec.blocksGroup2 * spec.dataPerBlock2;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(payload.length, spec.version <= 9 ? 8 : 16);
  for (const b of payload) {
    pushBits(b, 8);
  }

  const maxBits = dataCapacity * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(dataCapacity);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let b = 0; b < 8; b += 1) v = (v << 1) | (bits[i + b] ?? 0);
    codewords[byteIdx++] = v;
  }

  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < dataCapacity) {
    codewords[byteIdx++] = pads[padIdx % 2]!;
    padIdx += 1;
  }
  return codewords;
}

function interleaveBlocks(data: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.blocksGroup1; i += 1) {
    const block = data.subarray(offset, offset + spec.dataPerBlock1);
    offset += spec.dataPerBlock1;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.blocksGroup2; i += 1) {
    const block = data.subarray(offset, offset + spec.dataPerBlock2);
    offset += spec.dataPerBlock2;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeRemainder(block, spec.ecPerBlock));
  }

  const result = new Uint8Array(spec.totalCodewords);
  let idx = 0;
  const maxDataLen = Math.max(spec.dataPerBlock1, spec.dataPerBlock2);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) result[idx++] = block[i]!;
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const ec of ecBlocks) {
      result[idx++] = ec[i]!;
    }
  }
  return result;
}

export function generateQrMatrix(text: string): boolean[][] {
  const payload = new TextEncoder().encode(text);
  const spec = selectVersion(payload.length);
  const size = spec.version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r]![c] = dark;
    isFunc[r]![c] = true;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const dark =
          dr >= 0 &&
          dr <= 6 &&
          dc >= 0 &&
          dc <= 6 &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r0 + dr, c0 + dc, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const r of spec.alignCoords) {
    for (const c of spec.alignCoords) {
      if (isFunc[r]?.[c]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist === 0 || dist === 2);
        }
      }
    }
  }

  // Reserve & write format info (EC L, Mask 0)
  for (let i = 0; i <= 5; i += 1) {
    const bit = ((FORMAT_BITS_L_MASK0 >>> i) & 1) === 1;
    setFunc(8, i, bit);
    setFunc(size - 1 - i, 8, bit);
  }
  setFunc(8, 7, ((FORMAT_BITS_L_MASK0 >>> 6) & 1) === 1);
  setFunc(8, 8, ((FORMAT_BITS_L_MASK0 >>> 7) & 1) === 1);
  setFunc(7, 8, ((FORMAT_BITS_L_MASK0 >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i += 1) {
    const bit = ((FORMAT_BITS_L_MASK0 >>> i) & 1) === 1;
    setFunc(14 - i, 8, bit);
  }
  for (let i = 0; i < 8; i += 1) {
    const bit = ((FORMAT_BITS_L_MASK0 >>> (14 - i)) & 1) === 1;
    setFunc(8, size - 1 - i, bit);
  }
  setFunc(size - 8, 8, true); // Dark module

  // Version info for versions >= 7
  const verBits = VERSION_INFO_BITS[spec.version];
  if (verBits !== undefined) {
    for (let i = 0; i < 18; i += 1) {
      const bit = ((verBits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place interleaved codewords using Mask 0: (r + c) % 2 === 0
  const data = encodeDataCodewords(payload, spec);
  const full = interleaveBlocks(data, spec);
  let bitIdx = 0;
  const totalBits = full.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (isFunc[r]?.[c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = (((full[bitIdx >>> 3] ?? 0) >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        if ((r + c) % 2 === 0) dark = !dark;
        modules[r]![c] = dark;
      }
    }
    upward = !upward;
  }

  return modules;
}

/**
 * Renders a self-contained SVG data URI for the given otpauth:// URI.
 */
export function generateQrSvgDataUri(text: string): string {
  const matrix = generateQrMatrix(text);
  const quietZone = 4;
  const dim = matrix.length + quietZone * 2;
  const rects: string[] = [];

  for (let r = 0; r < matrix.length; r += 1) {
    const row = matrix[r]!;
    for (let c = 0; c < row.length; c += 1) {
      if (row[c]) {
        rects.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${rects.join('')}" fill="#0f172a"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}
