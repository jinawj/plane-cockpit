/* 소리를 사이트용 파일로 줄이기: 크롬의 AudioEncoder로 AAC(ADTS)를 만든다. voices.mjs와 real-voices.mjs가 함께 쓴다.
   p는 http://localhost 페이지(보안 조건 때문에 빈 페이지에서는 AudioEncoder가 없다), y는 Float32Array, sr은 44100이나 48000 */
import { readFileSync } from 'node:fs';
export async function aac(p, y, sr = 48000) {
  const out = await p.evaluate(
    async ([s64, sr]) => {
      const f = new Float32Array(Uint8Array.from(atob(s64), (c) => c.charCodeAt(0)).buffer),
        parts = [];
      const E = new AudioEncoder({
        output: (c) => {
          const u = new Uint8Array(c.byteLength);
          c.copyTo(u);
          parts.push(...u);
        },
        error: (e) => console.error(e),
      });
      E.configure({
        codec: 'mp4a.40.2',
        sampleRate: sr,
        numberOfChannels: 1,
        bitrate: 96000,
        aac: { format: 'adts' },
      });
      E.encode(
        new AudioData({
          format: 'f32',
          sampleRate: sr,
          numberOfFrames: f.length,
          numberOfChannels: 1,
          timestamp: 0,
          data: f,
        }),
      );
      await E.flush();
      return parts;
    },
    [Buffer.from(y.buffer, y.byteOffset, y.byteLength).toString('base64'), sr],
  );
  if (out.length < 300) throw new Error('줄이기 실패');
  return Buffer.from(out);
}
// 길이(초): AAC 조각 하나가 1024표본
export const secs = (file) => {
  const b = readFileSync(file);
  let n = 0;
  for (let i = 0; i + 7 < b.length; n++) i += ((b[i + 3] & 3) << 11) | (b[i + 4] << 3) | (b[i + 5] >> 5);
  return +((n * 1024) / 48000).toFixed(1);
};
