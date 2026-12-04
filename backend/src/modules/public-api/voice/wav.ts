/**
 * Minimal RIFF/WAVE helpers to join the PCM segments returned for a long text.
 * Only uncompressed PCM with identical formats can be joined.
 */
interface WavParts {
  fmt: Buffer;
  data: Buffer;
}

function parseWav(buffer: Buffer): WavParts {
  if (buffer.length < 12 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a WAV file');
  }
  let offset = 12;
  let fmt: Buffer | undefined;
  let data: Buffer | undefined;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = Math.min(start + size, buffer.length);
    if (id === 'fmt ') fmt = buffer.subarray(start, end);
    if (id === 'data') data = buffer.subarray(start, end);
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error('WAV file without fmt or data chunk');
  return { fmt, data };
}

/** Concatenates WAV files that share the same format into one WAV file. */
export function concatWav(files: Buffer[]): Buffer {
  if (files.length === 0) throw new Error('No audio to join');
  if (files.length === 1) return files[0];
  const parts = files.map(parseWav);
  const fmt = parts[0].fmt;
  if (parts.some((part) => !part.fmt.equals(fmt))) throw new Error('WAV segments have different formats');
  const data = Buffer.concat(parts.map((part) => part.data));
  const header = Buffer.alloc(12 + 8 + fmt.length + 8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + 8 + fmt.length + 8 + data.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(fmt.length, 16);
  fmt.copy(header, 20);
  header.write('data', 20 + fmt.length, 'ascii');
  header.writeUInt32LE(data.length, 24 + fmt.length);
  return Buffer.concat([header, data]);
}
