import type { WhodunitObjectKind } from '../../types';

const INK = '#2b2b2b';

/** A thing in the flat, drawn in a box one cell high and `w` cells wide. */
export function ObjectIcon({ kind, w = 1 }: { kind: WhodunitObjectKind; w?: number }) {
  const s = { fill: 'none', stroke: INK, strokeWidth: 0.035, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (kind) {
    case 'bread':
      return (
        <g {...s}>
          <ellipse cx={0.5} cy={0.58} rx={0.33} ry={0.24} fill="#e3b574" />
          <path d="M.27 .56Q.34 .4 .43 .52M.42 .5Q.5 .34 .58 .5M.57 .52Q.66 .4 .73 .56" stroke="#8a5a22" />
          <path d="M.3 .72Q.5 .8 .7 .72" stroke="#b98443" />
        </g>
      );
    case 'crochet':
      return (
        <g {...s}>
          <path d="M.56 .44L.83 .19q.07 -.03 .03 .05" stroke="#666" strokeWidth={0.045} />
          <circle cx={0.44} cy={0.6} r={0.25} fill="#e88fab" />
          <path d="M.22 .52Q.44 .42 .66 .5M.2 .64Q.44 .54 .69 .64M.27 .77Q.45 .68 .63 .77" stroke="#a84c6b" />
          <path d="M.66 .72q.1 .14 .22 .02" stroke="#a84c6b" />
        </g>
      );
    case 'bags':
      return (
        <g {...s}>
          <path d="M.58 .46h.2v.34h-.2z" fill="#a9dcb8" />
          <path d="M.58 .63h.2" strokeDasharray=".03 .04" />
          <rect x={0.24} y={0.34} width={0.36} height={0.46} rx={0.07} fill="#4f9d69" />
          <ellipse cx={0.42} cy={0.36} rx={0.18} ry={0.06} fill="#7cc292" />
          <path d="M.33 .5v.2M.42 .52v.2M.51 .5v.2" stroke="#2f6e45" />
        </g>
      );
    case 'ivy':
      return (
        <g {...s}>
          <path d="M.5 .62Q.47 .4 .33 .3M.5 .62Q.56 .42 .68 .33M.5 .62Q.32 .52 .2 .62M.5 .62Q.7 .52 .8 .66M.5 .62V.42" stroke="#3f7d3a" />
          {[
            [0.31, 0.27, -30],
            [0.7, 0.3, 30],
            [0.18, 0.64, -60],
            [0.82, 0.68, 60],
            [0.5, 0.38, 0],
          ].map(([x, y, r], i) => (
            <path key={i} d="M0 .08Q-.1 0 -.06 -.06Q-.02 -.1 0 -.05Q.02 -.1 .06 -.06Q.1 0 0 .08z" transform={`translate(${x} ${y}) rotate(${r})`} fill="#63ad58" stroke="#3f7d3a" strokeWidth={0.025} />
          ))}
          <path d="M.37 .62h.26l-.04 .24h-.18z" fill="#c9774f" />
        </g>
      );
    case 'desk': {
      // A sit-stand desk from the front: telescopic legs on flat feet, a keypad under the top, a screen on it.
      const legs = [0.27, w - 0.27];
      const mid = w / 2;
      return (
        <g {...s}>
          {legs.map((x) => (
            <g key={x}>
              <rect x={x - 0.11} y={0.84} width={0.22} height={0.045} rx={0.02} fill="#6f757e" />
              <rect x={x - 0.045} y={0.64} width={0.09} height={0.2} fill="#8d939c" />
              <rect x={x - 0.028} y={0.46} width={0.056} height={0.18} fill="#c3c8cf" />
            </g>
          ))}
          <path d={`M${legs[0] + 0.03} .5H${legs[1] - 0.03}`} stroke="#8d939c" strokeWidth={0.03} />
          <rect x={0.08} y={0.4} width={w - 0.16} height={0.07} rx={0.025} fill="#d2a56d" />
          <rect x={w - 0.24} y={0.47} width={0.12} height={0.045} rx={0.01} fill="#3c4048" stroke="none" />
          <path d={`M${mid} .56v.22M${mid - 0.06} .62l.06 -.07l.06 .07M${mid - 0.06} .72l.06 .07l.06 -.07`} stroke="#555" />
          <path d={`M${mid} .34v.06M${mid - 0.08} .4h.16`} strokeWidth={0.04} />
          <rect x={mid - 0.19} y={0.12} width={0.38} height={0.23} rx={0.025} fill="#dfe9f3" />
          {w > 1 && (
            <>
              <path d="M.3 .4v-.1h.1v.1zM.4 .32q.06 0 .06 .03t-.06 .03" fill="#fff" />
              <path d={`M${w - 0.5} .39h.26l-.03 -.03h-.2z`} fill="#b9bec6" />
            </>
          )}
        </g>
      );
    }
    case 'futon': {
      // A real futon: a thick tufted cotton mattress folded over a low slatted wooden frame.
      const wood = '#b98a55';
      const tufts: number[] = [];
      for (let x = 0.3; x < w - 0.25; x += 0.2) tufts.push(x);
      return (
        <g {...s}>
          <path d={`M.2 .76v.08M${w - 0.2} .76v.08`} strokeWidth={0.05} />
          <rect x={0.14} y={0.69} width={w - 0.28} height={0.07} rx={0.015} fill={wood} />
          <path d={tufts.map((x) => `M${x - 0.1} .7v.05`).join('')} stroke="#7d5a30" strokeWidth={0.02} />
          <rect x={0.15} y={0.2} width={w - 0.3} height={0.33} rx={0.09} fill="#efe4c9" />
          <rect x={0.13} y={0.49} width={w - 0.26} height={0.2} rx={0.09} fill="#e6d8b6" />
          {tufts.map((x) => (
            <g key={x} fill="#8a6a3c" stroke="none">
              <circle cx={x} cy={0.36} r={0.018} />
              <circle cx={x} cy={0.59} r={0.018} />
            </g>
          ))}
          <rect x={0.06} y={0.4} width={0.09} height={0.06} rx={0.02} fill={wood} />
          <rect x={w - 0.15} y={0.4} width={0.09} height={0.06} rx={0.02} fill={wood} />
          <path d={`M.105 .46v.38M${w - 0.105} .46v.38`} stroke={wood} strokeWidth={0.06} strokeLinecap="butt" />
          <path d={`M.075 .46v.38M.135 .46v.38M${w - 0.135} .46v.38M${w - 0.075} .46v.38`} strokeWidth={0.02} />
        </g>
      );
    }
    case 'bong':
      return (
        <g {...s}>
          <path d="M.6 .66L.78 .46" stroke="#666" strokeWidth={0.05} />
          <path d="M.72 .46h.13l-.03 -.09h-.07z" fill="#8d8d8d" />
          <path d="M.38 .2v.34a.19 .19 0 1 0 .14 0v-.34z" fill="#d3ece3" />
          <path d="M.275 .7a.19 .19 0 0 0 .35 0z" fill="#86c8b4" stroke="none" />
          <path d="M.38 .2v.34a.19 .19 0 1 0 .14 0v-.34z" />
          <path d="M.35 .2h.2" strokeWidth={0.05} />
          <path d="M.38 .38h.14" stroke="#7fb5a5" />
        </g>
      );
    case 'sofa':
    case 'armchair': {
      // From the front: back cushion, seat, two arms and short legs.
      const fill = kind === 'sofa' ? '#7fa7c4' : '#c98b6b';
      const dark = kind === 'sofa' ? '#5d86a3' : '#a86b4c';
      const arm = kind === 'sofa' ? 0.13 : 0.16;
      const x0 = kind === 'sofa' ? 0.08 : 0.16;
      const x1 = w - x0;
      const seams: number[] = [];
      if (kind === 'sofa') for (let k = 1; k < Math.round(w * 2); k++) seams.push(x0 + arm + ((x1 - x0 - 2 * arm) * k) / Math.round(w * 2));
      return (
        <g {...s}>
          <path d={`M${x0 + 0.06} .78v.08M${x1 - 0.06} .78v.08`} strokeWidth={0.05} />
          <rect x={x0 + arm - 0.02} y={0.26} width={x1 - x0 - 2 * arm + 0.04} height={0.34} rx={0.07} fill={fill} />
          <rect x={x0 + arm - 0.02} y={0.56} width={x1 - x0 - 2 * arm + 0.04} height={0.16} rx={0.04} fill={dark} />
          <rect x={x0} y={0.42} width={arm} height={0.38} rx={0.05} fill={fill} />
          <rect x={x1 - arm} y={0.42} width={arm} height={0.38} rx={0.05} fill={fill} />
          <rect x={x0 + arm - 0.02} y={0.72} width={x1 - x0 - 2 * arm + 0.04} height={0.08} fill={fill} />
          {seams.length > 0 && <path d={seams.map((x) => `M${x} .3v.26`).join('')} stroke={dark} />}
        </g>
      );
    }
    case 'bed': {
      // From the side: headboard on the left, mattress, a pillow and a blanket.
      return (
        <g {...s}>
          <rect x={0.08} y={0.26} width={0.09} height={0.6} rx={0.03} fill="#b98a55" />
          <path d={`M${w - 0.12} .62v.24`} stroke="#b98a55" strokeWidth={0.07} strokeLinecap="butt" />
          <rect x={0.17} y={0.6} width={w - 0.27} height={0.1} fill="#b98a55" />
          <rect x={0.17} y={0.48} width={w - 0.27} height={0.13} rx={0.03} fill="#fbfaf6" />
          <ellipse cx={0.3} cy={0.44} rx={0.11} ry={0.07} fill="#fff" />
          <path d={`M${0.44} .43h${w - 0.58}q.06 0 .06 .06v.12h-${w - 0.52}z`} fill="#8fb3e0" />
          <path d={`M${0.44} .5h${w - 0.52}`} stroke="#6a8fc0" />
        </g>
      );
    }
    case 'writingDesk': {
      // A plain desk with a drawer block, a lamp and a closed laptop.
      const block = Math.min(0.34, w * 0.3);
      return (
        <g {...s}>
          <rect x={0.08} y={0.42} width={w - 0.16} height={0.07} rx={0.02} fill="#c79a63" />
          <path d="M.15 .49v.37" stroke="#9c7442" strokeWidth={0.05} strokeLinecap="butt" />
          <rect x={w - 0.1 - block} y={0.49} width={block} height={0.37} fill="#d7b07e" />
          <path d={`M${w - 0.1 - block} .61h${block}M${w - 0.1 - block} .73h${block}M${w - 0.1 - block / 2 - 0.04} .55h.08M${w - 0.1 - block / 2 - 0.04} .67h.08M${w - 0.1 - block / 2 - 0.04} .79h.08`} />
          <path d="M.2 .42v-.16l.1 -.08" />
          <path d="M.24 .12l.16 .04l-.07 .12z" fill="#f3d27a" />
          <rect x={w - 0.5} y={0.37} width={0.28} height={0.05} rx={0.01} fill="#b9bec6" />
        </g>
      );
    }
    case 'piano': {
      // An upright piano: dark case, a row of keys, a sheet of music.
      const keys: number[] = [];
      for (let x = 0.2; x < w - 0.17; x += 0.07) keys.push(x);
      return (
        <g {...s}>
          <rect x={0.1} y={0.14} width={w - 0.2} height={0.6} rx={0.03} fill="#3d3434" />
          <rect x={0.15} y={0.5} width={w - 0.3} height={0.1} fill="#fbfaf6" />
          <path d={keys.map((x) => `M${x} .5v.06`).join('')} stroke="#222" strokeWidth={0.03} />
          <rect x={w / 2 - 0.1} y={0.24} width={0.2} height={0.18} fill="#fbfaf6" />
          <path d={`M${w / 2 - 0.06} .29h.12M${w / 2 - 0.06} .33h.12M${w / 2 - 0.06} .37h.08`} strokeWidth={0.015} />
          <path d={`M.16 .74v.12M${w - 0.16} .74v.12`} stroke="#3d3434" strokeWidth={0.05} />
        </g>
      );
    }
    case 'diningTable': {
      // A table with a vase of flowers and, on a wide one, a chair at each end.
      const inset = w > 1 ? 0.3 : 0.12;
      return (
        <g {...s}>
          {w > 1 && (
            <>
              <path d="M.1 .3v.56M.1 .58h.16v.28" stroke="#9c7442" strokeWidth={0.04} />
              <path d={`M${w - 0.1} .3v.56M${w - 0.1} .58h-.16v.28`} stroke="#9c7442" strokeWidth={0.04} />
            </>
          )}
          <path d={`M${inset + 0.08} .56v.3M${w - inset - 0.08} .56v.3`} stroke="#9c7442" strokeWidth={0.05} strokeLinecap="butt" />
          <rect x={inset} y={0.48} width={w - 2 * inset} height={0.08} rx={0.02} fill="#c79a63" />
          <path d={`M${w / 2 - 0.06} .48l-.02 -.16h.16l-.02 .16z`} fill="#8fb3e0" />
          <path d={`M${w / 2 - 0.03} .32l-.03 -.08M${w / 2 + 0.03} .32l.04 -.07`} stroke="#3f7d3a" strokeWidth={0.025} />
          <circle cx={w / 2 - 0.07} cy={0.22} r={0.05} fill="#e4572e" />
          <circle cx={w / 2 + 0.07} cy={0.24} r={0.045} fill="#f3d27a" />
        </g>
      );
    }
    case 'fridge':
      return (
        <g {...s}>
          <rect x={0.27} y={0.08} width={0.46} height={0.8} rx={0.05} fill="#e8eef2" />
          <path d="M.27 .36h.46" />
          <path d="M.64 .18v.1M.64 .44v.16" strokeWidth={0.05} />
          <rect x={0.33} y={0.48} width={0.1} height={0.08} rx={0.01} fill="#f3d27a" stroke="none" />
        </g>
      );
    case 'stove':
      return (
        <g {...s}>
          <path d="M.36 .24h.26v.1h-.26z" fill="#9aa3ad" />
          <path d="M.32 .24h.34M.62 .27h.1" strokeWidth={0.04} />
          <rect x={0.18} y={0.34} width={0.64} height={0.52} rx={0.03} fill="#eef0f2" />
          <path d="M.18 .46h.64" />
          <circle cx={0.3} cy={0.4} r={0.025} fill={INK} />
          <circle cx={0.4} cy={0.4} r={0.025} fill={INK} />
          <circle cx={0.6} cy={0.4} r={0.025} fill={INK} />
          <circle cx={0.7} cy={0.4} r={0.025} fill={INK} />
          <rect x={0.27} y={0.54} width={0.46} height={0.24} rx={0.03} fill="#3c4048" />
          <path d="M.3 .51h.4" strokeWidth={0.04} />
        </g>
      );
    case 'coffee':
      return (
        <g {...s}>
          <path d="M.3 .14h.4v.7h-.4z" fill="#4a4d53" />
          <path d="M.3 .3h.4" stroke="#7c8088" />
          <circle cx={0.42} cy={0.22} r={0.025} fill="#e4572e" stroke="none" />
          <path d="M.47 .38h.06v.06h-.06z" fill="#7c8088" />
          <rect x={0.41} y={0.58} width={0.18} height={0.16} rx={0.03} fill="#fff" />
          <path d="M.59 .62q.07 0 .07 .05t-.07 .05" />
          <path d="M.46 .52q-.03 -.04 0 -.07M.54 .52q-.03 -.04 0 -.07" stroke="#9aa3ad" strokeWidth={0.02} />
        </g>
      );
    case 'tv':
      return (
        <g {...s}>
          <rect x={0.1} y={0.18} width={0.8} height={0.5} rx={0.04} fill="#2d3a4a" />
          <path d="M.2 .3l.18 .26M.28 .28l.1 .14" stroke="#5f7894" strokeWidth={0.03} />
          <path d="M.5 .68v.12M.32 .82h.36" strokeWidth={0.05} />
        </g>
      );
    case 'lamp':
      return (
        <g {...s}>
          <path d="M.32 .36l.06 -.24h.24l.06 .24z" fill="#f3d27a" />
          <path d="M.5 .36v.46" strokeWidth={0.04} />
          <ellipse cx={0.5} cy={0.84} rx={0.14} ry={0.035} fill="#6f757e" />
          <path d="M.36 .46l-.06 .06M.64 .46l.06 .06M.5 .44v.06" stroke="#e0b440" strokeWidth={0.025} />
        </g>
      );
    case 'aquarium':
      return (
        <g {...s}>
          <rect x={0.12} y={0.26} width={0.76} height={0.46} rx={0.03} fill="#bfe3f0" />
          <path d="M.12 .34h.76" stroke="#7fbcd6" />
          <path d="M.36 .5q.08 -.07 .16 0q-.08 .07 -.16 0zM.52 .5l.06 -.04v.08z" fill="#f08a3c" stroke="#b55a1f" strokeWidth={0.02} />
          <path d="M.7 .72q-.04 -.12 .02 -.22M.76 .72q.03 -.1 -.01 -.17" stroke="#3f7d3a" />
          <circle cx={0.3} cy={0.42} r={0.02} />
          <circle cx={0.27} cy={0.36} r={0.015} />
          <rect x={0.16} y={0.72} width={0.68} height={0.14} fill="#6f757e" />
        </g>
      );
    case 'bookshelf': {
      const books = [
        [0.27, 0.18, 0.05, '#c9463d'],
        [0.33, 0.2, 0.06, '#3f7d9e'],
        [0.4, 0.17, 0.05, '#e0b440'],
        [0.5, 0.21, 0.07, '#5f9d64'],
        [0.27, 0.45, 0.07, '#7a5ea8'],
        [0.36, 0.43, 0.05, '#e4572e'],
        [0.55, 0.45, 0.06, '#3f7d9e'],
        [0.62, 0.47, 0.05, '#c9463d'],
      ] as const;
      return (
        <g {...s}>
          <rect x={0.22} y={0.1} width={0.56} height={0.78} fill="#c79a63" />
          <path d="M.22 .38h.56M.22 .64h.56" strokeWidth={0.04} />
          {books.map(([x, y, bw, c], i) => (
            <rect key={i} x={x} y={y} width={bw} height={(y < 0.3 ? 0.38 : 0.64) - y} fill={c} strokeWidth={0.02} />
          ))}
          <path d="M.3 .64l.12 -.14l.04 .03l-.1 .11z" fill="#5f9d64" strokeWidth={0.02} />
          <rect x={0.55} y={0.56} width={0.14} height={0.08} fill="#fff" strokeWidth={0.02} />
        </g>
      );
    }
    case 'globe':
      return (
        <g {...s}>
          <circle cx={0.5} cy={0.42} r={0.24} fill="#8ccbe8" />
          <path d="M.36 .3q.1 -.04 .14 .04q-.02 .1 -.12 .08zM.52 .46q.1 -.02 .14 .06q-.04 .1 -.14 .06z" fill="#7cbf73" stroke="#3f7d3a" strokeWidth={0.02} />
          <path d="M.28 .2a.32 .32 0 0 0 .44 .44" strokeWidth={0.04} />
          <path d="M.5 .74v.08M.36 .84h.28" strokeWidth={0.05} />
        </g>
      );
    case 'wardrobe':
      return (
        <g {...s}>
          <rect x={0.2} y={0.1} width={0.6} height={0.74} rx={0.02} fill="#d7b07e" />
          <path d="M.5 .1v.74" />
          <path d="M.45 .42v.1M.55 .42v.1" strokeWidth={0.04} />
          <path d="M.24 .84v.05M.76 .84v.05" strokeWidth={0.05} />
          <path d="M.2 .16h.6" stroke="#9c7442" />
        </g>
      );
    case 'mirror':
      return (
        <g {...s}>
          <path d="M.36 .7l-.08 .16M.64 .7l.08 .16" strokeWidth={0.04} stroke="#9c7442" />
          <ellipse cx={0.5} cy={0.42} rx={0.2} ry={0.32} fill="#dceef7" stroke="#9c7442" strokeWidth={0.05} />
          <path d="M.4 .3l.12 -.1M.42 .4l.16 -.14" stroke="#fff" strokeWidth={0.04} />
        </g>
      );
    case 'bathtub':
      return (
        <g {...s}>
          <path d="M.2 .44v-.2q0 -.08 .08 -.08h.06" strokeWidth={0.04} />
          <path d="M.32 .14v.06" strokeWidth={0.04} />
          <path d="M.08 .44h.84v.12q0 .2 -.2 .2h-.44q-.2 0 -.2 -.2z" fill="#fbfaf6" />
          <path d="M.12 .48h.76" stroke="#8ccbe8" strokeWidth={0.05} />
          <path d="M.22 .76l-.04 .08M.78 .76l.04 .08" strokeWidth={0.05} />
          <circle cx={0.62} cy={0.4} r={0.04} fill="#fff" />
          <circle cx={0.7} cy={0.38} r={0.03} fill="#fff" />
        </g>
      );
    case 'toilet':
      return (
        <g {...s}>
          <rect x={0.32} y={0.14} width={0.36} height={0.26} rx={0.04} fill="#fbfaf6" />
          <path d="M.56 .2h.06" strokeWidth={0.04} />
          <ellipse cx={0.5} cy={0.48} rx={0.24} ry={0.07} fill="#fbfaf6" />
          <path d="M.28 .5q.02 .2 .14 .24v.12h.16v-.12q.12 -.04 .14 -.24" fill="#fbfaf6" />
        </g>
      );
    case 'washer':
      return (
        <g {...s}>
          <rect x={0.2} y={0.14} width={0.6} height={0.72} rx={0.04} fill="#fbfaf6" />
          <path d="M.2 .28h.6" />
          <circle cx={0.66} cy={0.21} r={0.03} />
          <path d="M.28 .21h.16" strokeWidth={0.03} />
          <circle cx={0.5} cy={0.56} r={0.2} fill="#cfd6dd" />
          <circle cx={0.5} cy={0.56} r={0.13} fill="#8ccbe8" />
          <path d="M.42 .6q.08 .06 .16 -.02" stroke="#fff" strokeWidth={0.03} />
        </g>
      );
    case 'coatRack':
      return (
        <g {...s}>
          <path d="M.5 .12v.7M.5 .82l-.14 .06M.5 .82l.14 .06" strokeWidth={0.04} stroke="#9c7442" />
          <path d="M.5 .2l-.1 -.06M.5 .2l.1 -.06" strokeWidth={0.03} stroke="#9c7442" />
          <path d="M.42 .18q-.12 .06 -.12 .2v.3h.16l.04 -.22l.04 .22h.02v-.48z" fill="#c9463d" />
          <path d="M.58 .2q.1 .04 .08 .14q-.06 .04 -.12 0z" fill="#3f7d9e" />
        </g>
      );
    case 'umbrella':
      return (
        <g {...s}>
          <path d="M.42 .52l-.06 -.36q0 -.06 .05 -.06t.05 .05" strokeWidth={0.03} />
          <path d="M.56 .52l.04 -.3l-.06 -.04l.12 .02l-.06 .02" fill="#c9463d" />
          <path d="M.6 .2q.06 -.08 .1 0" strokeWidth={0.03} />
          <path d="M.34 .5h.32l-.03 .36h-.26z" fill="#3f7d9e" />
          <path d="M.36 .58h.28" stroke="#2a5d78" />
        </g>
      );
    case 'clock':
      return (
        <g {...s}>
          <rect x={0.34} y={0.08} width={0.32} height={0.8} rx={0.04} fill="#b98a55" />
          <circle cx={0.5} cy={0.24} r={0.11} fill="#fbfaf6" />
          <path d="M.5 .24v-.07M.5 .24l.05 .03" strokeWidth={0.025} />
          <rect x={0.42} y={0.42} width={0.16} height={0.34} rx={0.02} fill="#6b4d2b" />
          <path d="M.5 .44v.18" stroke="#e0b440" strokeWidth={0.02} />
          <circle cx={0.5} cy={0.65} r={0.035} fill="#e0b440" stroke="none" />
        </g>
      );
    case 'deckChair':
      return (
        <g {...s}>
          <path d="M.26 .86l.34 -.7M.38 .86l-.12 -.3M.7 .86l-.16 -.32" stroke="#9c7442" strokeWidth={0.04} />
          <path d="M.6 .16l-.3 .44l.12 .06l.3 -.44z" fill="#e4572e" />
          <path d="M.5 .3l.11 .05M.42 .42l.11 .05M.34 .54l.11 .05" stroke="#fff" strokeWidth={0.04} />
          <path d="M.3 .6h.42" stroke="#9c7442" strokeWidth={0.04} />
        </g>
      );
    case 'grill':
      return (
        <g {...s}>
          <path d="M.24 .44a.26 .22 0 0 1 .52 0z" fill="#b63a2f" />
          <path d="M.44 .2h.12" strokeWidth={0.04} />
          <path d="M.24 .44a.26 .2 0 0 0 .52 0z" fill="#3c4048" />
          <path d="M.36 .6l-.1 .26M.64 .6l.1 .26M.5 .64v.22" strokeWidth={0.035} />
          <path d="M.42 .14q.02 -.05 0 -.08M.52 .14q.02 -.05 0 -.08" stroke="#9aa3ad" strokeWidth={0.02} />
        </g>
      );
    case 'bicycle':
      return (
        <g {...s}>
          <circle cx={0.24} cy={0.62} r={0.17} />
          <circle cx={0.76} cy={0.62} r={0.17} />
          <path d="M.24 .62l.16 -.26h.3l.06 .26M.4 .36l.12 .26l.18 -.26M.24 .62h.28" stroke="#3f7d9e" strokeWidth={0.04} />
          <path d="M.4 .36l-.04 -.08M.32 .27h.1M.7 .36l-.02 -.1h.08" strokeWidth={0.035} />
        </g>
      );
    case 'catTree':
      return (
        <g {...s}>
          <path d="M.34 .86v-.5M.62 .86v-.24" stroke="#d9c39a" strokeWidth={0.08} strokeLinecap="butt" />
          <rect x={0.2} y={0.82} width={0.6} height={0.06} rx={0.02} fill="#9aa3ad" />
          <rect x={0.48} y={0.56} width={0.3} height={0.06} rx={0.02} fill="#9aa3ad" />
          <rect x={0.2} y={0.3} width={0.3} height={0.06} rx={0.02} fill="#9aa3ad" />
          <path d="M.26 .3q0 -.12 .1 -.14l.02 -.06l.03 .05h.04l.03 -.05l.02 .06q.04 .04 .02 .14z" fill="#e0a25b" />
          <path d="M.48 .27q.08 0 .06 -.08" stroke="#e0a25b" strokeWidth={0.04} />
        </g>
      );
    case 'guitar':
      return (
        <g {...s} transform="rotate(-35 .5 .5)">
          <path d="M.47 .1h.06v.38h-.06z" fill="#6b4d2b" />
          <path d="M.45 .06h.1v.06h-.1z" fill="#3c4048" />
          <path d="M.5 .44q-.13 0 -.13 .1q0 .06 .04 .09q-.08 .05 -.08 .14q0 .13 .17 .13t.17 -.13q0 -.09 -.08 -.14q.04 -.03 .04 -.09q0 -.1 -.13 -.1z" fill="#e0a25b" />
          <circle cx={0.5} cy={0.66} r={0.04} fill="#6b4d2b" />
          <path d="M.45 .82h.1" strokeWidth={0.04} />
        </g>
      );
    case 'plant':
      return (
        <g {...s}>
          <path d="M.46 .6q-.12 -.18 -.06 -.44q.06 .2 .1 .44zM.52 .6q-.02 -.28 .1 -.48q.02 .3 -.04 .48zM.42 .6q-.16 -.08 -.2 -.26q.14 .1 .24 .26zM.58 .6q.1 -.14 .22 -.18q-.06 .14 -.18 .2z" fill="#63ad58" stroke="#3f7d3a" strokeWidth={0.025} />
          <path d="M.34 .6h.32l-.05 .26h-.22z" fill="#e3e0d6" />
          <path d="M.36 .68h.28" stroke="#b9b4a6" />
        </g>
      );
  }
}
