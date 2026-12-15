/**
 * Pictures to try Mosaica with before choosing a photo of your own: bold
 * shapes in a few colours, which make clean puzzles in every mode.
 */
export type SampleId = 'cat' | 'balloon' | 'flower';

const petals = Array.from({ length: 12 }, (_, i) => `<ellipse cx="50" cy="22" rx="7" ry="15" fill="#f6c431" transform="rotate(${i * 30} 50 40)"/>`).join('');

export const SAMPLES: Record<SampleId, string> = {
  cat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#cfe8f3"/>
    <path d="M20 44 L24 12 L44 30 Z M80 44 L76 12 L56 30 Z" fill="#cf6a24"/>
    <path d="M26 34 L27 20 L38 30 Z M74 34 L73 20 L62 30 Z" fill="#f4b6b0"/>
    <ellipse cx="50" cy="56" rx="34" ry="30" fill="#cf6a24"/>
    <path d="M38 30 Q50 24 62 30 L58 40 Q50 36 42 40 Z" fill="#a9521a"/>
    <ellipse cx="50" cy="68" rx="18" ry="13" fill="#fbf3e6"/>
    <ellipse cx="37" cy="51" rx="8" ry="9" fill="#fbf3e6"/>
    <ellipse cx="63" cy="51" rx="8" ry="9" fill="#fbf3e6"/>
    <ellipse cx="37" cy="52" rx="5" ry="7" fill="#22303a"/>
    <ellipse cx="63" cy="52" rx="5" ry="7" fill="#22303a"/>
    <circle cx="38.5" cy="49.5" r="1.6" fill="#fff"/>
    <circle cx="64.5" cy="49.5" r="1.6" fill="#fff"/>
    <path d="M45 61 L55 61 L50 67 Z" fill="#e4677a"/>
    <path d="M50 67 Q46 73 41 71 M50 67 Q54 73 59 71" stroke="#22303a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  </svg>`,
  balloon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#a9d8f5"/>
    <ellipse cx="18" cy="78" rx="16" ry="7" fill="#fff"/><ellipse cx="28" cy="74" rx="11" ry="7" fill="#fff"/>
    <ellipse cx="84" cy="30" rx="13" ry="6" fill="#fff"/><ellipse cx="76" cy="27" rx="9" ry="6" fill="#fff"/>
    <clipPath id="b"><path d="M50 8 C74 8 82 28 74 46 C68 58 58 62 56 70 L44 70 C42 62 32 58 26 46 C18 28 26 8 50 8 Z"/></clipPath>
    <g clip-path="url(#b)">
      <rect x="20" y="0" width="60" height="80" fill="#e4472e"/>
      <rect x="34" y="0" width="10" height="80" fill="#f6c431"/>
      <rect x="56" y="0" width="10" height="80" fill="#f6c431"/>
      <rect x="20" y="0" width="7" height="80" fill="#2e6fb7"/><rect x="73" y="0" width="7" height="80" fill="#2e6fb7"/>
    </g>
    <path d="M44 70 L45 80 M56 70 L55 80" stroke="#6b4a2b" stroke-width="1.5"/>
    <rect x="43" y="80" width="14" height="10" rx="2" fill="#8a5a2b"/>
  </svg>`,
  flower: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#fdf3dc"/>
    <path d="M50 52 L50 96" stroke="#3f8a3a" stroke-width="5"/>
    <path d="M50 78 C38 66 26 68 22 74 C30 80 42 82 50 78 Z M50 70 C60 58 74 58 78 64 C70 72 58 74 50 70 Z" fill="#4fa547"/>
    ${petals}
    <circle cx="50" cy="40" r="13" fill="#7a4a24"/>
    <circle cx="46" cy="36" r="2" fill="#a26a36"/><circle cx="54" cy="38" r="2" fill="#a26a36"/><circle cx="49" cy="45" r="2" fill="#a26a36"/>
  </svg>`,
};

/** A sample drawn as a PNG file, as if it had been chosen from disk. */
export async function sampleFile(id: SampleId, name: string): Promise<File> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLES[id])}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 600;
  canvas.getContext('2d')!.drawImage(img, 0, 0, 600, 600);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
  return new File([blob], `${name}.png`, { type: 'image/png' });
}

export const sampleUrl = (id: SampleId) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLES[id])}`;
