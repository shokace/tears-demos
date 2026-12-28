// This browser host only accepts the exact, reviewed Skybreak Linux image.
// It reads the original x86-64 canvas entry in a private array. It has no OS,
// system calls, file APIs, generated code or facility for loading other games.
import { SLOT, CANVAS, WIDTH, HEIGHT, raster } from './raster.js?v=tears-f88cde2a';

const PIN = 'f88cde2aac2685ab2c689d82c436faf64445e6f8d880a4352b12bcec96bcf2a1';
const BYTES = 534000, OFFSET = 8064, LENGTH = 522240;
const STACK = 0x800000;
const MODE = (CANVAS + 0x580008) >> 2;

function roundEven(x) {
  const n = Math.round(x);
  return n - ((n & 1) && n - x === 0.5 ? 1 : 0);
}

export async function openSkybreak(file) {
  if (file.byteLength !== BYTES || !globalThis.crypto?.subtle) {
    throw new Error('This player needs the original Skybreak download and a secure page.');
  }
  const copy = new Uint8Array(file).slice();
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', copy));
  const digest = Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  if (digest !== PIN) throw new Error('The game download did not match this player.');
  const memory = new ArrayBuffer(STACK);
  const v = new DataView(memory), u = new Uint8Array(memory), s = new Int8Array(memory);
  const half = new Int16Array(memory), m = new Int32Array(memory);
  const f = new Float32Array(memory);
  if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) throw new Error('Unsupported pixel byte order.');
  u.set(copy.subarray(OFFSET, OFFSET + LENGTH), SLOT);
  const gfx = raster(memory);
  const xmm = new Float32Array(16), fp = new Float64Array(8);
  const high = new Int32Array(16);
  let ticks = 0;
  // Word indices 0..15 are the low halves of the integer registers. Guest
  // pointers fit in 32 bits. Paired coordinates use the full 64-bit moves.
  function step(buttons) {
    let pc = SLOT, depth = 0, result = 0, below = false, lt = false;
    m.fill(0, 0, 16);
    high.fill(0);
    m[7] = ++ticks;
    m[6] = buttons & 1023;
    m[2] = CANVAS;
    m[1] = 0x600000;
    m[4] = STACK - 8;
    m[m[4] >> 2] = -1;
    let budget = 500000;
    while (pc !== -1) {
      const ip = pc - SLOT;
      if (--budget <= 0 || (ip >>> 0) >= 0x5000) throw new Error('The game left its frame bounds.');
      // The same scan conversion, blending and blit primitives as the game.
      // Only hot drawing loops are accelerated. Geometry, motion, rules, menus
      // and control flow still run from the original instruction bytes.
      switch (ip) {
        case 0x137: gfx.expand(); pc = SLOT + 0x177; continue;
        case 0x200: gfx.rect(m[8], m[9], m[10], m[11], m[0]); break;
        case 0x280: gfx.rect(m[8], m[9], m[8]+m[10], m[9]+m[11], m[0]); break;
        case 0x300: gfx.face(m[6] >> 2, m[1], m[0]); break;
        case 0x500: gfx.lens(m[8], m[9], m[10], m[0]); break;
        case 0x600: gfx.mask(m[8], m[9], m[10], m[0]); break;
        case 0x1c00: gfx.band(m[8], m[9], m[10], m[11], m[0], m[2]); break;
        case 0x1d00: m[0] = gfx.mix(m[0], m[2], m[1]); break;
        case 0x1e00: gfx.slope(m[8], m[9], m[10], m[11], (m[3] - 128) >> 2, m[0], m[2]); break;
        case 0x4c00: gfx.shade(); break;
        default: {
          let op = u[pc++], rex = 0;
          if (op === 0xf3 || op === 0x66) op = u[pc++];
          if ((op & 0xf0) === 0x40) { rex = op; op = u[pc++]; }
          if (op === 0x0f) op = 256 + u[pc++];
          const reg = (op & 7) | ((rex & 1) << 3);
          if (op >= 0xb8 && op <= 0xbf) {
            m[reg] = v.getInt32(pc,true); high[reg] = 0; pc += 4; continue;
          }
          if (op >= 0x50 && op < 0x58) {
            m[4] -= 8; m[m[4] >> 2] = m[reg]; m[(m[4] >> 2)+1] = high[reg]; continue;
          }
          if (op >= 0x58 && op < 0x60) {
            m[reg] = m[m[4] >> 2]; high[reg] = m[(m[4] >> 2)+1]; m[4] += 8; continue;
          }
          if ((op >= 0x70 && op <= 0x7f) || (op >= 0x180 && op <= 0x18f)) {
            const delta = op < 256 ? s[pc] : v.getInt32(pc,true);
            pc += op < 256 ? 1 : 4;
            let taken;
            switch (op & 15) {
              case 3: taken = !below; break;
              case 4: taken = result === 0; break;
              case 5: taken = result !== 0; break;
              case 7: taken = !below && result !== 0; break;
              case 9: taken = result >= 0; break;
              case 12: taken = lt; break;
              case 13: taken = !lt; break;
              case 14: taken = lt || result === 0; break;
              case 15: taken = !lt && result !== 0; break;
              default: throw new Error('Unexpected branch');
            }
            if (taken) pc += delta;
            continue;
          }
          switch (op) {
            case 0xc3: pc = m[m[4] >> 2]; m[4] += 8; continue;
            case 0x6a: m[4] -= 8; m[m[4] >> 2] = s[pc++]; m[(m[4] >> 2)+1] = 0; continue;
            case 0xeb: pc += s[pc] + 1; continue;
            case 0xe8: m[4] -= 8; m[m[4] >> 2] = pc + 4; // fall through
            case 0xe9: pc += v.getInt32(pc,true) + 4; continue;
            case 0x99: m[2] = m[0] >> 31; continue;
            case 0xab: m.fill(m[0],m[7] >> 2,(m[7] >> 2)+m[1]); m[7] += 4*m[1]; m[1] = 0; continue;
          }
          if (op === 0x05 || op === 0x25 || op === 0x2d || op === 0x35 || op === 0x3d || op === 0xa9) {
            const imm = v.getInt32(pc,true); pc += 4;
            if (op === 0x3d) {
              lt = m[0] < imm; below = (m[0]>>>0) < (imm>>>0); result = (m[0]-imm)|0;
            } else {
              result = op === 5 ? (m[0]+imm)|0 : op === 0x2d ? (m[0]-imm)|0 :
                       op === 0x35 ? m[0]^imm : m[0]&imm;
              if (op !== 0xa9) m[0] = result;
              lt = result < 0; below = false;
            }
            continue;
          }

          // Decode the register / effective address directly on each instruction.
          const modrm = u[pc++], mod = modrm >> 6, field = (modrm >> 3) & 7;
          const rd = field | ((rex & 4) << 1), rm = (modrm & 7) | ((rex & 1) << 3);
          let address;
          if (mod === 3) address = rm * 4;
          else {
            if ((rm & 7) === 4) {
              const sib = u[pc++], index = ((sib >> 3)&7) | ((rex & 2) << 2);
              const base = (sib & 7) | ((rex & 1) << 3);
              address = m[base] + (index === 4 ? 0 : m[index] << (sib >> 6));
            } else if ((rm & 7) === 5 && mod === 0) {
              address = pc + 4 + v.getInt32(pc,true); pc += 4;
            } else address = m[rm];
            if (mod === 1) address += s[pc++];
            else if (mod === 2) { address += v.getInt32(pc,true); pc += 4; }
          }
          const at = address >> 2, value = m[at];
          switch (op) {
            case 0x11f: continue;
            case 0x8d: m[rd] = address; high[rd] = 0; continue;
            case 0x8b:
              m[rd] = value;
              high[rd] = (rex & 8) ? (mod === 3 ? high[rm] : m[at+1]) : 0;
              continue;
            case 0x89:
              m[at] = m[rd];
              if (mod === 3) high[rm] = (rex & 8) ? high[rd] : 0;
              else if (rex & 8) m[at+1] = high[rd];
              continue;
            case 0xc7: m[at] = v.getInt32(pc,true); pc += 4; continue;
            case 0x1bf: m[rd] = half[address >> 1]; continue;
            case 0x1be: m[rd] = s[rm === 6 ? 9 : address]; continue;
            case 0x1b6: m[rd] = u[address]; continue;
            case 0x194: u[address] = +(result === 0); continue;
            case 0x14f: if (!lt && result !== 0) m[rd] = value; continue;
            case 0x14c: if (lt) m[rd] = value; continue;
            case 0x39: case 0x3b: {
              const a = op === 0x39 ? value : m[rd], b = op === 0x39 ? m[rd] : value;
              result = (a-b)|0; lt = a < b; below = (a>>>0) < (b>>>0); continue;
            }
            case 0x81: case 0x83: {
              const b = op === 0x81 ? v.getInt32(pc,true) : s[pc]; pc += op === 0x81 ? 4 : 1;
              if (field === 7) {
                result = (value-b)|0; lt = value < b; below = (value>>>0) < (b>>>0); continue;
              }
              result = field === 0 ? (value+b)|0 : field === 4 ? value&b : (value-b)|0;
              m[at] = result; break;
            }
            case 0x01: result = (value+m[rd])|0; m[at] = result; break;
            case 0x03: result = (m[rd]+value)|0; m[rd] = result; break;
            case 0x29: result = (value-m[rd])|0; m[at] = result; break;
            case 0x2b: result = (m[rd]-value)|0; m[rd] = result; break;
            case 0x31: result = m[at] ^= m[rd]; break;
            case 0x33: result = m[rd] ^= value; break;
            case 0x21: result = m[at] &= m[rd]; break;
            case 0x85: result = value & m[rd]; break;
            case 0xf6: result = u[address] & u[pc++]; break;
            case 0xf7:
              if (field === 0) { result = value & v.getInt32(pc,true); pc += 4; break; }
              if (field === 3) { result = (-value)|0; m[at] = result; break; }
              if ((field !== 6 && field !== 7) || !value) throw new Error('Invalid division');
              // All dividends here are zero- or sign-extended 32-bit values.
              {
                const a = field === 6 ? m[0]>>>0 : m[0], b = field === 6 ? value>>>0 : value;
                m[0] = (a / b)|0; m[2] = a % b;
              }
              continue;
            case 0x69: m[rd] = Math.imul(value, v.getInt32(pc,true)); pc += 4; continue;
            case 0x6b: m[rd] = Math.imul(value, s[pc++]); continue;
            case 0x1af: m[rd] = Math.imul(m[rd], value); continue;
            case 0xff:
              if (field === 2 || field === 4) {
                if (field === 2) { m[4] -= 8; m[m[4] >> 2] = pc; }
                pc = value; continue;
              }
              result = (value + (field === 0 ? 1 : -1))|0;
              m[at] = result; break;
            case 0xc1: case 0xd1: {
              const n = op === 0xc1 ? u[pc++] : 1;
              if (field === 0) { m[at] = (value << n) | (value >>> (32-n)); continue; }
              result = field === 4 ? value << n : field === 5 ? value >>> n : value >> n;
              m[at] = result; break;
            }
            case 0x110: xmm[rd] = f[at]; continue;
            case 0x111: f[at] = xmm[rd]; continue;
            case 0x128: xmm[rd] = xmm[rm]; continue;
            case 0x12a: xmm[rd] = value; continue;
            case 0x12d: m[rd] = roundEven(xmm[rm]); continue;
            case 0x151: xmm[rd] = Math.sqrt(xmm[rm]); continue;
            case 0x158: xmm[rd] += mod === 3 ? xmm[rm] : f[at]; continue;
            case 0x159: xmm[rd] *= mod === 3 ? xmm[rm] : f[at]; continue;
            case 0x15c: xmm[rd] -= mod === 3 ? xmm[rm] : f[at]; continue;
            case 0x15e: xmm[rd] /= mod === 3 ? xmm[rm] : f[at]; continue;
            case 0xdb:
              if (field === 0) fp[depth++] = value;
              else m[at] = roundEven(fp[--depth]);
              continue;
            case 0xd8:
              if (field === 0) fp[depth-1] += f[at];
              else fp[depth-1] *= f[at];
              continue;
            case 0xde: depth--; fp[depth-1] += fp[depth]; continue;
            case 0xd9:
              if (modrm === 0xfb) {
                const a = fp[depth-1];
                fp[depth-1] = Math.sin(a);
                fp[depth++] = Math.cos(a);
              } else if (modrm === 0xfe) fp[depth-1] = Math.sin(fp[depth-1]);
              else if (field === 0) fp[depth++] = f[at];
              else f[at] = fp[--depth];
              continue;
            default: throw new Error('Unsupported instruction at ' + ip.toString(16));
          }
          lt = result < 0;
          below = false;
          continue;
        }
      }
      pc = m[m[4] >> 2]; m[4] += 8;
    }
    if (m[4] !== STACK || depth) throw new Error('Unbalanced frame');
    return m[MODE];
  }

  return { step, pixels: gfx.rgba, width: WIDTH, height: HEIGHT, get mode(){ return m[MODE]; } };
}
