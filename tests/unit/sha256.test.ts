import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../../src/lib/sha256';

const encode = (value: string) => new TextEncoder().encode(value);

describe('sha256', () => {
  it('matches the published FIPS 180-4 vectors', () => {
    expect(sha256Hex(encode(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(sha256Hex(encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256Hex(encode('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    );
  });

  it('hashes binary input and long bodies deterministically', () => {
    const bytes = new Uint8Array(1024);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = index % 251;
    const first = sha256Hex(bytes);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(sha256Hex(bytes)).toBe(first);
    bytes[0] = 255;
    expect(sha256Hex(bytes)).not.toBe(first);
  });
});
