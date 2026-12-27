/* Experimental apparatus. Six modules from Watson Hartsoe's Unsettled Atlas.
   Source at github.com/hartswf0/unsettled-atlas, perspectival-ground.build.html,
   blob 41343d378ba3eeaa425025a7a35c67210e47df51. Imports wrapped as closures.
   In-memory runs with an isolated event log. No storage, networking or dice.
   OpenStreetMap data © OpenStreetMap contributors, ODbL 1.0.
   MIT License. Copyright (c) 2026 Watson Hartsoe.
   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:
   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */
function apparatus(split=false){
 const localStorage={getItem(){return null}, setItem(){}};
 const setTimeout=()=>0,clearTimeout=()=>{};
const geo=(()=>{
/* PERSPECTIVAL GROUND — the ground under everything.

   One coordinate system, shared by every module: web mercator on the unit
   square, x east, y south. The camera is a point in that square plus a zoom.
   Nothing in this game stores pixels. */

const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
/* deterministic noise — the same ground must look the same on every phone */
function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const mercX = (lng) => (lng + 180) / 360;
function mercY(lat) {
  const s = Math.sin(clamp(lat, -85.05, 85.05) * Math.PI / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}
const unMercX = (x) => x * 360 - 180;
const unMercY = (y) => (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));

/* metres per mercator unit at Atlanta */
const M_PER_UNIT = 40075016.686 * Math.cos(33.75 * Math.PI / 180);
const metres = (u) => u * M_PER_UNIT;
const units = (m) => m / M_PER_UNIT;

/* ---------- the camera ----------
   z is tile-zoom: worldSize = 256 * 2^z pixels across the whole earth. */
const View = {
  x: mercX(-84.3880), y: mercY(33.7490), z: 14.6,
  w: 0, h: 0, dpr: 1,
  safeTop: 0, safeBottom: 0,
};

const worldSize = () => 256 * Math.pow(2, View.z);
const sx = (mx) => (mx - View.x) * worldSize() + View.w / 2;
const sy = (my) => (my - View.y) * worldSize() + View.h / 2;
const wx = (px) => (px - View.w / 2) / worldSize() + View.x;
const wy = (py) => (py - View.h / 2) / worldSize() + View.y;
/* pixels per metre at the current zoom — how big a thing on the ground is */
const pxPerM = () => (worldSize() / M_PER_UNIT);

function viewBounds(pad = 0) {
  return {
    x0: wx(-pad), x1: wx(View.w + pad),
    y0: wy(-pad), y1: wy(View.h + pad),
  };
}

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  View.w = w; View.h = h; View.dpr = dpr;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const cs = getComputedStyle(document.documentElement);
  View.safeTop = parseFloat(cs.getPropertyValue("--sat")) || 0;
  View.safeBottom = parseFloat(cs.getPropertyValue("--sab")) || 0;
  return dpr;
}

/* ---------- camera moves ----------
   Everything the player does to the camera goes through here so that follow,
   fling and framing never fight each other. */
function panBy(dxPx, dyPx) {
  const ws = worldSize();
  View.x -= dxPx / ws;
  View.y -= dyPx / ws;
  clampView();
}
function zoomAt(px, py, dz) {
  const bx = wx(px), by = wy(py);
  View.z = clamp(View.z + dz, 10.5, 17.5);
  const ax = wx(px), ay = wy(py);
  View.x += bx - ax;
  View.y += by - ay;
  clampView();
}
/* Atlanta is the board. You cannot wander off it into empty mercator. */
const BOUND = { x0: mercX(-84.55), y0: mercY(33.9), x1: mercX(-84.2), y1: mercY(33.62) };
function clampView() {
  View.x = clamp(View.x, BOUND.x0, BOUND.x1);
  View.y = clamp(View.y, BOUND.y0, BOUND.y1);
}

function centerOn(x, y, z) {
  View.x = x; View.y = y;
  if (z != null) View.z = clamp(z, 10.5, 17.5);
  clampView();
}

/* ---------- geometry helpers every module wants ---------- */
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qy = ay + dy * t - py;
  return { d: Math.hypot(qx, qy), t, x: ax + dx * t, y: ay + dy * t };
}

/* Ramer–Douglas–Peucker, for turning a finger's mess into a line. */
function simplify(pts, tol) {
  if (pts.length < 6) return pts.slice();
  const keep = new Uint8Array(pts.length / 2);
  keep[0] = keep[pts.length / 2 - 1] = 1;
  const stack = [[0, pts.length / 2 - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop();
    let worst = -1, wi = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const { d } = distToSeg(pts[i * 2], pts[i * 2 + 1], pts[i0 * 2], pts[i0 * 2 + 1], pts[i1 * 2], pts[i1 * 2 + 1]);
      if (d > worst) { worst = d; wi = i; }
    }
    if (worst > tol && wi > 0) { keep[wi] = 1; stack.push([i0, wi], [wi, i1]); }
  }
  const out = [];
  for (let i = 0; i < keep.length; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}

function pathLength(pts) {
  let L = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) L += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
  return L;
}

/* walk a distance along a polyline; returns position and heading */
function alongPath(pts, dist) {
  let acc = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const seg = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    if (acc + seg >= dist || i + 5 >= pts.length) {
      const t = seg > 0 ? clamp((dist - acc) / seg, 0, 1) : 0;
      return {
        x: lerp(pts[i], pts[i + 2], t),
        y: lerp(pts[i + 1], pts[i + 3], t),
        a: Math.atan2(pts[i + 3] - pts[i + 1], pts[i + 2] - pts[i]),
        done: dist >= acc + seg && i + 5 >= pts.length,
      };
    }
    acc += seg;
  }
  return { x: pts[0], y: pts[1], a: 0, done: true };
}

return {View,sx,sy,worldSize,viewBounds,clamp,lerp,ease,hash01,units,metres,pathLength,distToSeg,M_PER_UNIT};})();
const graph_data=(()=>{
/* PERSPECTIVAL GROUND — compiled ground graph.
   Generated by pg/tools/build-graph.mjs from pg/ground.data.js. Do not edit by hand.
   Junctions are real crossings of real ways. Culverts are real crossings of a
   way over a real watercourse. Height is the rank of distance from those
   watercourses, which is how this city drains.
   Coordinates are web-mercator unit-square deltas, ASCII varint. Edge length
   and grade are derived at load from the nodes — see pg/graph.js. */
const GRAPH = {"cls":["motorway","primary","secondary","rail"],"nq":10000000,"n":16214,"e":20585,"nx":"a}|`D@@@B@GGGGWUUWg@g@g@i@i@i@q@o@o@q@q@s@q@Mm@o@o@o@k@m@k@m@m@k@m@k@i@e@g@e@g@WWWYWWWQOO?AA?FHFFFHFFEGEQOQ_@]]_@]_@]_@]]_@]_@]_@Kg@i@g@i@i@g@i@g@i@g@c@a@a@a@a@a@a@a@a@W_@_@a@_@i@e@c@e@c@e@c@e@g@i@g@g@i@g@g@i@c@e@e@]]]UUKMKMKMKMKMMKMKMKMKMCII[[]k@m@k@m@k@m@m@k@]]OOGGBDTVTTTTiAWWWYWOOOO?AA?AACEEEGEEEEG@??@??@??MKMMMKMMMMEEEE????DFDLLLLLLLNLLLLNLLLLNLLLJHHHCCCECCCECCECCECCECEGIGIGIIGImxEe@c@c@e@c@c@e@c@e@c@c@e@c@c@e@c@c@e@c@c@e@m@c@c@c@c@c@c@c@c@YYYQOOMOOEECA??A???A??A??A?GIIGIGIIGIGIIGIGIIAAACADBDDBDBDBDDDBDDDBDDLLLLLPRPRRPJHJBBBB?BBBAA?AECECECECEACEECEECECEECECEECECECECECKKKKKKIKKKIGIIGIIIIGIIMMM[[c@c@c@c@c@c@c@c@c@c@c@c@WYYYMKMCKK??A?A?A?A?A?A?A?ACECEEECECEECEECEECEEB@B@B@B@BB@B@BB@JHJJHXXVXXXXVXXXRRPRRRRRVVH\\\\\\Z\\\\\\XZZZZZXZZZZXZZd@XZZd@b@d@j@j@l@l@l@l@l@l@n@l@l@l@v@n@p@n@n@n@n@p@n@n@j@h@h@j@h@j@d@f@f@f@j@l@j@l@l@j@l@j@l@j@l@l@j@l@j@l@l@j@l@j@l@j@l@l@j@b@`@b@b@b@b@b@b@b@b@b@b@b@b@b@b@b@b@b@`@`@`@`@^`@`@^`@^l@j@l@j@j@l@j@l@j@l@j@j@l@j@l@j@l@j@j@l@j@l@j@j@j@j@j@j@j@j@j@j@j@j@j@j@j@j@j@j@h@h@j@h@j@h@j@h@^^^\\\\Z\\ZXVVXVVVXVXXXVXXXVXXXZZ\\Z\\ZZ\\ZZZZj@h@h@j@h@h@ug@TRTRTRNNTRTJDHH????????????????????????????JJJXXXXXHJLLBB@BBBBB@BBBBB@BBEEAEESUSSUOMWWYe@e@e@g@e@e@QWWYACACACCDDDDDDDDDECCEEGIGG?@PPJRRRRTRXX\\\\\\\\XRTh@`@b@j@j@j@j@j@h@j@j@j@j@j@d@b@d@d@b@d@d@b@d@d@d@b@d@ZZh@f@f@h@f@h@f@PNPBBBKKWWUWCIGA??HJRR^^\\\\^FTTVT\\\\j@h@n@n@n@n@n@n@h@b@f@d@d@l@l@l@j@l@d@f@h@h@h@ZZZZZRRPRRNNLNNNFHHHHHHHHFHLJLJJLJPPPPPPNPPPPPPPDDDAAAA?AHFHHHH@@B@@LLNLLLLw`Cj@j@LTRRZXXVn@n@n@n@Zr@PPNP`@b@`@b@b@b@d@b@{GQSQQoBc@e@qAeAY[Yc@}Bi@i@i@e@g@g@g@e@g@g@g@g@i@k@m@k@m@k@c@c@c@c@WWWWWWQQQQQQWYWYYWYWYWYW[[[e@c@c@c@c@a@c@c@c@c@]]]]]e@g@e@g@UUUUWUSUU]]c@[][a@c@a@a@a@a@a@c@_@_@_@_@_@_@_@_@_@_@zlBg@YWW{Ba@_@OSY[k@m@k@m@k@Sa@c@c@e@e@g@e@e@e@a@a@_@a@_@a@k@i@k@k@k@i@k@k@i@k@k@i@k@k@i@k@k@i@k@i@k@i@k@i@i@k@i@k@m@m@m@m@m@m@m@m@m@i@g@i@c@e@c@c@_@]]QSSQSQSSSUU_@a@a@_@a@a@_@a@a@a@_@a@a@SSUSUSSU][]]_@_@_@_@_@_@]_@_@_@e@c@e@c@e@c@c@e@c@a@a@[[[[Y[[[[[[[[Y[[[[[[[Y[g@e@e@e@g@e@e@e@o@g@i@g@i@g@g@i@g@i@g@g@Mg@g@i@g@g@i@g@i@g@g@i@g@g@i@g@g@zBd@d@d@b@d@d@d@d@d@d@d@d@d@d@n@d@d@d@d@d@d@d@f@d@d@vBb@d@b@d@b@b@d@b@Z\\ZZZZ\\ZZZ\\ZZZZ\\ZZZZ\\ZZd@f@d@f@d@f@d@f@d@b@`@`@b@`@`@b@`@`@b@`@`@TTTTTTTTVTxnBEEEECCSQ?LNf@LAq@o@o@m@o@o@m@o@o@m@o@o@m@Og@e@e@e@i@i@i@k@i@i@i@g@i@i@m@k@m@k@m@k@m@k@m@k@g@g@i@g@_@_@_@q@o@q@o@o@q@q@q@c@UUUe@g@g@g@[][][][]][][][]][][g@g@g@g@g@g@g@g@g@g@i@g@g@g@g@g@g@g@g@e@g@e@g@g@e@g@e@g@g@YYYYY]]]]a@c@a@a@c@a@c@c@e@c@e@a@c@a@m@c@a@o@m@m@o@m@m@o@g@g@i@i@k@i@k@i@k@i@k@i@gA[i@i@k@i@k@i@k@i@i@k@i@k@i@i@k@i@k@i@k@i@i@k@i@k@i@i@k@i@k@i@k@i@i@k@i@k@i@i@k@i@k@i@k@i@i@k@o@o@o@q@q@q@q@q@q@q@q@s@q@q@q@q@q@e@c@e@q@o@q@q@q@~{Kg@i@g@g@i@g@g@i@g@g@i@g@g@g@e@e@e@e@g@e@e@e@g@e@g@i@g@g@i@g@c@k@k@k@k@k@i@g@i@i@e@iAe@e@k@k@k@k@i@k@k@k@i@i@g@e@c@e@]US]]][]][k@{F_@_@][[[[][[Y[YY[YYY[YY[YeBYYYc@a@a@qCm@m@k@ku@m@k@m@k@m@_@_@_@a@c@a@oCc@e@c@e@c@c@e@c@e@c@c@e@c@c@e@c@e@c@c@k@k@m@k@k@k@k@m@k@k@k@k@m@k@k@k@k@m@k@k@k@k@m@aCg@i@g@k@k@k@i@k@k@o@m@o@o@m@o@m@o@aHo@o@m@o@m@c@c@c@i@i@g@e@c@e@a@Y[Y[YY[Y[Y[YYa@_@_@_@iC[SSSSSUSSSYYYYYYYYY[KIIw@CDDBDDDBDDBDDDBDBDBBD???@??@???@??@???LLBJLf@RR^\\^^b@d@b@b@b@d@b@b@b@ZXXb@HHHJHHFHHFHJJJJLJJJJJDBBDBDBBDBBDBDBBDBDBAA?AAAA?JJLJLJDDD?A?AOCOKISQSQSQSKIKKGCEECECEECECa@@@?dCHFHF@???@???@???@D@BBLLLLRTTTR`@`@b@`@`@`@jJb@b@b@d@b@b@b@b@d@b@b@b@nfNo@q@o@q@o@q@o@o@q@o@o@o@o@o@o@o@q@o@o@o@o@o@o@o@q@o@o@o@Mi@i@i@k@i@i@i@q@q@q@q@m@m@m@m@m@m@m@m@m@q@q@q@q@q@q@q@q@q@q@q@q@i@i@k@i@i@k@k@k@k@e@c@e@c@c@c@e@c@k@k@k@o@o@o@m@o@o@o@m@o@o@o@m@o@o@o@m@o@a@a@a@Mc@c@c@e@KWa@c@a@a@m@o@m@o@m@o@m@o@m@o@o@o@o@q@o@o@q@g@i@g@WWIc@Kg@e@g@e@g@g@e@o@m@m@m@m@k@m@m@k@k@m@i@k@i@i@k@i@k@i@k@i@i@g@g@g@c@a@c@o@o@m@o@m@o@m@Oo@e@k@k@k@g@g@g@k@i@k@i@k@i@k@i@Qk@m@m@k@m@Oq@s@q@q@[i@k@i@k@i@i@i@i@i@q@q@q@q@q@q@q@q@q@q@q@q@q@s@q@q@q@o@m@o@o@o@o@o@o@o@m@o@m@o@k@k@m@k@k@k@m@e@g@e@k@o@o@o@q@o@o@o@o@o@o@o@o@o@o@c@e@e@c@a@a@_@]][][]]]]]]]]]]]MK??FHFHFHFHFCEEQSSa@c@c@k@k@k@k@m@k@k@k@m@k@k@k@m@k@k@o@o@q@o@q@q@s@q@s@q@q@s@i@i@k@i@k@i@k@i@k@m@k@k@k@o@o@m@o@o@m@o@o@m@o@o@m@m@k@m@k@k@m@k@o@m@o@m@o@o@m@o@m@o@m@o@m@o@m@m@m@k@m@m@k@m@q@o@q@q@q@o@q@q@o@q@q@o@q@kBo@q@o@o@q@o@o@q@o@o@o@q@o@o@q@o@o@q@o@o@o@q@o@o@q@o@Km@o@m@m@m@m@k@k@i@k@k@k@k@m@k@k@k@k@m@k@k@k@k@l_NQSSQYWWW]][c@c@c@a@c@c@e@e@e@][UUWUWUW]WWYWWYW][[][][[g@]]]_@]]]_@]]Y[YYYUSUSUUSUWWWWW[[[][[[[[][[OOOMKMKMACCACAIKIII@?@@?@EEGOQQQQQOQQQQQOQMKMKKMKMGIGGIGIGIOOOOOOQSUUSYWWc@e@c@a@a@a@WWe@e@e@e@c@c@c@i@i@o@o@o@m@m@m@m@m@m@c@c@WWQSQSSUSUSUIKIKKIIAA?AAA?AAA?AA?AAEEEGEEE@?@@@@@GE[Yi@_@]a@a@a@][Y[[[[[UWYWMMMKACAACBHHTR\\\\\\\\\\XRTj@f@f@f@\\\\^`@\\\\p@RTBDB@@?@@@?@@@?@@?JJJJJHDDBBDDPNJ\\VXXVXNLNLNLVVVTVLLLLLLLLLBB@BB@BFDDFDDBGGSS}mA?ATTRl@j@l@j@l@j@l@j@l@TVf@h@f@h@f@\\p@p@p@p@p@n@ln@H{@s@q@e@g@a@s@o@m@o@o@o@o@m@o@o@}Ak@g@g@s@g@i@i@k@CCi@k@B@j@bsDCY{AcAc@qAm@k@m@k@m@k@k@i@qFm@m@m@m@m@m@m@kA]g@]{@YWYYYYYOOQAAAFFFHFFFFGEGQQS_@_@_@_@_@_@_@_@_@_@_@_@_@_A]oFi@e@c@e@a@a@a@oHc@g@g@i@g@g@g@g@iN]_@QSKMKMKKMKMKM{Ba@_@_@o@q@o@o@o@o@q@o@]_@OQIIbpAL`@`@`@`@`@b@`@`@`@`@`@`@h@f@f@h@f@h@f@h@x@d@f@d@f@d@f@d@f@d@f@XXXLZXXVXLJLHFNPNNNNNPNNNNNPNNNNNNPDPNNNNNNNNNNNNNNNNNNNNNNLNLN@@@@@ECEECEEECEECEEDDBDRTRTq|Cn@l@l@n@l@l@j@l@pAd@b@j@h@j@h@j@j@l@l@l@l@l@l@l@h@j@h@j@h@p@n@n@p@n@n@n@n@n@NPn@n@l@n@n@n@j@j@l@j@j@kjBm@m@m@k@m@m@a@c@a@_@a@i@sAk@m@k@k@k@k@kFk@m@k@k@m@Y[c@c@c@c@[[edGh@j@h@j@h@j@h@j@h@j@h@j@h@j@j@l@j@j@j@h@h@j@h@h@Lp@p@p@p@p@p@p@p@p@r@p@p@p@p@p@p@p@p@p@p@p@p@p@p@r@jBn@p@n@p@n@n@p@n@n@p@n@p@n@n@l@n@l@l@l@l@n@n@p@n@n@n@n@n@p@n@n@n@n@p@n@h@j@h@j@h@j@j@p@p@p@r@p@p@r@p@p@r@p@j@l@j@j@l@l@l@l@l@l@l@l@l@p@p@p@p@p@xE`@j@h@j@j@j@l@j@j@j@j@j@j@j@j@j@j@l@\\^^PRPFDGIGIGIGGIDJDTTT`@^^^`@^^\\Z\\ZZ\\Zb@b@b@j@j@h@p@p@n@p@p@n@p@n@p@p@n@p@p@n@d@d@d@f@j@j@j@j@j@j@j@j@j@j@j@p@p@p@n@p@p@p@n@p@p@p@p@p@r@p@p@p@p@p@p@p@p@p@p@p@p@|Gh@|@j@h@h@j@h@v@p@p@lCf@f@h@f@f@h@f@{nBJDDDDVVVVVTRPPPPPPPPPPPPPJJJJFFF?@@?@@?@@??????A?????A?????A?????A?????A?????A?????A?????A?????A?????A????A?????A?????A?tURPRP\\\\Z\\P\\l@pAh@h@rAh@h@h@h@h@h@h@d@b@d@d@b@d@d@b@d@d@b@d@b@d@h@d@b@d@d@b@d@ZZJh@DHKMKMKKMEEk|@YWWWYWWg@{Ck@A?AArK\\Xt@XXfnIUUUc@e@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@g@e@YYm@m@m@m@m@m@m@m@m@i@i@i@k@i@i@k@i@g@i@g@i@g@o@o@q@o@o@o@o@q@o@o@o@i@g@i@i@i@i@i@i@i@]][[_@e@gfOj@j@h@p@n@n@n@n@p@n@n@n@n@p@n@n@n@n@l@j@j@l@h@j@j@h@j@j@j@h@j@j@h@j@j@h@j@j@h@j@j@h@j@j@j@h@j@j@h@j@j@h@j@j@h@j@j@h@j@j@j@h@j@j@h@hAbAf@h@f@f@f@f@f@h@f@f@f@bA`@l@l@n@l@n@l@n@l@n@TNj@j@j@j@^VlfEd@d@b@\\ZACSUSk@i@k@k@k@WWa@a@_@a@a@_@a@a@e@g@g@g@e@a@c@a@a@a@a@i@i@i@i@i@i@g@i@c@c@c@_@[[M[[[[[WUWWUWU][[s@Wfz@][Lf_@LNYQ\\MOWUSFFDF????????????BBDBBBAAAECCAACGBQSQQDDRsk@k@m@k@k@m@k@k@o@m@o@m@o@]]i@k@i@i@k@i@a@c@pAjoEf@f@NNLBBFDDFDDDDDDLJJJTRTVXXVXXXVXNPNJHHHHBBB@@?????@?????@??????@????DDDFDDDDDDDDDFDDDD@?@?@?@@?@@?@@?@?ACCCCKKKKKMKKKCACCFDDFDDRRPRRRRPRRHHHH@BB?A?A?A?A?A?A?GEEEEEEIKKKKKIKKKKIKKKKKMMOMMOMOMMOMMMMOMMGGGG?A?DHDNNLNNNLJHJHJA?????A????AMMMMOWUWW][Y[[[[Y[MMKEEEBBBJJJHXXXXXXXXZXXXXXXTVVJHH???KKKUUUUUSSS_@a@_@a@_@a@_@]WWUUUUEEEGDDBDBDDBDBDDBDBEEEE_SOOOOOM_AQQWYYWoBqOk@k@i@k@c@a@c@a@a@_@a@_@a@_@_@a@_@a@Qk@i@k@k@vpEm@m@m@m@m@m@m@k@m@m@m@_@_@_@SSSACCCACOMq@c@c@c@c@c@e@c@c@c@c@c@c@c@c@c@e@c@c@c@c@c@c@c@c@wAi@_Iq@g@oFg@k@i@mMm@o@m@o@c@c@c@g@g@g@g@g@g@e@cDezC@??d{Af@dBb@n@n@n@n@p@n@l@n@n@n@n@Jp@r@bBn@|Dn@qrDm@m@k@c@c@c@bm@W_@s@`Me@c@c@`C?A?????A???bsBYYWY]_@]]]_@a@c@c@gA[]_AsmDa@g@i@g@eOTTTTTTTTJJLJJLJJJLNPNPNRTRRTRRTRRRTRRT~rDPXVXkBa@_@k@c@c@c@e@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@c@WWYGGGGCCCECCCECMMMMOMMOMOMOMOMOMOMOMOMOMOMOMKMMMMw|@@@@?@UWUUU???@????@?????@HHTTTTTTypBQQSQQQQSSSSQSSSSSSSSSSSSSSa@c@a@a@a@a@c@a@a@a@c@YY[YY[YY[YY[YY[YY[YY[YYSSSQSQOOQOOQO|qKMOMOMMOMOMOOMOMOOMOOMOMOOMOMOOMOOMOMQOMM_@]_@]_@]_@]_@]_@]_@]_@]_@]_@]_@]]_@]_@]_@]_@]_@]_@]_@]_@]_@]_@c@c@c@c@e@c@c@c@c@d@f@f@d@f@f@d@f@f@d@f@f@f@h@f@j@h@j@f@d@f@d@b@d@d@d@b@d@d@p@n@p@n@p@p@n@p@d@f@d@f@d@f@d@p@p@n@p@n@p@l@l@l@l@l@l@l@h@h@h@f@d@f@d@f@f@d@f@d@f@XXXXXf@f@f@}Lo@o@q@o@q@o@o@q@o@q@e@g@g@i@i@i@i@]_@]_@]]_@c@c@a@c@c@c@c@g@g@g@i@i@g@i@i@g@g@g@g@g@g@g@i@i@i@g@e@]]]]_@]i@k@k@k@i@m@o@m@m@m@o@m@c@c@c@]]]]h@h@h@f@h@h@h@d@b@`@^^`@^`@^^`@^^`@^TRTRTTRTZ\\Z\\f@f@h@f@f@h@b@b@b@j@h@j@h@h@j@pAh@f@f@h@f@f@h@d@f@f@d@f@f@d@f@f@f@d@b@`@`@b@`@b@`@`@b@`@b@`@`@b@`@b@}nK]]]_@]]]a@a@a@o@o@o@MUCKGI}`E`@`@`@LXZFFF?????ATRRTRRTRRTRR^^\\^\\^d@d@d@d@d@d@d@d@b@l@j@`cBwA]EOIIK[][[[][[USUUc@c@c@c@[[[[Ym@k@m@k@m@k@m@k@m@k@m@iAe@e@g@_@a@_@_@a@_@_@_@a@]_@]_@]g@e@g@e@e@g@e@]]]]YWWYWWYc@a@c@c@c@c@a@c@c@g@g@e@g@g@q@q@q@o@q@q@o@m@o@m@o@m@m@o@GGEIIGQOe@e@g@e@e@e@g@e@g@]]_@YWYYWYYg@e@g@g@e@g@g@g@tcHWgAm@m@_AQSk@m@k@c@c@g@g@M[[a@_@a@a@_@a@_@a@_@a@_@a@_@a@_@a@_@a@a@a@c@c@c@c@a@c@a@c@a@a@a@c@a@a@a@a@c@a@a@a@a@c@a@a@a@a@c@a@a@a@a@c@a@a@a@a@c@pe@b@b@rcCNNVM]QQEE?AAACAACGGMMm@_@]]a@_@i@i@i@g@a@_@_@_@_@_@_@_@_@_@_@Oo@e@c@a@a@e@a@a@a@_@a@i@i@i@?g@yAq@q@o@q@q@q@q@q@q@q@q@q@o@q@q@q@q@q@q@q@q@q@s@q@q@s@q@s@q@s@q@s@q@q@s@q@o@o@m@o@m@eBq@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@q@s@q@q@q@q@}@o@q@q@q@q@q@q@m@m@m@o@m@k@m@m@m@g@g@g@g@g@g@g@g@g@i@g@g@g@i@e@e@e@c@a@a@a@a@a@a@a@a@a@a@a@a@a@a@a@_@a@a@a@a@a@CAACASUSU_@_@a@i@i@i@i@i@i@i@i@_@a@_@_@_@a@_@_@e@c@e@c@e@e@c@{Ai@g@i@g@i@i@g@i@g@i@i@g@i@g@i@SSQIGIGGIGIGUUWWYWm@k@m@m@m@k@m@m@o@q@q@q@o@q@q@o@q@q@q@va@GGGIGOGQSSQGEGEGVPPRPDAg@kK[][]MOMUUWUUUUWOFi@MbbJo@m@o@m@o@o@m@o@m@o@m@q@s@q@q@q@_@kAg@i@g@g@???????A?????Tb@HHd@zj@TXZZZVVV^\\\\^\\^\\RRRTNPPFHJHHJHHHJHHFFFDFFDFFDFFFDF`@b@_jA@f@f@BDFBXVXXVVpsGa@c@a@a@a@a@a@a@a@c@a@a@a@a@sJe@g@e@e@i@k@sEoFg@g@g@][]i@g@g@g@aCWWWUWUUWyI_@a@a@_@oAm@k@m@aDYYWYYgAk@k@i@]]]rBb@b@`Coh@`@b@b@`@b@`@b@`@b@b@j@h@h@Nn@l@l@l@l@l@l@n@l@l@|An@n@n@n@n@p@n@n@n@n@n@n@n@n@n@n@n@n@d@b@b@b@b@`@`@okDn@n@l@n@l@n@l@n@l@n@l@n@l@l@n@l@f@h@f@h@b@b@b@c@a@i@_@_@a@a@aZDBBZXZA~`@FBb@b@`tEe@e@e@}bAc@i@i@i@i@g@i@i@g@i@g@i@_EYYa@a@a@_@a@a@a@a@KKKGGGGGGGGGGGSSSSWYu@zA{ZM[Y[Y[UUUeAc@c@c@c@c@c@c@c@k@i@i@k@a@c@a@c@a@c@KMMSBDBDBEEC]][][][]`EPP@AEEEPVPd@dFl@n@l@l@l@`@`@`@b@`@dA\\RxCXXXVs@ctC@?@?@?@?@?@?cz@k@k@s@chGRFHFF??????????????A??????IKYOlbHK_@OOOQOsiE`@b@`@b@b@tAl@j@j@l@j@j@l@dzHOMY[Y[Y[Y[e@c@e@e@e@e@e@e@QSGuuAIKIKIJJJ\\\\^\\RRFFFFCCACCAqyBLwhDe@e@e@k@i@k@i@Wc@c@[[[_@_@_@_@_@_@_@_@_@e@e@e@e@e@|kJ??A???A???A???A??A???A???A???A???A???A???AJHHXZXl@n@n@l@n@n@l@n@n@d@d@d@d@b@d@d@b@d@d@b@d@b@d@d@b@d@VXVHHFHHFHHFHHcDh@h@n@n@l@n@l@n@n@l@n@n@l@f@f@d@f@f@d@j@j@j@j@d@b@b@d@^p@r@p@p@r@p@p@p@r@p@p@p@p@p@l@l@j@l@l@utMj@h@j@p@n@p@p@n@p@p@n@p@p@p@n@p@p@p@n@p@j@l@j@j@l@j@j@j@l@j@d@d@d@f@\\\\^\\\\^\\\\^\\^\\\\^TTT\\Z\\XXXXXZXXXr}BN^LJpcDdAf@f@l@fJ{cBxw@q@uQBCCCCCACC@B@B@B@MMMWYYYjEGUUWUGEEEEDDFDDFD???A????EECQQO??????HHHTRTBluAGQklAZZt@TVPNNEE[[[Y???HFRRRRRJLJLJDXVl`D]]]]_@]]]]]_@]]]]]a}Cm@m@m@m@q{HpC\\^\\\\^\\^\\lAtEn@b|Aa@a@a@a@a@a@_@a@a@a@a@a@a@a@_@a@a@a@a@a@a@a@_@b_D]]_}D_@a@jjC[Y[}[q@q@q@q@q@q@q@q@c@c@c@c@e@c@c@c@jLn@l@n@l@n@l@n@h@j@j@h@j@j@j@h@j@j@h@j@j@j@h@j@XXb@`@b@b@`hDAAAAQOQOFFFHFFFFHFFF_@OOk@m@k@m@m@a@c@OOOepBi@LJLZZZZ\\ZZZZZZ^`@^^^^`@^^^`@^^^`@^^^^`@^^^NNNNNtmIk@m@m@m@m@m@k@i@k@k@i@k@]]]_@[]]]]][]]]]]g@i@g@g@i@g@i@g@g@i@g@g@i@g@g@i@g@Y[YYYY[YYY[Yi@MMMa@a@a@QSQQ_@_@]_@_@[[][[[[[[][QSQQSKMKOMMKMMUUUWU??h@f@h@f@h@h@f@h@h@n@l@n@n@n@n@d@b@d@b@d@b@l@l@j@l@j@TRRRRRT{QcMk@o@o@}Ao@o@do@e@g@g@vsAi@g@i@g@i@g@i@g@i@g@i@g@i@i@i@i@i@i@i@i@i@i@c@e@c@e@e@c@i@k@i@i@i@k@i@i@[[[EGEGEqNi@i@k@cyBZZXZZXZZ`@b@b@`@lAd@Pb@d@b@d@b@RRPRj@l@j@vA`@rd@_@_@gAi@`Df@d@f@f@b@`@b@b@b@b@b@b@\\Z\\\\\\\\VXVXXj@PPZZZZf@d@f@j@h@j@j@vA`@`@b@`@`@`@b@`@`@b@d@f@d@f@d@f@d@f@d@f@d@f@lAf@f@f@f@f@f@f@f@f@f@f@f@f@f@f@^^\\^\\n@l@l@n@scB]]]]]]]][]]]QQa@OQOc@c@c@e@c@UUUUYUUUWUe@e@g@_@_@DDFDDPR\\^\\Nb@`@`@`@b@`@`@`@b@`@`@b@`@`@_i@BBBi@i@k@i@k@i@k@k@_@_@gAWUSSSSc@uGoAk@k@k@m@`d@p@n@l@l@n@l@h@f@Z\\\\q@VXXVXBDBBBBBTRRTR@B@@Y[~@AAASSSSSCCECC`uASSSSSSSSSSp@p@r@p@p@p@p@p@p@p@p@p@r@p@p@p@p@p@p@dBp@p@p@r@p@p@p@r@p@p@p@r@p@yrMJLJJJJXZXZZXZZZZZZXZb@`@`@`@ZXXX@B@@@@@Bk@i@i@i@CACACAm@k@m@m@IKIIe@c@c@c@c@c@c@c@c@c@Y[[[Y[[Y[g@g@g@g@g@g@g@i@g@g@g@kAYYYYWYYYYWSSSSSe@c@e@c@e@c@i@i@i@i@OOOOOOq@o@q@o@q@o@q@o@o@q@o@q@o@q@o@q@o@o@q@o@q@o@q@_Bg@e@vbAPWYY_A[][][]][][]]c@e@e@e@e@c@e@e@e@e@c@][[tGd@f@f@d@f@X\\o@k@k@k@i@k@e@e@c@e@EEGEGEHFHRFFA??A?A?A?A??A?AjbBVVmAWYMe@e@c@s@q@q@s@q@q@s@q@q@s@q@s@q@q@s@q@q@s@q@q@s@q@q@a@_@_@_@_@m@k@m@k@m@k@m@_@_@a@_@_@VXXVXXVXXXtzBq@q@q@o@q@q@q@o@q@q@q@q@o@q@q@q@o@q@q@q@q@o@{Bq@q@o@q@o@q@g@i@i@i@q@q@q@q@q@q@o@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@e@g@e@g@k@m@k@m@k@m@k@~h@JKsAm@g@i@i@Uc@c@c@c@xNi@g@g@i@g@i@i@i@i@_@_@_@_@_@_@m@k@m@k@m@k@AAC[]a@c@@?@?k@m@m@m@k@sAc@e@m@o@m@o@m@o@m@o@m@o@m@@?UWWWWUQOOOOBBDBCECECCEFDDDDBXXZXXPRPPjeA???Ai@i@i@g@i@i@i@i@i@i@m@m@k@m@m@k@m@m@m@k@m@k@k@k@m@k@k@g@i@g@g@g@i@e@e@e@e@i@i@yAo@m@m@o@sAe@m@o@m@o@m@o@m@o@gAo@o@o@o@o@o@o@o@m@o@o@o@o@o@q@k@k@k@m@k@k@k@k@k@k@k@k@m@k@k@g@g@e@g@g@}Ac@c@e@q@o@q@q@q@q@q@q@c@c@c@x@zdCWWUWWWIKI????????????????A???????????HJHRTRR{@o@o@o@q@o@o@j@h@h@h@f@f@f@oHMMMMMM]_@_@_@_@_@_@m@m@m@m@m@m@o@m@m@o@o@o@o@o@o@o@o@o@o@o@m@m@m@m@m@m@o@o@q@o@q@o@o@WWUWrhC?[][][][]WYWWWYWWWYOQQQQQQk@k@i@k@k@k@i@k@z_BZZ\\ZXZ`@^WYYY_@Wa@aAa@a@a@_@a@_@a@aAi@i@i@k@k@k@k@k@k@k@i@i@i@i@k@k@k@k@k@m@k@m@m@o@m@m@m@o@m@m@o@e@e@e@e@e@e@e@e@e@e@c@e@c@e@m@o@o@o@o@m@o@o@o@o@m@o@o@o@k@m@k@k@m@k@m@_@a@a@c@k@k@]Qi@i@i@i@i@i@i@i@i@i@i@g@g@i@a@a@m|Bm@m@o@m@a@c@a@a@a@c@CC_@}Ao@o@o@m@o@o@o@m@o@o@o@i@k@i@k@i@k@k@k@k@k@q@o@q@o@q@q@o@m@m@m@m@m@m@m@m@k@k@b`D?????????????OOOOOFDDDDDDDD???@??I[QOQOQOQQOQklAQOOQOOQk@k@m@k@m@k@m@k@m@k@m@k@m@k@m@k@[Y[Y[Y[Y[e@g@e@e@g@e@MOMMMMMCECCCECQQOQHHFHHHHHFHHHHHHMMMMMMMMg@i@g@i@g@g@i@o@q@k@lxBJJBJ]a@c@a@c@[[[][[[[[[c@c@e@o@q@o@o@q@WWA?A?A?ASQ_@MMPNN\\\\\\LJJLJJLJJLJJLJVb@fAb@b@q@eAse@NPNNNPNNNB@@@@@D@@m@m@k@g@g@e@g@g@e@dpCDCECEECECEEC[[][EGJJJJJJYKyu@`@wAi@k@o@q@o@o@q@i@k@k@i@WUWUWe@e@e@g@g@g@g@g@g@]_@_@_@_@_@e@g@e@g@e@g@e@YOMOMOMA??A?[Y[ruB@@SSUSSSSSUS_@a@_@a@_@m@o@m@m@m@o@YWYYYa@_@a@gmEf@f@f@l@l@l@l@j@l@l@l@j@j@j@j@j@JHJHJHj@h@h@h@j@hgAY[m@k@k@k@k@k@k@i@k@a@a@bPa@c@a@a@a@a@lgAf@f@h@f@h@f@h@`@`@`@^n@l@l@l@l@l@l@l@\\\\\\\\\\[][][][]o@o@o@o@q@o@o@o@o@q@o@o@o@q@e@e@g@a@a@c@a@c@a@m@m@m@m@m@m@m@i@g@g@m@k@k@k@m@k@k@m@k@k@gG]_@_@_@yCfaDb@`@nBcFm@m@m@m@o@m@g@e@g@g@q@o@q@k@k@k@k@k@k@k@k@k@i@g@e@e@g@e@MOj{D]_Aa@[g@g@g@OMOOSUm@o@o@m@o@a@c@j@l@j@j@l@j@j@l@j@j@l@j@|@ubBN@??@???@??@e@e@e@@??@?m@o@_@iAm@dg@s@q@q@a@m@k@i@i@i@c@WYVJf@h@f@h@f@f@Rr@p@n@n@n@rAj@l@j@j@ZXp@p@p@p@p@p@p@p@p@p@p@??????@??????@?????l@iy@[[][[q@q@o@{Ai@vG??A?`wC_@_@SSOAACAl@n@l@l@n@l@n@l@n@n@p@n@p@n@n@r@p@p@r@d@d@d@d@d@d@d@f@f@f@h@Su|Ag@g@i@fCl@j@l@j@l@j@l@l@?ZZ\\w@lAp@p@p@p@p@p@p@n@p@p@l@j@j@l@j@j@l@j@l@j@n@n@n@n@oiEp@n@p@n@l@n@n@n@n@n@bBp@p@n@p@p@p@n@p@p@n@p@p@p@n@p@p@n@p@p@n@p@p@p@p@@?@@@?@@?@@q@o@m@m@m@m@m@m@m@m@m@o@?A?AA?A?AA?AA?KIWKKKKKKKKKIKKKKKKKAAAAAAAABDBDBTTTTlr@n@n@n@n@n@sDm@k@Mc@a@a@g@g@g@g@c@c@uAq@q@q@q@o@IEEj@xD\\m@m@k@m@m@m@k@zTm@m@m@WWWo@Hx@p@XZXh@h@h@f@f@h@f@h@f@h@f@d|DJJJJLLLJLwaCFHo@Qi@i@g@i@i@i@m@m@m@k@m@m@][[][o@o@o@o@o@o@o@o@o@_@a@m@m@OOOa@c@EEc@c@c@KKM_@a@k@k@MMMWWUWg@i@]]]a@c@c@a@_@_@a@i@k@k@i@k@k@k@WWEEECOQi@k@i@i@k@]]QOOQc@e@e@k@oV\\c@_@_@ACCACACFHBFFDF????????PRPRRPRRPh@RRRRRT][[[[[m@{Am@o@m@o@l@l@b@d@b@rAl@pEd@d@d@d@d@`@`@`@`@`@`@yQs@q@q@_@_@_@_@_@s@k@i@k@k@k@i@k@k@i@m@k@k@k@SUSSUKKKWGBBBBBHTL~~Ap@n@p@n@p@n@n@p@n@p@n@n@p@n@p@n@p@n@n@`AXj@h@j@h@j@h@j@h@j@l@l@l@l@l@l@l@l@l@l@n@n@n@l@n@n@l@l@j@l@l@j@l@j@l@l@j@l@l@j@l@l@l@l@l@l@n@l@l@l@l@l@l@l@j@h@j@h@h@j@f@h@h@h@f@d@b@d@b@b@d@b@d@b@b@d@b@b@d@b@d@b@b@d@WYWECm@o@m@m@i@k@k@q@o@q@q@o@q@q@o@m@o@m@m@m@m@m@m@m@q@o@q@o@q@o@q@o@q@o@q@o@q@o@q@_@_@a@_@_@_@_@{d@e@g@g@e@g@s@q@q@s@q@s@q@s@q@q@s@q@s@q@q@eBs@q@s@q@q@s@q@s@q@s@q@s@cBq@q@q@q@q@q@q@o@q@q@q@q@q@q@q@m@o@m@m@o@m@m@o@m@m@o@g@i@g@i@i@g@m@k@k@m@USUUUIIIIGIII@BBZ\\Z\\\\Z\\\\Z\\Z\\\\Z\\Z\\\\Zh@h@h@h@TTVTul@@?@@@@ZZ\\ZZZh@h@f@h@h@h@f@l@l@j@l@j@l@jBl@n@l@l@n@???@?????MOOUMMMWWWppEVVVVn@n@n@n@n@n@`@`@`@`@|An@l@^^^j@j@j@kmEm@o@o@m@o@m@o@o@m@o@o@i@k@i@k@k@i@i@o@m@o@LJLi@a@c@a@c@a@FFFFm@o@o@m@o@lAd@d@b@^CECECECE@@B@@QQQd@Nnn@QSVTTVTTXXDBJDBNLLLLLZx@^^\\nRUKIA???TTVTTVFFDFFTVTOOQOtaBCBn@XXAAAA?A?AQe@yFJFFDFFDFFp@r@p@p@r@p@r@p@r@p@p@r@p@h@j@h@h@d@b@d@b@d@b@d@ZXZXZ`@^`@z@j@h@h@j@h@h@h@h@f@f@d@f@p@n@p@p@b@b@b@n@p@n@n@_}GPNPPd@b@d@d@Lh@h@h@^^^^^d@d@Rf@PPPng@_@a@l@j@j@j@l@cA`@b@`@sBo@m@k@i@BB@BBB@BBB@Bn@j@f@d@f@Rf@f@@aAQQQQd@~@pA^hAfAZj@l@j@l@j@l@j@l@`@b@`@b@b@ZX\\RTTd@d@}l@f@f@h@f@d@d@d@f@d@d@d@h@h@h@f@j@j@j@h@j@j@f@f@f@f@d@l@l@l@j@l@l@d@d@d@d@j@j@j@j@j@n@n@n@n@n@n@n@n@l@j@l@l@j@l@j@j@h@j@h@j@h@h@q~@??A???A?b@b@b@bg@?B?@?q}@CACCCCCCCIIIIIWWYIGKIxO?????d@d@??@??@zDVVh@xAn@n@iF????@???@????@??VVaB@n@p@n@p@n@p@n@n@p@n@p@h@f@h@h@d@f@d@f@n@l@n@n@l@_g@d@z@n@VTl@l@@?@?@???@??`|B??????APNNN@?@?@@?@?@c@c@g@a@WYWW_@_@_@m@m@m@m@m@o@iBo@q@o@q@o@fVVTTTTvBDD|LACCACC?CCACCACCAGGGGGGGGGGRRTRRRR???@??????YYWYYYACACACACC[[[[][ACACu@q@q@s@q@q@q@s@q@q@c@a@c@c@_@a@_@s@q@q@k@i@k@k@a@c@a@g@i@g@g@i@a@_@a@o@o@o@o@o@o@o@o@o@o@o@o@o@m@o@m@m@o@m@m@o@m@q@o@q@q@q@o@q@q@??A???A??A??A??A??A???A??p~Bl@l@l@oDk@k@k@q@eBo@i@i@WWRP`F^|U_@_@QSSSg@g@e@g@g@}@USUUc@a@c@c@c@eAY[YY[YidD@@?@@@@?@@f@f@xAn@p@p@p@p@p@p@p@p@p@n@p@p@p@p@p@hBp@p@p@yxAh@j@j@j@d@d@d@b@d@d@p@p@n@p@n@dBp@r@p@r@p@r@p@p@r@xAd@`Bv@VXVm@o@m@m@?@??@?@??c@e@sjB@??Af@h@h@h@v@d@f@\\ZZZ???HHZZ@@@zjBp@n@p@`@an@k@CACCCAFq|B?j@l@@fsILLJLL_@MOMO]c@e@e@c@e@g@e@g@g@a@c@a@i@i@g@i@wAi@g@a@FDFO^d@b@tAh@j@h@h@y{@u@Ma@c@a@s@q@q@s@q@q@s@q@s@q@q@s@q@q@oBq@CCo@o@o@o@q@o@o@o@o@o@o@o@q@g@g@i@g@g@i@g@g@i@g@g@i@g@g@i@g@WUWUWg@i@g@i@GEGy_FHJHECEEEDFDn@TVVVTVVVPRPRPRPRPRPRXXXVXXXXXXXXXXXXnjC????A?RmdA^^YmAe@g@gBwDACDDF@BVXVXVXb@b@b@b@l@l@l@n@l@`@`@b@Z\\Z\\\\ZXX\\JJLQSQQQQQAAAAJLJVVVyrCo@o@o@o@q@aBdKn@b@b@b@b@b@`@^\\\\\\j@j@j@j@j@j@b@`@b@`@\\\\^\\TVVT}Nc@c@c@c@e@c@c@c@c@c@e@c@c@g@g@g@g@aBk@k@m@k@k@c@c@c@WYYWYWYWYWYYWYWYWYW[Y[i@i@k@e@g@g@q@q@q@q@q@o@q@q@q@q@q@q@q@g@g@i@g@g@i@g@g@e@g@e@e@e@e@g@e@e@e@e@g@e@e@m@k@m@k@m@m@k@xeBk@m@k@{Ac@|lFA?A??A??A?HHrvC_@]_@]_@g@i@i@i@i@i@i@Ws@WGG\\Z\\\\Z\\f@f@f@d@vAb@b@d@b@d@MKKM]_@kZl@j@jXc@inFQQOQFFFMOMOHF{bFl@n@l@l@n@l@f@h@f@f@h@d@b@d@d@d@b@d@d@d@d@f@d@f@p@p@p@n@n@n@n@n@n@n@n@MMMMMMMMMMMMM[[[[]CCEMKMMMKMMMUUWUWUUnbIq@QyAe@c@c@e@sRjF]]]]jCfaBf@d@d@DBDc@e@q@q@q@q@WYEGHHJHHJZ\\\\XZXkxDOMOMO]_@]]_@CACCCACBBBBBBBBNNNLFLdo@m@k@k@k@c@c@c@c@c@c@a@a@a@_@a@a@a@a@_@a@a@c@e@c@m@k@m@}mDg@g@g@]]]]_@]m@k@m@m@m@m@m@k@m@k@m@k@g@e@g@[YYg@e@g@g@o@q@o@o@q@o@q@o@o@j|HB@B@B@n@p@n@n@p@n@p@n@p@n@n@p@n@p@n@_Am@o@o@gP}oGo@m@m@o@m@m@o@m@o@m@m@k@i@i@k@i@i@k@i@i@k@m@m@m@m@k@m@m@k@k@m@k@k@m@dm@d@b@b@d@b@b@d@b@b@vfFb@`@CCCAEGCCACCCCCCCAGCOOO@@W[bq@j@j@j@j@_@_@k@k@k@m@pmCCECEHHFHHFHHFHHCCACBBDo}Ec@c@a@c@nBYWYe@g@g@{}Eo@o@o@q@o@g@i@i@g@i@q@o@q@q@o@q@q@q@o@q@q@k@k@m@k@k@m@k@k@k@k@m@o@o@o@o@o@o@o@o@o@lkHj@j@j@j@NNNUUUUSUUUUUWWWYWe@OMMOEGEGBB@BSSSSa@z`Ge@g@e@o@q@o@q@o@o@m@k@k@k@yAm@m@m@qd@VTV\\Z\\BBBBBVVTMKMDDwJq@q@o@o@q@o@q@m@o@o@xOPRPQQ^n@n@n@p@n@n@nTHJa@ke@d@f@d@d@d@f@j@j@l@_dAKMKKMKKMKKMKUUSUUUUUUUSUUUUUUSUGGEICAEsgAUSSUSU{gF_@]g@g@g@c@c@c@e@e@g@k@k@m@k@o@m@o@m@o@e@e@e@e@g@e@aFo@m@o@o@m@o@m@m@aCc@e@c@e@c@z~Hn@l@n@n@l@n@n@n@l@n@n@gyEa@a@a@a@a@k@k@e@e@c@i@i@i@g@i@i@m@k@e@c@e@a@_@a@_@a@k@m@l~FitHd@d@d@d@b@l@zEh@h@h@h@xAp@j`Jc@c@c@GGGIGGTTThCl@b@d@LDOe@UaeA`@`@`@`@`@fx@AACAAACA~GYYYY]]??@@?@gz@@DFFFF]]_@]h@j@j@h@f@f@d@VXX[_@]]_@]_@]}@]_@]_@]]][UUUg@QOQi@g@k@m@k@k@m@Oy@_@IGGGIGGIKGG?A?A?A?A?A?A?ALLL\\LLRX\\TR^b@d@b@d@jF\\`}AJXXh@j@h@j@h@j@^^LJYYYY?A`@^`@^`@^`@^`@`@`@`@`@`@`@`@bA`@exLl@j@l@j@l@j@j@nBp@p@p@p@r@p@p@p@p@p@p@n@p@p@n@p@p@n@p@n@p@p@n@bAj@l@l@j@l@^`@^`@`@`@`@Tj@j@j@j@XZZXp@j@l@TT`@h@\\d@`@^Jj@j@l@vAj@l@j@l@^^d@d@f@j@l@j@l@zAn@p@n@n@n@j@j@j@l@Lb@b@`@b@^ZPPPNPP^`@lAn@l@l@rHh@f@h@h@f@h@h@f@`@^^`Dl@pFj@j@j@Z\\Pp@p@p@p@p@bKf@d@d@d@zFb@b@b@l@l@n@l@l@n@l@l@l@n@l@l@j@j@n@l@nA^j@j@h@k[RRRRRnDRPRbATTVTHa@m@m@m@m@m@m@m@m@m@m@m@{Dc@a@iGg@i@q@q@q@q@q@q@q@q@q@q@q@yB}HiAaA_@i@qCoJk@mWwXeC~Ap@`BdWP\\^\\\\XVoDa@a@a@a@c@i@k@k@i@k@k@i@k@k@i@k@i@k@e@e@e@e@e@e@e@e@djFZZKKKOOOQOQOIIm@c@c@e@c@c@e@c@c@c@e@c@kAc@YWYWq@][][][][][a@a@_@a@_@k@i@i@m@m@m@m@k@m@m@m@m@m@m@m@m@k@m@m@m@k@m@m@m@m@k@i@w@o@o@o@o@o@o@cEo@g@e@e@g@e@g@e@qAo@q@o@q@o@q@o@k@k@i@k@k@k@i@k@m@m@m@m@m@m@k@m@sAe@WYWYWYWYWYWYi@k@i@k@i@k@WYSg@e@g@uAm@o@o@o@m@o@o@m@o@o@o@m@o@g@g@g@OMOen@b@d@b@d@d@^NTb@d@b@b@b@eLb@d@b@b@b@hAb@d@j@hOi@g@i@i@g@i@g@i@_@m@c@uJc@c@a@c@tMmDc@a@c@a@Nb@b@b@b@nC`Nc@kDe@g@g@e@g@fFd@qTcB|OeAe@c@e@e@iAsD]aPh@j@h@j@d@d@d@d@b@pAj@h@mAe@g@aCdBj@yn@l@j@j@f@f@f@f@h@l@l@l@l@VhwCf@f@h@f@f@f@ZaBaFq@o@q@q@q@_H{MWe@g@e@e@e@e@c@e@amD^l@j@j@j@j@j@j@j@l@j@j@j@j@j@j@j@j@l@j@j@j@j@j@j@j@l@j@j@j@j@j@j@g]j@l@j@f@h@f@f@h@f@f@mp@o@m@o@o@o@o@o@lLn@n@n@n@n@n@l@n@n@n@n@n@vBd@b@j@j@h@j@j@h@|Ij@j@h@j@j@j@j@l[j@j@h@h@f@h@b@b@d@Z\\ZZ\\x@\\Z\\\\\\\\\\\\Z\\\\\\\\\\\\\\Z\\\\\\h@j@h@h@j@h@h@j@h@j@h@h@j@h@h@j@h@h@j@pAf@f@f@f@h@f@f@f@f@f@f@f@nnFIKKIK??@?@?@?CWYWYWYWYYc@c@c@c@c@c@c@Um@OOSGEGGEGGEGGEGGEGGKMMKMKMKMWIIIQWYWWIY[YeCYYY_CEEEEEECEEUc@[Uk@k@k@k@wAk@g@i@i@i@i@i@g@i@Qy@]u@YYYYq@q@s@]EUSs@_@_@_@_@??A??A?A?A?A??AEIMGGGEGGBDBBDHBBDBBHBDBBHCA??A?Mw@Ue@e@e@e@e@c@e@e@e@e@e@e@UWUUWUUWYk@SQYWWi@GISMKKMKKKMeAc@a@c@c@a@c@frBECECIEEWWYWWYSSIGSGIIGI[[][q@q@q@q@o@q@q@q@q@q@q@q@q@q@q@q@q@o@o@o@uAe@e@i@i@i@wAa@q@i@g@g@i@gA_@u@UaAc@c@e@c@]]k@q@i@i@c@[c@c@o@o@o@o@aqBVx@`@^^^j@j@j@h@j@`@`@`@`@^`@`@h@f@f@pAf@h@f@f@h@pAXXXXXXXXXXXXXPRRPx@RRPRXh@j@j@j@j@j@h@j@j@j@puHWYWYWYWYWSSQSQSSQSSQS]][]]]OMOOMOOMOGKg@e@g@g@e@g@g@g@e@g@g@e@g@a@_@m@o@m@_@k@m@k@k@m@k@Mo@q@o@o@q@e@e@g@e@e@q@o@o@o@o@o@k@k@k@i@k@k@k@c@c@c@uAuAk@m@k@k@m@k@WWUWWW@??^\\\\^\\\\^\\p@R?@@?@@?VTTVTVTVd@d@f@d@d@f@d@d@f@d@\\\\ZFDFDMKMMM_@a@_@a@i@i@i@i@i@i@i@i@i@i@i@]][][][]]IIIIIIIOIKIIIGBDDDDBBBIIIIUUUWUUUWU[][][][][][][][QSY[_@_@g@Qk@k@m@k@a@c@k@m@m@]_@_@Q][IIIIIKIII]][]_@Wq@q@q@o@oAg@i@i@g@Wk@m@e@g@g@UUg@nkAIGFFmBUWUW[[[[][[[][[[]Y[{@iBeBk@k@m@qBwDkAQKIIKIy@YYYeGoHk@m@m@k@yAm@k@m@OKISSuKaAk@m@m@k@m@k@iBo@OGGEGEKGCQSSQSQSSQS]_@_@hfCo@o@o@o@o@q@o@o@o@o@o@o@Ke@e@e@Wg@g@g@g@g@]]]]OQQ{pAY[Y[Y[YWOQOYYYc@e@c@c@gAa@c@a@c@][]MbwBSOWYW[a@_@a@_@a@_@a@_@a@[e@c@c@e@c@e@c@g@g@e@g@g@g@g@KMMPNHHf@f@f@h@f@f@f@n@n@n@n@^\\\\^\\\\XV\\LRPPy`Hj@nLh@h@f@`@`@`@`@`@^`@`@dAd@b@d@b@nAh@pAf@~Gb@`@nElAd@f@d@d@f@d@f@d@d@f@XZXZXjBXZXRPPPRPPRPPPdAh@j@j@h@j@h@j@j@h@VXVVVXVVdAd@f@d@f@d@d@f@d@f@d@f@FVJKKKKMKDDDD`@b@`@`@`@`@`@`@`@`@hA\\^\\\\^\\NNNNDFDBBDBTTn@XVXVXPNPNNNJTPd@d@d@d@d@d@b@d@d@d@d@d@d@d@d@b@jAjAd@|Ab@b@b@b@b@b@`@b@b@b@h@f@vAf@f@~Ah@h@j@h@h@jw@l@vD`@`@^`@`@`@^`@e@[g@e@g@g@g@e@MjISiDSSSSicBCCEAY[YYIIId@^`@PRECaBa@AO@@@@@?b_Bj@j@l@j@j@`@|BNZ\\VZXZVXjDb@b@_\\Pd@f@f@d@f@b@b@m`@Xj@h@h@Nj@l@l@PJXT\\\\Z`@^^ZZ\\d@f@d@f@d@f@d@f@f@d@fCzB^^^^^^^^jTA`@`@`@`@`@|Hb@b@lBTVh@f@h@h@h@h@FFFDDirDf@f@f@f@f@f@f@d@f@f@HfhBj@b@`@`@ZVRDFJFFDPPV}@Qm@[Y[Sa@o@e@e@e@e@c@g@g@e@g@g@g@g@g@e@~@f@f@f@f@b@g@e@e@e@e@e@e@e@e@q@wnBrA|Ax@ZRd@d@d@d@d@d@b@|Lb@ro@i@g@i@QSQSQQKKg@g@~t@k@k@i@k@k@k@k@k@c@c@e@c@c@c@e@c@c@e@c@c@c@e@c@c@e@SUGQSQQQQQQQQ[[[][[[[][[[[[]HJHaAfA^^^^^^`@XXXXJDRPRPRPRRPR}}Ah@h@h@h@b@d@d@d@PNdBd@d@|@mE}Cm@aFdn@b@\\\\r@f@dKd@z@\\f@JBhAXVXVX^^^^`@^t@rA^PJJfFDDFDJDDDHj@zE\\^\\XZXhCHDCEMCCCCCp@XXXXLNLNLNLNLNNLNLNLNLlABDBBDDDDBDDDNNNNb@d@b@b@b@d@b@b@b@d@b@fPb@dM`@`@pSp@p@p@p@p@p@p@p@p@p@p@p@p@p@p@p@p@d@f@f@ZZgcCOWg@_@_@ajBo@m@o@o@o@m@o@o@o@m@o@o@Me@i@g@i@MOUUh@f@h@f@h@n@n@n@p@n@n@`L}Eq@}Lg@g@g@g@ryA`@`@|Af@f@rFh@f@v@VBTTRVVXV\\\\TRXZtAPPNPNNhAzATrTAA?WWUW????QOqlGm@}Am@o@mA_@_@m@o@m@o@o@m@o@aI_@aAq@]uEe@c@c@eAo[m@o@m@m@m@o@m@eBpxFh@h@h@h@dBtBbJhDf@f@f@Vr@|Gp@pQp@p@p@p@r@p@p@p@p@p@p@p@p@p@p@p@p@p@h@p@p@p@p@p@p@p@p@p@p@p@p@p@p@j@j@j@j@j@j@j@j@j@j@j@`@`@`@b@ZXl@l@l@l@l@l@n@l@l@l@l@l@l@Lv@b@dA`@sRo@m@o@}@s@_RwfGj@j@h@j@rQxOh@h@h@h@f@`@`@`@`@`@`@^h@f@f@h@f@f@pKXXhBrh@PRPRPRbCrCTT~uB_@SSUSUSUSUCGAACCCCCCYYYYYYYYYYGGGGGGOCCCACCCAh@Xl@l@j@l@VV\\GGIGIGIFHJHatDsDe@g@wAo@o@o@o@o@o@o@o@_|@aCk@e@e@e@mAg@g@hHg@uFn@_@zL`Ce@_Cm@m@k@m@k@m@xaBeAm@wBmA{@}A~_Gn@n@n@l@n@n@n@s}@o@o@m@o@m@o@_Wo@q@koEbCfB~Af@f@d@dAfhARTRTt@f@h@h@v|CA?APRPf@PBNBLBo@MKM[OMOOMOMOMOOMOMOO[MMMdLhAy_@ZbAXXZd@b@b@b@b@b@b@XZ^Zj@rAh@f@f@f@\\ZZd@LZ`@^LPRJTTP`@LVVV`@`@TPRPPR`]q@q@q@q@q@wFq@q@q@q@q@q@q@g@e@g@QQSQQqB_@]_@_@g@g@cO}@_@We@c@e@c@eDk@mAm@]]k@yAm@m@k@m@m@k@m@e@rMb@~DhLn@^n@l@j@|DjAd@b@d@dC~@`@^RPRRRRf@f@h@p@p@p@n@p@p@p@p@p@p@p@p@p@p@p@p@|Aj@j@j@j@j@n@Pl@b@b@JLXXXHVp@VVVVXVVVVXVVj@j@tAj@h@h@tAh@h@h@h@h@PZ\\^^\\^^^\\^^\\f@d@d@d@f@d@d@f@d@^^^^`@`@b@`@`@`@`@b@`@`@`@`@b@b@`@b@`@Jn@n@n@p@n@n@n@h@h@h@h@h@h@h@h@h@h@h@h@f@f@f@f@f@f@h@f@f@f@f@f@f@f@f@f@h@f@f@f@f@f@f@f@f@h@l@n@n@n@n@n@l@n@n@n@n@n@n@l@n@n@n@n@clHl@j@xBhBr@BDBBBn@XzLZZ{{Im@m@m@m@m@m@m@boKf@H\\NN\\^^fGf@d@f@d@d@p@l@b@^acAYkIpA\\\\\\Z\\\\\\ZnB{BQkAVHJRuB]]_@|vBwAw@q@oCso@_@a@_@_@_@Ik@k@k@i@k@k@k@[_@UW]a@e@jz@`@pBp@r@p@fHXXXp@VXVXVXVXtd@f@f@f@f@f@d@f@nC^^^^^^\\lCfEl@j@j@j@goBm@o@qL]y@OWSSS_@a@a@cAiCc@c@e@e@kAg@[cAe@e@rMXZXZZZX}Ez@~As@yBfAzGsBa@_@}Bl@V\\hC]]kBlEaBiErCW`F_@_@_@_@_@[gB@]dE\\ReDxFF_@_@]_@_@_@_@_@a@_@z@a@a@pC_@_@_@`Ga@a@uF\\tB~@^bA_@_GpFsCa@_@vBR}B^`@^^^^^eF\\^zBj@e@_@]zBaB]]WMUUQ|C_@_@_Aw@fDcEnAVVVuBdD^yFe@c@e@kJhBpC\\^b@hAb@hD^\\^dB}Uh@h@j@n@vA`CaMtApL`@bDn@gDyHgAk@|Ay@ovGrkGb@d@b@ru@wCyCq@q@s@q@s@q@wCs@g@g@g@g@i@aLWkjCm@m@m@m@m@m@m@m@m@m@{Fh`@l@n@n@`Hf@jA`@lqB}zAd@d@b@d@`@RPf@f@VVc@_Am@k@m@yAm@cJLJZJLXXXXXd@f@nAf@f@rHh@h@f@h@h@f@h@h@pAh@h@pAh@h@f@j@j@j@j@_@]uhAd@d@RNLJNZ\\^\\^\\LPNNPmAe@g@e@e@g@e@vEc@e@a@a@`RGGGGISUSo@[[[[Y[[}AwBg@g@eAbFe@IeB_@pEm@g@e@e@iAvG{Cc@cArvADxD^^{aBY[[SUeBB_@c@c@tFeA]q@q@cBq@q@q@jKc@c@e@yAk@m@k@m@ohAe@c@c@c@c@e@c@c@c@c@e@c@OQOOQOYYY[g@g@g@g@sAi@i@k@i@i@k@i@_@]_@_@]_@pnD]]]]_@]]]]_@]]]{@]KeDw@c@a@dVk@]Y[Y[[Y[OKSU\\|@^^^PZbAs@Se@SUUSWOgAUhCXmB`CRRlAfAR[[[[[[[aC~AjCT`@}E_@jFYYqD_@~F{@mBY[rAv@eBzDdd@wAe@mDa@_@cA_@a@kIe@g@yESyBMECa@b`Ac@c@e@c@e@c@[QOOGKdHmEjCg@g@wCx@aAGjJ@e@g@g@e@g@g@e@g@KGGg@pKg@g@g@g@g@oAm@rDoDiAA^]vJcIo@lHkBa@sCIGElJ_@oDqAgz@RRRXxBhBh@~D|EzB\\ZZZfCb@b@zBh@j@h@fCfc@_@_@_@_@g@e@g@g@e@c@e@c@e@c@e@c@c@w@gGcBo@q@q@o@q@tc@c@c@mOeA{Le|G`@BBWWm@m@k@fqEeH_@]dBh@_f@wRq@o@~bF_@_@_@a@_@_@kAe@c@c@c@e@c@c@e@c@c@lrAjAf@d@f@d@d@f@_eKbD??@???yBfFl_Ge@c@c@c@mB_BpQoCc@wHmAjBaGe@hVsB{PvBX`@bB`@ZXn@\\\\z@nYOiKeHsDgAc@c@_B{Exg@u_@rEj@xAfNrDxAqB]yCqFuF_HfRg@g@e@e@g@ej@oAnB{@]bD}AdJQQQ_GZbHuCaEvBlAqqL\\Z\\\\`@b@`@p@n@p@n@p@p@n@p@n@p@n@p@n@p@n@p@n@p@p@n@p@n@p@n@v@f@f@zaL`UxEkG]OfIuAe@e@c@kA\\zGVwByd@SQQSQQQSQQQSQQSQSu@_@h|@p@p@p@r@p@bBp@s^a@c@a@a@c@|Aa@a@a@a@a@a@a@a@}EnzBMKKMY_Ac@e@c@e@c@c@e@c@e@c@i@cF]qAq@q@o@qCk@k@i@iJm@_b@tEn@aDm@k@k@kgB[{@{BKMKKKK~i@k@m@m@KKKkkAnBr@XjAgE[[FrA`CwCYgrD}C|cGj@l@j@l@j@l@j@l@j@l@j@j@l@j@l@j@l@j@l@gC_Ac@gAc@y@YA?A^z@x@}B]nBGGd@VXl@l@l@l@n@l@l@l@l@n@l@zAl@j@|NpUb@tAr@p@r@p@p@r@p@r@p@r@p@p@r@p@r@f@vBf@dYh@h@lBXZo`E}B_@cD","ny":"qprsFl@l@j@l@l@f@f@f@f@`@b@`@b@Z\\ZJLJDBDB????A???CECCECCELHJ^\\h@h@f@h@f@h@f@l@l@l@d@b@b@Nn@n@n@n@n@n@n@n@h@f@h@`@b@`@d@d@d@d@d@d@d@d@d@d@d@d@d@d@d@LZ\\ZZZZ\\ZZZb@`@`@b@`@b@`@b@`@V^`@`@^\\XZXXXXXRRRTRRRRPRPZ\\Zf@f@n@l@n@l@n@l@n@l@n@l@n@l@n@l@n@n@l@n@l@P`@`@XZXNLNNNLNNVVZZd@d@d@d@h@h@h@h@f@h@oBe@e@e@e@e@c@e@e@c@m@m@m@m@m@m@e@g@q@q@q@q@q@s@q@q@k@m@m@k@m@m@k@m@m@m@m@o@m@m@m@m@o@m@m@g@g@g@e@i@g@i@g@o@m@m@o@m@o@m@q@o@o@q@o@q@o@q@o@q@o@o@q@o@q@o@q@o@o@m@o@o@m@o@m@m@o@o@q@q@o@q@q@o@q@q@o@q@q@o@m@k@k@m@k@k@k@m@k@lrQa@a@a@a@_@a@a@a@a@a@_@a@a@a@a@a@_@a@a@a@a@i@_@a@_@a@a@_@a@_@c@c@c@YUi@i@i@i@m@m@k@o@q@o@o@q@o@o@o@q@o@o@q@o@o@o@q@s@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@i@i@i@i@i@o@m@o@m@o@m@o@m@o@q@q@q@q@s@q@q@q@q@q@q@i@i@i@i@g@g@g@g@e@g@k@k@k@o@m@o@o@Oi@i@i@m@o@m@m@o@o@q@o@o@o@o@o@o@Qq@q@q@o@q@q@q@q@q@q@q@q@q@q@o@q@q@o@o@m@o@o@m@o@m@m@m@m@k@m@m@k@m@m@k@m@m@m@k@m@o@o@o@o@o@o@o@]]_@c@e@]_@]_@]]_@]_@]_@]e@e@g@e@c@e@c@O_@a@q@q@q@o@q@q@q@q@q@s@q@q@q@q@q@q@s@m@o@o@m@o@s@o@o@m@o@o@o@o@o@o@o@o@o@o@o@k@k@k@m@k@k@k@o@m@o@m@m@o@m@m@o@i@i@i@g@i@k@i@i@i@k@i@i@k@i@i@i@k@k@i@k@k@i@k@k@[YMa@a@c@a@a@a@a@k@i@i@k@i@i@k@i@k@i@i@k@i@i@c@YYYSQSIII??@????@????@????@?EGEGEEOMOMUWUUUWUUUWUUWUUUWUUUWUUUWWYWa@_@_@_@_@_@a@_@_@_@_@_@a@_@_@_@]]]]]_@WWWWUWUWUWUWUWUWUWUWUWUWUWUWUUWUUWUUUWUUUWUUUUUUUUUUOOQ]_@_@_@]g@e@e@e@e@g@e@e@g@g@g@g@g@g@g@e@g@g@g@g@g@g@g@g@g@e@g@g@g@UWUYWWYWW~hPk@k@k@k@k@k@a@_@m@k@k@g@U_@_@q@q@q@q@q@q@o@q@q@q@q@q@o@q@q@q@q@q@o@q@q@q@q@q@q@o@q@q@i@g@i@e@e@e@e@e@OYe@e@q@o@q@q@q@q@q@q@q@q@q@q@q@q@q@q@q@[]O[[k@k@i@k@i@a@[]]_@]]]]]]_@k@m@k@o@m@o@o@m@o@m@q@o@q@o@o@q@o@q@o@k@i@k@i@a@_@k@a@a@q@o@c@a@We@g@g@e@g@e@][_@a@_@_@]KMYUUUSUSUSUSUUSa@_@a@_@a@a@_@a@_@a@_@a@a@SQ][[[[[]]]]i@g@i@i@i@g@i@g@g@Um@i@vAl@j@n@n@ZZVTVTTLd@d@d@d@^^RRJHJJHJHFPPNTRRTRXX\\ZZ^`@^^^f@f@f@f@f@h@h@h@f@h@h@n@p@n@p@n@p@n@p@n@p@n@n@n@n@l@n@n@l@n@l@l@n@l@l@n@l@l@n@l@l@n@l@l@j@l@j@h@j@h@j@h@l@l@l@l@l@l@n@l@l@l@l@n@n@n@n@n@n@n@wEQSEg@i@g@a@a@a@_@OMOO_@_Ac@a@c@c@YYWYYY[YxEh@f@f@V`BFFf@dBf@d@f@r@TFDFNPNNPN\\^\\\\AACAALLLLh@h@h@h@h@h@f@h@h@h@f@h@f@f@f@f@f@f@f@f@f@f@f@f@ZXZXXXXXXXXVXd@d@d@d@b@^\\\\\\d@d@b@d@d@b@b@d@b@b@d@^ZXZ^^^^^^^^d@d@d@d@d@d@d@d@d@d@}nDbAh@h@h@xD\\\\DFJHFFFFFFLLLVTVVTVZZ\\ZZZVTVVTVTVTVVTVTVTVTVXXXZXXXXXNLNDFDDFDDDDRPRPf@d@f@f@f@h@f@f@f@h@f@`@`@`@^`@`@`@`@^`@`@`@^`@`@`@f@h@h@h@h@f@h@h@b@b@b@b@`@`@^`@`@`@^`@`@^\\\\\\Z\\\\Z\\\\b@d@h@f@h@f@h@h@f@h@f@h@h@f@h@f@h@h@f@h@f@h@h@f@h@Z\\Z\\ZZ\\Zb@\\^\\\\^\\\\\\^\\\\H\\\\^\\\\\\^\\\\\\^\\\\^\\\\eA[[][[][[][[][[e@[][[][][][{A[[Y[[[[[i@i@i@i@i@i@i@k@i@i@i@i@i@i@i@i@i@i@i@i@i@i@i@_@_@]_@_@_@]_@_@c@e@c@c@e@c@e@c@c@e@c@e@g@g@i@g@g@i@g@i@g@g@gkDk@k@k@k@c@c@g@i@g@d@f@dEf@ZZ?????????@???JJJLDDDDDDSQSS@@@@@?GIIIUUWUIIKACACACCA`@l@l@l@DBDBRRPh@f@h@h@f@h@f@h@h@f@h@f@h@h@f@h@\\Z\\\\\\Z\\\\\\Z\\\\\\Z\\\\\\\\Z\\Z\\Z\\Z\\ZZ\\`@`@`@`@`@f@d@d@f@b@b@d@b@b@b@d@ZZ\\ZPNPTPNJJHJJHJRPRXXXXXXXXXj@NXXXXXXXXXXXXXVXXXXXXXXXXXXXXXXXXXXXXXXVXXXXXXXJHJ@@?@@@@?@@@@?@@?@IIIIIe_MZZZZZZZZZZXZZ\\\\\\\\\\\\\\\\\\Z\\TRRRRRPJJJJJB@B@CIEEMMMMOMMM@@@NLNXPP`@`@`@`@`@b@`@V|CZ\\f@d@f@f@d@f@f@d@h@h@f@h@h@f@h@h@f@h@h@f@h@~Cf@f@h@b@d@b@jBVTVlZTVTTVVTVV^^~B^`@^`@^`@^`@^`@^^`@^`@^VXVTTTTTTTTTTTTTTTTTTTTTTTz@NLNDDDDDD????A???A?A???FFFRTR`@`@^p@h@f@h@h@h@h@h@h@h@h@h@h@h@d@d@d@f@`D`@h@j@j@h@j@j@h@j@j@h@h@h@h@j@h@h@h@h@`A^l@l@lVn@n@p@p@p@p@p@p@p@n@p@p@p@p@p@l@h@h@h@j@h@p@n@p@p@n@p@p@p@n@p@l@l@n@l@l@l@n@h@j@Nh@j@bAb@`@^^^^\\^\\\\^\\^\\\\d@f@d@vAn@p@p@p@n@p@j@l@j@j@j@n@n@n@n@n@n@n@l@n@n@l@n@l@l@n@l@l@l@n@l@n@l@l@n@l@n@l@l@n@l@l@j@l@j@l@l@~@Rp@n@n@p@n@p@j@l@xAj@j@j@j@~Dj@lAb@b@f@f@f@f@f@f@f@h@h@h@h@z@p@n@p@n@p@n@p@p@n@n@n@rJh@h@h@vUp@n@n@p@n@p@p@p@p@p@p@p@p@n@p@p@p@vAl@j@j@h@f@h@h@\\^`@\\\\^^^^^^tI`@`@`@`@`@`@`@`@`@`@`@`@ekGMKKKKMKKOOOMOOOOMOOOOOMOOOOOCMMKMMMMCACCBBBBBBBBBBBBDBBBBBBDBECECEQSSQ[[[[[[Y[UWUIIIGIIIIIIIIIIIIISUSGa@a@a@a@KUSSQSMOOOOOOMOO?@HHJHHCCEIKCQIa@_@_@a@UWUKKKA?A?AIIIYWYYYWYYWYYMMMCAACACACACAAA@B@LLLVVVVVVVVFFFFFFACCCCKQQQSQCECE????@??????????????????????DFDJLJLJLLDDDF?AA?AA?A?AA?A?MOMMWYYc@e@c@c@c@c@e@c@e@c@e@e@c@e@c@e@g@g@g@e@o@o@o@o@o@o@m@o@o@c@a@c@c@e@c@_@]_@WWYWWWYWWWYWWYWAAAACAAAAACASQSSQSSQGEGEG@@@@@@@@@@@@HHJHHHJHJHJHJHJHJHJJHJ?@@@@?@GEGGGGEGGGGEGOGGGEGGGEGGGEGGGEGGGEGGGEGGAEGEGGEOOOOOWWWWWWWWWWWWn`Li@k@i@i@c@c@c@a@_@_@_@][]][]_@]_@e@_@Yc@e@e@c@e@e@m@g@g@g@g@g@g@g@c@c@c@c@c@c@c@c@o@e@e@e@e@e@e@g@e@e@e@_@a@_@a@_@i@i@g@i@i@i@g@i@a@a@a@_@a@g@g@g@g@e@g@g@g@g@g@e@g@c@c@c@o@q@o@o@q@m@o@m@o@m@o@i@k@k@k@k@o@m@o@o@m@o@k@m@k@m@m@m@o@m@m@m@m@m@m@o@m@m@m@o@o@o@o@o@o@q@o@m@o@m@o@o@m@o@o@m@o@m@m@m@o@m@m@k@m@k@k@a@a@a@a@c@a@UWUOOUUUUMMOOQKIKKIKIKIUWY[e@e@e@c@i@i@i@i@i@i@g@g@g@i@c@e@e@g@g@g@i@s@q@o@q@o@q@o@g@i@g@i@g@m@m@k@m@m@m@k@g@g@g@e@i@g@g@_@a@c@c@[WUWWWS]]]]]_@[Y_@_@a@a@c@_@_@k@m@k@k@m@Me@e@e@c@_@]]]_@YMKWWUUY[[[_@]q@e@g@a@a@a@o@o@m@o@o@o@o@o@o@o@o@o@o@m@m@m@m@k@m@m@i@k@_@q@o@o@i@i@Qo@i@i@i@i@i@g@g@i@g@i@g@g@e@e@g@e@m@m@m@m@m@m@o@m@m@m@m@m@m@m@o@m@m@o@m@m@o@[]k@k@e@c@|xCo@o@a@c@c@WWUWWUWWUKKIKIII@BBBBBBvR`@c@@BNLLRP??A?????A??????A?d@d@@Bi@g@?sgIf@tBnCt@TZDDFDDD??ECCCCECCBFJTh@h@h@h@h@h@f@h@l@j@l@rAh@Nn@n@n@p@n@n@n@p@d@f@f@b@b@d@d@f@f@f@f@d@f@f@f@d@f@f@f@`AZzCX\\\\\\b@d@b@vH`@ZZ\\ZZZZ|Fd@d@f@h@n@p@n@p@n@n@p@n@p@n@n@jLXXXNNNNNNNNTVVXj@l@|xLMa@a@a@a@a@a@a@a@a@a@a@a@YYYYWYYYc@]]][]][]][YWYMY[e@c@e@g@g@g@Y[o@o@o@o@o@q@o@o@o@o@o@o@o@q@o@o@o@o@o@o@o@Wm@o@o@m@o@o@m@o@o@m@o@o@m@o@o@o@m@o@o@m@o@s@k@k@k@k@k@g@g@g@_@_@q@q@q@q@q@o@q@q@q@q@q@q@q@q@k@i@i@i@i@i@g@i@kkGACAACMMMYIK?@@?@?JHJHJHJ???@?ECCECFHHFBB???@??RTRRTn|B@@@@@@?@@FFTl@TVVTVThIDDDDDHJLLNL??seCTTTTVTTTVTTTTVLLLLDFDDDF@FFDFFFFFFFFDFFFFFFFDFFFFFNFFFDFFFFDFFFDFAAAAAAIKKIKKIKKIKKIKKIIIIIIIAAACAAAAACAFDDDDRRTRRRRR?@?@?B@FFVXVVVXVVVXVVVXVZZZb@b@b@n@n@p@n@n@n@n@n@n@n@n@d@lAf@`@`@`@f@d@d@f@d@d@f@`@`@`@`@b@`@`@XXVPNP?@@?@@?@@?@@?@EEGEKMKMKMMCEEE???A????????????A?????????hAP\\BB@BBIGGe@UWUUUWUi{CrAl@n@l@n@f@f@h@f@h@f@j@j@j@j@j@l@j@j@j@j@j@j@j@j@f@f@f@f@n@n@n@p@p@p@p@p@p@p@p@p@p@p@n@p@n@n@p@n@p@n@p@n@r@p@p@p@r@p@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@r@p@p@p@rBn@l@n@n@l@n@n@n@l@n@n@n@l@lbCe@c@e@c@]]]]QY[q@SSg@SQSSSSS_@_@a@_@_@_@_@a@_@_@_@_@_@a@[[YYYY[SSSiAi@gAi@i@i@k@i@i@i@Qo@cu@d@d@f@d@d@d@f@R|@l@`@l@l@l@liBc@a@aA_@]}qHk@k@k@c@a@c@a@c@c@a@c@a@c@a@c@a@c@a@c@a@c@a@c@a@c@a@WY?AAACAAACAAUSUSUUSUACCCAMMKMKMMKMMKFDFTTRTTRFFFCCEdtJ?AAA?AAAA?AAAA?AAAMMMM[YYYY[YYYY[YYYY[YYYY[YYYY[YYYY[YYYY[YYYY[YYk@i@WYWWYWWWYWWYKIIIKIIIIIMGYYWY_@YgV?@?XVh@h@ZZZVXVXVNL^^^^^^^^TTTTT`@^`@`@^`@PPPPPNPPXVXTRRN\\\\\\\\\\f@d@d@d@f@d@d@d@b@`@~@\\at@ZZLyr@c@c@_@Uf@dATb@Z\\l@n@n@n@n@l@n@n@l@l@l@l@l@l@l@l@f@d@f@d@b@d@n@t@l@{Ak@g@e@e@o@aB{Mg@e@e@e@YYWyFA?AA?AANNNNNJHEEEEEEBDEg_IZ\\^\\^`@^x@n@n@p@n@n@p@n@n@n@l@j@j@l@l@l@l@j@j@j@j@j@j@j@j@j@j@l@j@j@j@j@j@j@f@h@h@f@p@p@n@p@p@p@n@p@p@fBl@n@n@n@n@n@n@n@n@l@n@n@n@n@p@p@p@r@p@p@p@p@p@p@p@r@p@p@p@p@p@p@j@j@h@j@j@n@p@p@p@p@p@p@p@p@p@p@p@h@h@h@h@h@n@l@n@n@l@n@n@n@l@n@l@l@n@l@l@l@l@l@l@l@n@l@n@l@n@l@n@l@n@h@h@f@h@h@h@f@j@h@h@n@l@l@n@l@l@l@n@l@l@l@l@l@j@l@l@l@n@n@n@n@l@n@n@n@n@n@n@n@n@n@n@n@n@j@l@j@l@l@j@l@l@j@l@j@j@j@j@j@j@j@j@h@j@h@h@l@l@l@f@dAZh@f@f@f@d@f@d@l@j@l@j@j@p@p@p@n@p@p@n@p@p@p@n@p@d@f@d@d@d@b@b@`@b@h@h@f@f@h@f@h@f@f@b@b@b@b@d@b@n@p@n@`@^^Xj@j@h@j@h@j@j@h@j@h@j@j@h@j@j@`@f@h@b@b@b@b@b@d@f@h@h@h@j@h@j@f@f@d@f@d@b@d@d@d@d@d@^ZZf@h@f@f@n@n@n@n@n@p@p@n@p@n@p@p@n@p@p@n@p@p@n@x@n@l@l@fz@l@n@l@n@l@d@fDl@l@b@`@b@`@dBxJXXXXZZZ\\^`@`@`@^`@`@`@^`@JVVXV{dMKKMKMKKMKMKQQQa@a@a@q@q@q@q@q@q@uAa@cAc@a@c@a@a@c@a@c@a@a@c@a@c@a@a@c@a@c@a@a@c@a@c@a@]?K?SyBSCCeBMKMKBDBRRPRRRPH~qHaBc@e@kyJJXHDBDBB???A???A?AGe@IfjMLLNTTVgtCLPZfAYYY|m@l@l@l@l@l@l@l@l@l@iAxBhuEe@c@e@c@a@c@a@c@a@c@QQQc@[Y{@q{FJ???w`Ij@j@h@j@h@j@h@j@j@j@j@j@j@j@l@j@j@j@d@d@d@f@d@l@l@n@l@l@l@n@l@l@n@l@l@l@n@l@_YQWWWfB^\\j@`@`@b@`@`@b@`@`@`@b@`@`@b@`@`@`@b@`@`@b@`@^\\^f@d@d@f@p@p@r@p@p@p@r@p@p@l@l@l@l@l@l@n@n@n@n@n@n@n@n@n@n@n@n@n@n@n@p@n@n@n@n@n@n@j@j@h@j@j@j@tzDi@k@k@i@k@k@k@k@m@k@q@s@q@q@s@q@s@q@q@m@k@k@m@m@m@c@e@e@e@e@e@g@e@kgDi@i@i@k@i@i@i@k@m@m@m@m@m@m@m@o@m@m@m@m@m@m@m@m@o@m@c@e@e@e@c@e@e@c@e@e@e@g@i@i@i@i@g@i@i@i@i@g@i@i@i@i@g@i@i@i@i@g@i@i@i@g@i@g@i@m@m@o@m@m@m@o@m@ziQo@m@o@m@o@o@m@o@m@q@o@o@o@q@o@o@o@o@q@o@o@o@q@o@o@o@o@q@o@o@o@q@o@o@o@o@e@c@_@]e@g@e@g@e@g@g@e@g@e@g@e@g@e@g@g@e@g@e@g@e@g@g@e@g@e@g@e@g@e@g@g@e@g@e@g@e@g@g@e@g@e@c@a@a@c@a@c@a@a@c@[Y[[[[[[[[Y[MMK@?@NNNXZZXZZXZDDFDDFDDXVXXVXVACACCACACACACFDFZZZXZZZZXZ^`@^^^\\^\\}sADBBBDBBBBDIIIWYWW_@]_@]_@_@]][][][]QQSIGIIIYYYYYYSSSSSQ_@_@_@_@_@_@YYYYWGGGEGQS[Y[i@g@i@g@OMOOMOOYWg@e@e@e@e@g@e@e@e@e@g@e@e@i@i@g@i@i@i@i@g@e@e@c@e@]]]]]][Y[UWUWUWm@SUUUUUU][]][][][][c@c@c@c@c@a@c@c@c@c@c@a@c@c@c@c@ti@a@a@a@a@a@a@_@KKICCAYc@Om@e@c@wdDd@d@d@L\\\\LZZb@d@n@p@ZZj@h@j@h@j@j@h@j@j@h@j@j@d@f@f@f@d@f@PNPNP\\^\\\\TTzkEdB`@XhAp@n@Ph@h@f@h@h@f@h@h@l@l@l@l@b@`@b@b@f@h@h@f@h@TTTTTTTTTTV`@ZZZb@d@b@d@VXXXV`@^^`@^\\\\\\\\\\\\\\`@b@`@`@d@d@b@d@d@d@d@\\\\\\\\\\\\Z\\\\RRRRRB@BBB@NLNNLNLNd@d@b@n@j@j@\\^LNLLNVXXVZZZb@b@b@b@b@b@b@TTRTTTTTsuAGYOOKTRRTR?A?ADJHb@`@b@b@`@b@b@`@b@b@`@b@b@`@b@`@b@b@`@\\\\\\\\\\\\Zd@b@d@b@d@b@d@b@d@b@b@d@b@d@b@d@b@d@b@d@b@d@b@b@d@b@d@b@d@b@d@og@]]axEWWe@Vx@`@`@Jb@Zb@`@b@n@n@p@n@VVd@d@dAXZXLLPNPP`@`@^`@`@`@`@`@`@`@`@FVR?A?WWUUUU[Y[Y?A?A???A??A??A??A??A??A??A??A??A??A??AJJJJJJ?A???A??A??A???A??A??A???A??A??A??A???A??A??A???A??A??A???A??AB?@@@@@@JHHHPRPRPZ\\ZZZZZ\\ZZZZZb@\\\\\\^b@b@b@b@d@b@b@b@b@b@d@b@b@b@b@b@d@b@b@b@b@q@q@q@q@q@c@c@c@a@USUMOMOMOOMc@a@c@c@a@c@a@c@YYYYWYY_A[][[[][[[][[][[c@c@e@m@m@m@m@o@m@m@m@o@c@e@c@WWWQQQQQQSQACACACCACACyr@j@j@j@j@j@zA`@d@f@d@f@l@n@l@n@l@iFi@g@g@e@a@}K[{Ge@c@e@e@g@i@i@k@i@k@k@i@k@k@i@}AkDgAW`oE?A??????A??FDFDF?A????p@p@n@p@n@p@p@r@p@p@p@p@p@b@PU\\XwkCa@i@i@i@i@YYYa@_@a@a@_@a@_@a@a@a@a@m@m@m@_@m@k@m@m@k@m@m@m@k@m@m@q@q@q@q@q@q@q@q@q@q@o@q@q@q@q@??psCq@ECs@q@qA]]_@]]][k[b@`@`@b@`@b@`@b@`@`@b@`@b@`@nHZZZ\\TVrB`CTTTTVT\\^\\^xB\\\\j@l@j@j@l@j@lLd@d@d@d@x@PPRRa@a@c@a@Oe@WUW[[[bBNPvA{fIa@a@a@a@a@a@_@c@a@a@WWWAEEECEECEEEIEEEECEEEEECEEEEECEKMKKUWUv~H@?@????????@????MMMMKKK?@RNNNFo_Ap@x@b@UUUo@qzAmAe@??f}H[Y[}SAHHH\\ZZ\\ZZ\\ZxAWYc@c@e@c@c@c@e@c@c@e@c@o@o@m@o@o@o@o@o@o@m@o@i@g@g@g@WYu@vA|aCMc@a@a@_@a@[[[y@]]]]]KIKKMKMWYWYWY_@a@_@q@o@o@m@o@m@e@e@e@i@g@i@g@i@g@i@i@pGb@b@`@bDn@n@l@j@t@n@XpCLLNLL\\\\\\\\^z@ZT|D`@^\\^kAuaEo@o@m@o@o@o@q@q@q@o@q@q@jlAVVZhQvAh@h@h@h@p@p@p@p@p@p@p@p@r@p@p@p@p@p@p@p@p@p@p@p@p@n@n@^TagL_@{Ak@m@m@m@m@`{J]][][k@UUUUWUUscHf@f@h@j@h@h@h@h@j@h@\\\\\\\\\\\\\\\\d@f@l@|iHf@h@f@h@f@d@f@d@f@f@f@f@l@j@n@n@n@n@n@n@n@l@n@n@szMf@f|D?@?FFFFBFDVTVd@d@f@d@f@d@d@f@d@VTVVT~_Dp@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@r@p@p@r@p@r@p@r@p@r@p@h@f@f@ZXZRRAAAAAAAFHH\\\\\\^\\\\\\\\\\\\\\\\\\\\d@f@d@n@n@n@p@n@n@n@n@p@n@n@moD@?GGIGGDBDDBDVTVTVVLLLL`@^`@^FAAAAAAAAFFFFFFQQQQQlr@GEGHFHHFHHCCCCACCCCAOOOMOOOMOO]_@_@_@g@g@g@e@g@g@g@g@g@g@g@g@g@g@_@]]g@g@g@i@k@i@i@k@i@k@i@k@h|Bh@hAb@`@_Et@JJAB{]epA@~qE_@l@l@n@l@l@n@l@l@n@p@n@n@p@n@n@f@h@f@f@d@f@f@o_Bn@d@f@f@f@n@p@n@n@p@j@h@j@j@j@j@j@n@p@p@p@n@p@p@p@n@n@n@n@l@n@n@p@n@p@n@n@p@n@p@j@l@l@f@i`Ae@oBqoM`@b@|@\\Z^^^j@l@b@d@d@d@p@n@p@l@l@h@f@h@h@h@l@l@l@n@l@Hj@j@`jOg@e@g@g@e@g@g@g@e@g@g@e@g@g@g@e@elH????oi@}Be@c@c@e@c@c@e@c@u@e@EzkAXXVb@b@b@`@b@b@b@b@b@`@b@b@b@b@b@b@`@b@b@b@v`C^^__DUUbwE\\\\\\isMAAAAAAAA[[][][][pF?@??@??FFDFFQOQQOQOQQOQUU[]]]{Vf@d@d@d@j@j@h@j@n@l@n@n@n@l@n@n@n@n@l@n@hAb@`@JHJHJXZ\\\\\\`v@cDk@k@k@i@i@i@k@i@i@i@k@i@i@i@e@c@c@e@c@c@e@c@c@e@c@c@e@c@c@e@c@c@e@c@c@e@c@o@m@o@o@m@jaH??A??ARRPRPRXXXXd@b@d@b@b@d@b@d@b@d@b@d@ZZ\\ZZ\\ZZZ\\ZZ\\ZZ\\Zh@j@j@h@j@h@j@h@j@h@j@h@~Aj@j@j@^\\^d@d@b@d@^`@^`@^f@f@f@f@f@f@f@f@h@f@f@d@d@d@f@d@h@f@h@r@h@h@h@h@h@d@d@d@b@d@j@h@KIIKLLLNLGEGEEG\\\\\\Z\\\\JLJLJf@f@d@f@d@f@f@_OKMLJXLJzP[[[sUZZXZZZXZZZXZTTRTTTRTTT`@^`@`@`@`@XZZXZZXZf@f@h@j@l@j@l@j@`}@TTTtt@c@c@c@e@c@c@c@c@[[[[}@]IQQSQQe@c@c@e@USUi@OqvGOOe@SrARRRT\\\\\\\\\\\\\\^^^^^^^d@d@f@d@f@`A\\Z\\\\\\\\XVXB@BBf@^^^\\^^\\^^^ZZ\\Z\\ZZ\\Z\\ZZx@\\\\\\Z\\\\\\Z\\\\\\Z\\\\\\\\^\\^^RRRRu@f@d@f@d@f@d@f@d@f@d@f@d@f@f@nAf@d@f@VXVVVd@d@d@b@h@d@d@b@d@d@^`@^FFj@h@h@h@h@h@f@^\\\\P`@`@`@b@`@`@b@`@`@b@`@`@b@`@ntBs@q@q@[SQSQQSQPPf@Nh@j@h@j@j@jA~e@_@VTVTum@k@B@B@BVXPRPiAi@k@i@k@i@m@k@m@k@m@k@m@e@g@e@g@e@i@i@g@i@@BFl@l@j@d@d@b@d@d@l@l@n@l@l@lx@m@o@m@m@m@m@m@m@m@o@@???@???@???@??@???@??@???@???@??ghEk@k@m@k@k@m@c@c@c@c@e@c@e@e@c@e@e@c@e@c@YYWYa@a@c@a@k@m@k@k@m@k@m@k@ACACm@k@m@g@i@_@GIGGq@q@q@q@]][]]]]]]]i@i@i@i@k@i@i@i@i@]]]]]]]]]]]w@i@g@g@i@g@g@g@i@g@g@i@i@i@i@i@][[[[[SSQSg@g@g@e@g@g@AAAAAAAAAAAAAAAAAAAAAAACAAyjARc@a@a@sAe@g@e@g@e@g@e@g@e@g@e@g@]]]]]]]_@]]]a@a@c@jG\\^^\\^\\fBJGGGGGZZZZp@p@p@p@p@p@l@l@l@fBh@h@p@p@r@p@p@r@p@p@p@r@p@p@r@p@p@viJf@f@yBi@g@GUUU????A?????A?????A????A?]]]]]SQQQQQS]]]]_@g@g@g@g@g@g@i@g@g@g@wtGA?AA?A?AA?A?AA?A?AA?A?CA?A?AAJHJHAAA?AAAA?AAAAA?AAAA?AAAAAIKKKAAAAAACvw@_@CJBPNNFLNLLrLMMMMCCCCA\\^^^\\^??A???b@d@b@TT??e@g@e@e@???A????DBDDBDDDBDDf@f@b@b@b@b@b@b@f@h@f@h@f@n@p@n@n@j@l@j@j@l@j@j@f@d@f@d@ZX^^\\^^j@h@j@j@kQl@yAk@k@TVVTVVTVVTMMMMMMMKMMFFFFFFFVTVTTVJJJJKIWKKKKUINNLNNNNNAA?A?AA?A?A?A?A?SSQSQSSQSQSQSSQWWWWUw@UUU@???????NNNUttEc@c@c@a@c@c@e@c@e@q@o@q@o@q@q@o@q@o@q@q@o@q@o@q@q@o@q@o@q@q@o@q@o@q@q@o@q@k@m@m@e@e@e@c@ejHIGGGGGdAA??RTRkDi@i@i@i@i@g@e@e@e@e@e@e@e@ECECECECE@?@?@?@?@?@IGGIGG??@??@?i@g@i@i@`uCh@f@d@f@d@f@d@d@f@j@j@j@j@j@j@j@j@j@l@j@j@j@j@l@j@j@SQSQSSQSiiAe@e@k@c@e@e@TTd@d@f@d@n@d@[u@Y[YY[YYAAAAFFFFFFFNLNLNNLNNNNJJJJJHJJJJ^^\\^\\^^\\^^PPPRFFHFFHFFHFFHFHOOOOOOOIKK?????XXXZXXZXXXZFFFDFqKDDDD\\Z\\Z\\Zp@p@?????????????MKKMKMCACCLJJLJJLAA?A?A?OMM~Oq@q@q@q@q@q@q@q@q@o@q@q@q@g@g@g@g@g@m@m@m@k@m@m@m@k@m@o@o@o@o@o@q@[iAm@m@m@k@m@m@m@m@k@m@joIi@i@g@i@i@i@i@QQQQQQSQQQQQQQQQg@i@g@g@g@i@g@g@g@[[[][[m@o@o@o@o@m@o@k@m@k@m@k@m@k@i@g@i@g@q@q@q@q@q@o@q@q@q@q@q@o@q@q@q@o@q@o@o@q@o@q@o@RRPRRRRDFQgjDZZHZb@TRTRf@f@f@f@f@f@f@f@f@f@VTTJHJJHXXl@n@l@l@l@l@l@n@l@nA^^f@h@f@\\\\\\n@n@l@n@n@l@n@n@l@n@n@l@n@n@Zj@XLJ[a@z~Cj@j@j@l@j@j@j@l@j@p@p@p@p@p@p@lBf@f@BBB\\^^^^\\eu@`@n@l@n@n@n@n@n@n@l@n@n@h@f@f@h@`@`@l@n@l@n@n@l@mAe@khCGVHJCCCCCJJLJ`@`@`@`@`@\\^\\\\RRPRR^^\\^^^UUWUUUUOm@m@o@m@m@o@i@i@g@i@i@][[pbDk@k@i@k@i@k@i@k@i@k@i@k@WYWWYQQOQQQe@c@e@e@e@SSSwlJ???MMMMMMMMMVVVVh@f@h@h@f@h@BDBDBnxBFHLLNLLLLLNQQ~yCY[Y[[Y_n@QQSQQSQa@_@_@a@?A?A??A?_@_@]_@_@g@i@i@g@i@i@g@i@?A?A?AA?A?A?A?UUUSSSSECRTRTTRTBDBMOMOMMOMOMoaFe@g@g@e@cElaG@BD_@QSQSSQQOOQIIIUUSUUSUUSBBXVVVa@a@qaHAAALTTRd@b@b@d@NP@@@@@LNVVVVVVVVVVVV^jrDi@m@m@m@m@m@m@o@m@eAg@i@??k@i@i@k@i@i@BBLb@RyJCCCU][Y[[Ub@d@LFTVVVVVAEEEEEI?@?@VX???????????o@q@q@o@q@q@o@q@o@q@q@o@q@q@o@q@o@kAY@pV^`@`@^`@A??A?n@j@h@j@j@aC??]]Wk@k@k@k@NNNNPNNNNBBBBBBECEE[[Y[[[Y??XVIfANPNo@OMOOOOOOsARRTPIEEGEEEEEGENPNNPNNNPNEEGEzf@@???@????@??@????@???@???@????@???k@o@m@m@m@m@m@m@m@m@o@o@cAMKM???????Al@l@n@l@n@p@p@p@p@p@p@p@p@p@j@j@xAn@n@n@n@n@n@n@l@n@n@n@n@n@n@n@n@n@l@l@l@l@n@l@l@l@h@j@h@h@h@^`@^`@gdAGEEGEd@FH@FFD???A??A???A?~An@l@AoZR???????uN?A?d@b@d@hAz@MkAe@g@e@WYWWWWWWWWW|q@b@b@b@d@d@f@f@f@f@r~Dm@m@bCl@VVVVXVKIKKIKd@d@d@d@d@HHFHHHFHH^`@JL^^^\\\\h@h@\\^\\j@j@j@b@d@JHl@l@l@^^^^DD\\^\\DBBXZXXPRPPRPRZ\\d@f@d@d@XV?A???RRf@h@f@f@LLJE}_DBJJJn@n@n@n@n@p@n@p@p@Tl@l@l@j@n@n@n@n@n@n@n@n@j@j@l@j@l@j@l@j@l@~Al@n@l@n@l@l@`@^^`@^^LVLJLJ?@KMKYOuDTRRTRd@b@d@d@b@d@ayAB@Be@g@e@e@g@VTTVTTTTTTTTVTj@j@j@j@j@j@h@h@jA`@l@l@l@j@l@ZdAf@w}E?A??A??A??A?A??A??A??WWWWWWWWWQSQSSQSQSSIIIIKIUWUUWUWUUWUWUUWOQOQOQOQOOQOQ@?@?@?KKIKK_@_@a@_@_@_@a@_@_@_@a@_@_@_@a@_@_@a@_@c@a@c@m@m@??A?PNNDDDDDDDD????A????IIGIIGIIIGIIIGI_@_@_@]_@_@_@gJPNPNP?A??A???A??A??A?A???A??A??A??A??A??A??A???A?CACACACCACAJJJLJJUWWUb@`@b@`@b@j@j@j@j@j@j@h@j@l@l@l@f@f@h@f@f@f@f@h@f@f@f@h@f@f@f@h@f@f@f@\\ZZ\\^^^^nlCk@m@yAi@kBq@c@c@c@c@c@c@[Y[Y[Y[??????????Ac@_Bm@m@m@m@m@k@m@m@g@g@g@u@e@a@c@[Y[e{Bi@k@i@k@AAAAA?c@a@a@c@ECCWWU???hcH????A???A??UUSUUA?AAAi@i@i@a@YY[DDp@p@p@p@?@??@??PN_@m@m@m@o@m@m@m@o@o@[eBc@e@m@k@m@jJtC{xB[Yd@d@f@d@d@d@j@h@f@f@nAf@d@h@h@h@h@h@h@Zz@^^`@|aA|Ap@n@p@r@p@p@f@f@d@f@f@d@n@l@l@n@l@^\\^n@l@n@n@orKL\\A]_@q@eBm@o@m@i@g@g@m@cBn{GrAp@r@p@p@p@r@p@p@BB@BBBB@BBBB@WWWWZZZ\\ZZZd@d@d@d@d@QOQ???JJJJJJOQQQLJJJXZXB@BBj|Ch@f@h@h@HJJHBLJJ`@`@b@`@`@PRb@nA`@`@`@_oCAC@@?@@}I@@?DB@@@o@o@o@o@o@o@o@o@o@o@o@o@o@???????c@jn@a@a@c@a@Qa@RGSQG?@??@?@?UUSUUHHb@ZZXGGvcBRRRRZ\\\\Z\\\\\\BDDDCACCACPNPNPB@BBBBZXZZRRRRRLNNLNLNLDDDBDDBOQQOQQOiiFj@l@l@j@l@j@l@l@???M_@_Cm@k@k@nhAn@l@n@l@n@l@n@l@n@f@h@f@h@f@d@f@d@d@d@d@d@o@q@o@o@o@q@o@?n@p@p@n@p@p@ieCNN????y@o@o@o@o@o@o@o@o@q@o@o@o@o@o@o@o@c@c@xx@`@?@?@@?@?@?@GGEGZZXZ?@???hUVKiAa@c@?o@iBm@m@{Ao@o@o@o@o@o@m@quDq@o@q@o@q@o@q@g@i@i@i@o@m@o@m@o@m@o@o@m@o@WY]q@i@k@k@i@UUUBBBBBBFBBBBBj@f@f@f@f@Pl@k@k@pqJm@m@m@m@m@m@Km@m@m@k@m@m@m@k@m@m@m@m@m@m@m@m@m@m@m@i@i@i@i@k@i@i@q@q@q@s@q@q@q@s@q@q@k@k@k@k@k@k@m@m@m@o@m@m@m@m@m@g@g@g@g@g@g@m@o@m@o@m@A?A?A?A??TTTTYYY??ARRRRY[Y@@@VVQSQ?????A???????A??????A???????A?p@p@p@r@p@p@p@p@p@p@p@p@bBn@n@p@n@p@n@n@p@n@n@p@n@tiCCCAF@@@IUITTh@j@[[e@DcI\\\\d@f@d@d@NNNNNWg@g@g@e@a@_@_@_@_@_AUg@e@e@g@e@iiCr@p@p@r@p@p@r@p@p@p@r@??????@?????????@?????k[QQQQa@_@a@_@a@_@@@@@@B?@@@@@@@@B@@c@e@g@e@?A?o@m@o@m@m@o@m@o@m@o@m@AnmA`@b@o@o@eEIIIHFF`@`@^`@j@j@j@ZZRRd@d@d@}dA???_@dzB`Cn@l@l@l@l@l@h@}iBp@r@f@d@xqDd@d@f@d@d@yAm@k@m@k@rAa@a@a@a@c@IIIIFFFXXXXv@XXMi@i@g@dCTWWw@[[[[keLKAGGEA?A?A?A?A?A?A?AAq@o@?????@??????@[[[[[Y[[[[[[Y[[[e@e@e@e@e@KKKKc@a@a@~{Bh@j@j@j@j@j@j@j@n@l@n@tAj@j@h@j@j@j@h@j@n@l@n@l@l@n@l@n@l@n@l@n@h@h@h@j@h@h@h@j@h@h@h@h@j@h@h@h@rHxAh@h@j@lAb@VfqABBS^NLBpLe@e@Hp@n@JVb@`@b@b@b@`@ZZZZFHFFH\\\\\\d@f@d@d@f@d@YY]e@g@g@m@k@m@m@m@m@m@q@q@q@q@m@m@o@e@e@e@rqB@??@?@IA]_@]]_@]g@e@g@e@EEEEEESQSSe@c@c@c@k@i@i@i@aqA`@`@b@`@`@`@`@`@b@`@`@`@`@JHHHXJJJJHVVTh@h@h@h@h@f@h@h@h@h@h@h@h@f@h@h@h@h@h@XZZNPN@@?EEGEEGEEGEEGE@B@@PNPPZ\\Z\\ZZ\\Z\\Z\\Z\\ZFHFFFFHn{B@?@@@ulFvAp@r@p@p@p@p@r@p@p@`@b@bxFe@c@e@c@e@[[[[[[[a@mAc@c@e@a@_@a@_@_@a@[[][}@[YY[Ye@c@e@e@[[wHPPesOiB|dKf@d@f@f@d@d@d@b@`@b@b@d@f@siGIKKIKIIIIII]]]]]][]]QOOOA??LLLLLLLLn@n@n@n@n@n@n@n@n@n@n@n@n@f@f@h@f@f@p@p@p@j@j@h@j@j@j@h@j@j@h@h@h@h@h@h@h@dpD}@WOTTRTdA{gAa@a@a@a@dDabHPRPj@h@h@`@`@FFDFZXf@f@j@j@l@j@l@j@\\Z\\FDFdsLj@h@j@j@h@`@`@^`@`@l@n@l@l@n@l@n@l@l@l@l@l@n@l@l@l@n@l@l@Tj@umHQQQQYYYYYY_@_@_@_@a@_@_@_@_@_@_@MKMA?AhyJACAa@a@a@a@KIPPPPPPRGGGEG_@_@_@g@g@g@OOOQDDDBDDDBDo|Nn@n@n@n@n@d@???????????????G???qE`sLLLLLLLLLJLLXVVXVVXVXVPPPPPPBBBBBBBd~A][[[[[[[[qlGAh@j@h@j@j@nAtAn@l@n@n@n@n@n@l@n@n@n@|An@\\\\\\n@n@j@AgdIYYY[WY????jhNk@m@k@m@m@m@m@m@m@m@m@m@m@m@m@o@o@m@o@Kb@b@fCYY[Y~Cf@h@f@JHHaoC@@@?@MMMMMFFDFFFFDFFFA????A?IKKI@BB@BB@BBxp@SUSSm@m@m@m@k@m@m@m@k@m@m@m@m@e@e@e@e@e@Bj@j@j@j@j@l@j@j@f@d@d@f@h@h@h@h@DklDSSUIIIKIICCACECCAvbHk@k@k@]]]i@i@g@i@i@c@e@c@o@o@o@c@c@b]GFFFFHFDFF~j@i@i@i@i@g@k@CCCCCAo]XX{Apd@]]]]]]?AAkwCq@q@o@q@o@q@q@o@q@q@o@q@k@k@i@k@k@k@i@k@k@k@i@k@k@i@k@k@k@i@k@a@a@_@i@OKWrJi@i@i@g@i@i@uwE[YMKMKKKDBBPRRP?A?AAUUUWUUcAIKIKKILJv@\\ZZ\\ZnpA?@???@????@c`E[]][]OO??@NNNNNNECSSS_@]_@_@]QQsKzcCTVTTT@KOOMOEHwnB_@_@_@k@k@k@m@k@k@a@a@a@QEY[kAg@Qo@YhvAVVVVTqp@j@j@l@j@l@j@j@l@lA^`@`@^f@f@L\\\\n@p@n@`oGH`@^l@j@l@XXZXOOOQDDBBB@QQSa@c@a@c@c@eAa@c@a@c@c@_@a@a@c@c@e@_A]Y[OMOMOOMMw@_@KQg@q@o@q@q@o@kAi@i@o@o@o@q@o@o@o@q@o@e@a@iAgAa@g@e@g@mAi@e@Yc@g@[]MQQQQqBO|qDL`@`@FHHFHFKMo@q@]_@]_@c@e@a@a@a@a@a@a@a@c@a@a@c@c@a@c@c@a@gAa@{~ABBBB@BBHBBBBBBBBBJJHJJJJJJJHJJJNRRRRR^`@^b@`@`@b@RFHFFBDGGOMKGEIMGKIICSSSg@SSSSMM??@??@?@?@??@??@??YYYYWq@i@i@i@k@i@i@_@a@k@KIKkA[[Y[Y[[YUUSMCnANLLHHDIIGIIqAQQQQqE]]]MOMMMOMMMOMMMMMMYIKMM|cIk@m@m@m@m@uKk@i@k@go@m@k@k@m@grFHLNLLLLLLNLLbC\\\\lDPPHFHFFHFFHFHKsBKD@BfA~EJ`RBj@KEK|qFOY[[YWUhD`@^`@^`@TRTTTRTTTTRTT\\\\\\^\\\\\\\\ooFd@d@^^^l@j@n@l@n@l@n@XZ\\VVVXVVVXVVVr@V`@`@`@`@bAf@d@f@d@f@f@d@f@f@d@\\\\\\\\\\NNN@B@B@B@@B@RRPRPRRPRRPREEGEEEGEE[EYWYYYYWQKIIIKIIWUUWUWUWMMMMMMMMWKg@g@g@e@g@g@g@g@g@e@g@g@UUSUUUKKAAAACACAACAACAAACAVTVh@h@h@j}E_@a@_@_@_@]KU]_@_@_@_@rJ_@]_@_@]_A]_@g@qHRTRRTRTRNV\\|H\\\\\\\\eKvC^\\^\\K]_@]_@{BaHR|ARTRTT{BUtNfAoMp@^^^^~@xCX{bG????UWWWUs@YYb@RP|@m@Ub_CWUWSUSUUAACAAg|CWWWUWWO~@fBHHHHHp@qCGBDBDTVTTxxDOWUUWUUWUUWUUWUWUUWUUWUUWUUWUUWUWhOWYWUUUUSUUbTNLNNNNNqCOOOOOOOOOOOOi@KKWUUWUWwDWUWUWWU_L?A?A?AMMMe@e@e@e@e@mAe@g@g@e@g@g@e@g@g@e@g@g@e@g@g@e@g@g@e@g@Y[YYY[YYY[YY[YYY[YYs@WYWYWYWYWYWYwoGj@j@j@j@j@\\\\h@h@j@h@h@bAp@f@f@f@f@f@f@f@f@f@XXZXXZX^|@RpBhCp@p@p@p@p@p@p@p@p@p@p@p@p@p@p@p@n@n@n@n@p@n@n@n@n@tAd@b@d@V`@^`@`@Hd@b@b@rDb@`@b@hFn@p@n@n@p@n@n@p@n@R`@ZTFHFHPHRTTTRTTRXtAh@nAd@d@d@d@hAfAnAh@H^Tz@b@b@b@b@l@l@l@l@l@l@l@l@n@tAd@tAn@l@l@vB|@rAj@l@j@l@j@l@n@n@p@n@n@dBn@p@n@n@n@bBl@n@n@n@~AlJp@p@p@p@bAV~Ab@`@^`@`@^`@^`@`@^`@^d@d@d@b@d@d@d@d@h@fA^^h@f@f@bA`@b@pAp@n@n@p@n@p@n@n@dAb@`@b@`@b@`@euBm@k@k@k@wAk@k@e@c@e@e@c@e@]]o@o@}Ao@m@m@o@m@i@i@g@i@??A??A??A?A??A??A??A?A?GGGOEI][[[q@Uc@Om@WYYWUS]C@B@@@@NPNN|zGK_@QOQOWUWWUa@a@a@a@a@a@a@]]]y@]]]]]{@g@e@g@g@e@g@g@g@e@g@g@e@g@k@k@k@m@cCk@k@k@k@y@WWYWWYWWYWvlBk@i@k@k@i@k@i@k@k@k@m@m@m@m@k@m@m@m@k@m@m@c@c@c@c@c@c@k@i@k@k@i@k@i@k@i@UI]][]]]][]]]][YWMKMGJJJHJJBKKIKKVTVVV?@??@?RTRRRRTOMMc@c@QQQQQSe@e@g@e@e@g@i@k@k@g@g@g@g@g@g@g@g@_AYk@k@k@k@m@k@k@g@g@g@e@g@g@g@g@WYWYYWYWYWe@c@c@i@i@i@i@k@k@k@k@k@e@e@g@e@USUUUUSUUUUg@i@i@g@i@i@g@i@i@i@i@k@i@i@k@i@eAm@m@m@m@c@a@[i@g@i@g@i@[[m@m@m@m@g@g@i@g@g@i@g@g@i@e@g@e@g@e@g@e@g@e@g@e@g@e@e@g@WYSUWWGACECCMOSSSMMKYk@e@m@m@k@m@k@m@m@k@m@_@_@_@_@KEGIIIOGGGGCGIHHHXZn@tkAiAaAm@o@{Ni@i@i@g@i@g@g@g@i@g@g@g@i@g@g@g@i@Y[y@kBSGGGUaByA_@o@o@o@q@o@oD_@_@_@q@kAQQQSc@QQQGWWm@k@aPmAOMOOMOqAcBa@o@o@o@c@e@sAk@Um@k@m@k@k@m@k@k@m@k@YYYtjB@?@@@@@@@?@@?WUUOWWWWWc@e@c@e@SSWwdCk@i@k@i@i@k@i@e@YY[g@i@g@a@a@_@a@_A_@_@_@_@YY[MvmDSOWYY]a@a@a@a@a@_@a@a@a@zAYYYYY[Y[[][[[[Y][p@l@Z\\\\\\\\Z\\\\\\NNLN^^\\^^^VX\\NRPRnaEW}EUUSa@_@a@a@_@a@_@a@w@UUUUo@Yq@WoDa@a@gEw@][][][[][]i@g@i@i@i@gDi@i@i@k@k@k@k@k@k@k@k@k@k@k@gAWWYWWWWYWg@i@g@i@g@i@i@g@oA][]][][]][]_@iAk@o@m@m@m@m@o@g@g@g@g@c@a@c@c@c@c@c@c@a@c@mA_@_@]_@_@_@i@g@i@g@o@}Am@m@m@o@m@c@e@mAi@g@i@i@g@][]WYYKSOa@a@a@a@a@a@a@a@a@a@a@a@a@a@a@a@cAcAa@uA_@_@_@_@_@_@_@_@a@_@WYu@YW{@YYY[Yd[H^^^\\^^\\^^cIKQQOQQOEpKS{Dc@c@c@c@sfHi@g@g@Y_@_@_@a@e@g@g@a@]]OQ_Am@|DTbAe@o@o@o@o@o@m@|}HBB@B@\\UR`@b@^`@b@`@\\^tBXX}[FRPPRPPNoODJJJBJLJD@RPVVXXXZVTV^^`@^^^^^`@^nB~Bb@`@b@`@b@`@b@`@rj@k@_@_@]_@_@aHa@_@_De@e@OOMOOOi@k@k@i@[mwHYYY[YYYYYY]xjHf@^\\^VRXLJRPJJ\\^\\uBa@aA]_@]Ue@a@YYWYW[YY[YYY[Yn@\\\\\\\\|E[[][][[][e@xf@aCmCwAYOa@a@a@a@a@a@a@kK_@hE]]]k@m@k@k@k@m@WAEEhv@UUUUUUUUa@a@a@_@a@a@a@a@_@a@a@a@_@a@a@a@a@QSUm@k@m@m@m@k@m@m@m@k@i@i@g@i@i@g@i@i@g@i@i@g@i@i@g@o@m@m@vFnAb@b@d@b@b@d@b@\\Z\\\\LLh@j@j@j@h@j@j@h@j@j@uxBKMMMKKKK@@JBBFUXNfAeEe@a@_@w@Q_Ea@sAkA_IuB]uBe@g@e@g@g@e@e@e@e@g@e@aAcBc@aAk@k@ib@q@q@q@q@yAi@g@k@McAgEWWWi@i@k@uF}@a@o@q@oCm@k@k@k@k@sAi@i@i@i@Wm@o@m@m@m@m@o@m@m@m@m@o@m@m@m@o@m@iGa@k@i@i@q@q@s@q@q@q@q@q@g@g@g@g@c@a@a@c@a@a@c@a@a@c@a@mOa@qL_@CyAEEGEGEEGEGEGEEGEGOSQKMh_J\\DFc@e@ikAJHHHJHHHJHHHBFVVVXVb@d@]]]]]MKMMMKsBn@HpBZ\\\\\\b|Ae@c@aBWUiCUWuB~@l@ZXZ\\\\`@\\d@d@ZZ^`@nBj@n@h@h@h@h@~DjBXerFc@c@c@i@i@k@i@i@i@i@i@m@m@`vDRb@RP^JLPRPPRPRbAM]W_@wESSSOgECECECECKqh@OMMMCEdF|BZ\\\\BJ|@AI?A??A?A??A?A?A??A?AGIIIIIIGIIIIIGOOOMOOOMOOMKKKMHFNPNNNNPNNNNPN??@?@aDQQQUN`EniHWUUU_MiIYYYWYa@a@_@a@a@a@_@]_@]]]]iLg@g@cDljAk@k@k@k@k@k@oHys@k@i@}rCg@i@i@k@i@i@k@i@i@k@m@_BMUk@i@k@i@k@i@i@g@g@g@g@g@g@g@g@g@m@m@m@m@m@m@uAYk@k@k@k@k@k@k@k@[KIKKa@a@k@m@m@m@m@k@m@m@S]_@_@lqAaAAACAACAAACAse@v@PNLN^PN{BPhBQPwEw@Nr@RPRPPRib@QK_@`@Zf@uM?AA?A?ANFFHFFFdA??~{GiCmB{@YWYk@khAk@k@i@k@e@][]uhLZp@p@f@f@f@vAd@p@vCp@bC^tCh@h@h@xAn@n@n@n@n@n@l@n@n@n@n@n@n@n@n@n@zAj@l@j@cy@mBreHHVHFH^\\\\Z\\\\\\TVXTVj@TRTRNLLRFV^^LNRHTRP^LVTV^^n@j@j@j@j@j@h@@?@@?F?@@?@@?_@_@_@i@k@i@i@k@}Ba@a@a@c@]]mHk@[S]_@]_@eBGOGEEGOGIGGGGIErAD`@rHTNVTTjBx@Z\\ZdCfA`@b@d@f@d@d@d@f@\\\\\\AAAAAAAACAAAAAAACAAAAAABJHHLNZZZJj@xAj@l@j@j@j@l@j@j@l@j@j@l@NN\\NNN\\NNLNND^`@b@b@b@b@b@b@b@b@b@b@VVVVVVXVV\\^\\\\`@^^`@^^`@^`@^^`@PRPPRACECCCECWWWWUWWWWWWW_@]_@]_@]_@]_@]_@]_@]_@_@]_@]_@]_@]_@]_@MMMMMMMOMMMMMMMMMMi}CQQs@iBiCk@k@i@k@k@gGe@aQ_@_@`lGNLNLNLNwrB\\XbAd@d@b@b@b@hGXXXXX@@@@oM]cILb@b@b@b@b@d@b@b@bCaDW{BXJLRkAc@c@q@r[mBgAAEeM[[[[[GYYWYYYYOQMMQSUh\\CGCCC`Bj@j@j@tAh@h@h@h@j@h@h@h@f[ZZZZ\\ZZdBTV`@^`@`@`@tCxAEEEEkeA@?D]y@c@u@m@k@m@c@e@c@iA{B[Y][o@QM_@QQvN\\Z\\\\\\\\\\{FxA`BcA}Cj@`IkBe@e@eCv@Z`@hCa@a@wB~EqBmD|C}@dFa@c@a@c@a@_@qBZ}@`F`@h@oDrEUa@a@a@_@a@a@a@_@c@c@tAc@e@xCc@a@a@lHc@e@gH^|B`Ab@dAYaHrG}Bc@c@`Bb@kDb@`@`@b@`@`@`@{F\\^|Bl@a@_@_@dCsBc@c@YQYYGtC_@a@_Aw@bDsD\\\\Z\\uAdD^}GWWYoF^dATVZv@\\~Cb@`@b@lEyTRRTTbAbB}Gf@pHb@rDpBuEmHm@Up@k@vyEkzEZZZhTLLBBBDBBLB[[Y[[}L[q_BHHJHHHJHHH`CgIOQO]DLDleBaoHJHJJHLHZZNN[[SSSg@S{Nh@h@rAh@h@^`@`@`@^PPb@PPrDZ\\Z\\Z\\ZZx@\\Zx@Z\\ZRRRRIKovAHHDBBBBFF\\\\^\\LNLNRs@YYYYYYfCWWWWj[m@m@m@m@m@_@_@_@kAi@i@i@k@i@i@i@_BwA][s@`DY?gAWpCi@[[]w@jEsB[s@|~C_@mJ[[twFh@j@h@^`@zBa@s@QQs@r@TGGMGGEMPPPWIKKIq_J]]]]_@]]]]]]]m@o@m@o@m@m@e@g@e@e@WWWWo@YYWYYYW_@_@_@_@_@]tcFg@e@g@g@e@g@g@g@e@g@g@e@g@mAg@EqDWMOvVw@e@c@a@c@a@a@c@a@SOYCd@jAd@d@f@T`@pAmA]w@_@_@_@OWO_AMbCVmBfC\\\\rBjBn@c@e@e@e@e@e@c@oDhB`E^h@iHi@tHa@a@cFg@xGqAuCc@UlBhAmBhFznBg@OsCe@c@kAe@e@gMKKiAQoDa@m@k@wTcgCZXXXXZRZZVNPiGlCcB\\ZxDyBvCPcKY\\\\\\\\\\\\\\\\N\\ZdCcM\\\\\\\\\\z@n@uCdClFu@_@jBgN`GrDoKrAV`E`@XVeLV`Cz@|jCj@j@j@v@dNj@RnAjGrDf@h@f@h@`ELLl@NNNp@dR[YY[_@a@_@_@_@_@]_@]]_@]_@m@o@QIGIGIjQ_@]eLKqAxfBJn@l@RT@?@_zDpBHJc@M`OtFHHcrG\\^^\\^\\hAb@`@b@b@`@b@`@b@b@`@ee@{@_@_@_@]_@_@njQoAj@j@j@h@j@j@yEyBswE]_@]_@{AqAnN}B]oGcA~AcCIxOcBkMv@LZtAZTVf@XXr@tTc@gLqDuAw@[]iAmDp]oWdDTj@zHfExDoE_@gD{C{CwDtJh@YYYYlDwBzCyAi@~EcCnRk@m@m@{Ld@xPyI_HvDrBvpB]]]]KMMBBBBBBBBBB@BBBBBBBBBB@BBGEEssBzI|ByCQGtDOYWYq@T|BDIuKm@m@m@m@m@m@k@m@m@m@m@m@m@m@m@k@Qi@Whe@CEECEIEmAa@_@a@a@a@dAa@_@_@_@a@_@_@a@U`wDk@k@k@k@i@aB][][][[][]W}BOPHHHJIIIbB?_eB`AHcp@BBBwhAGQ_Bq@q@o@q@q@q@jl@?@@n@n@p@dp@{CeAc@iBlGf@d@SuBuDjEd@sdA~@imFRPRPPRPPRPRPPRPPRPP`j@l@Xp@XfA^j@\\s@aAkAe@bDr@pdCg@s@s@a@a@IIIIIIKIIIISQQgDpF???A???????A?????WcAWxkCJLzATTevCvCb@gB","nh":"mE@B@@B@@B@B@B@@B@??@?A??AA?A?AAAAAAAAAAAA?A@A@?@?@??@@?@@@?B@@B@@B@?@????AAAAAAA_@??@?????@?@??@??@??A???A??A??A?A???A??A??A???A??A??AA?A@@@@@@B@@B@B@BBBBBBB?B@BB@BBBBBBBBB@B@B@@@@?@?@??A?AA?AAAACACCCEACECCCCCCCCCCCCACCACAACAAAAA@?@@@@@@@@@B@BBBBBDBBBBBBBDBDBBBBBB@@@@B?@@?@?@@?@?@????@@@@@@??@sCB@B@BBBBBBDBBBBBBDBDBDBBBBBBBBB@BB@BBBBBBBBiAB@B@BB@B@B@d@CCECA@B?@BBGAAAACACACAACn@?AAACACCCCCCCCCCCCCACACCCCuA@?@@?@@@@@@@@@@@@B@@B@@B@@@@@@@@@@@?@@@??@?????A??A?A?A?A?AAAA?AACAAAACACAA?AAA??AA?A??@?@????A?AA?A?CAAAAACAAA?CA?AAA?AA?AA?A??A???A???K????@F@???????@????@???@???@?????@???@???`@@@BBB@BBBBBDBBBDBDBDBBBB@@@@B@??@?A??A?AAAA?A?A@?@??@?@???@???@?@??@@?@@?@@@@?@@@@@@BB@@?@C??A@BD??BBB@BBDECACACACCAAAAAACACACCACACCCACCACCECCCECCEAECCCCCCCCCACACAAAAAAAAAA?AAA?A?AA@@?@?@@@?@@@@@@@@@@@@@B@BBBBB\\?@???????A?c@@@@B@B@@HBBBBDBBBBB@B@B@B@@B@@@???A?AAAA?AAA?A?AA?AAAACACACCAA?AAAAAAAAA?A?A?A?AAAACCACCCCCACCACAAAACAA?A?AE??@?????@???A???G@?@??@@?@@@@?B@@@@@B@B@BBBBBBBBBB@BBDBBDBB@B@?@???AA??A??A???@?@@@@@?????@?@@@@@@B@@?@??????A?ACAAACAACCCCCCECCCCCCCCCECCCCCCACAAACAAAAAAAAE????@??@?@??\\@@B@BB@BB@BB@BBBBBBBl@CAAACCCCCACCCCCGCACCACCCACCC\\BB@BL@@FJBB@DD?@@@@@@@@BB@B????A???A@@@?????AAAAAACACAACAC?@@@@@@@@?@@?@?@@K??JAAA?A?AAAA?ACCACAACCCCCCCCECCCCCCCCCy@????@????@??@?@@??@??@??@????????@????????????F@???????@BBBBBBBBBB@BBBB@BDBBBBBB@B@@@B@@B@@B@B@B@@B@?@??AAACAACAACAACACAACACCACCCCACCCCC?@@B@@@@@@@@?@@?????????@????????A??A?AAAAA?AACAAACAACACACCAF@B@@B@@@@B@@@@@@@@@?@?@?????????A????????A?AAAAAAAAAACA@BB@BDBBB@BBBB@B@BB@@B@@B@@@B@@?@uD?A?@?@?@@AAC??@@?@@?@@?@@@@?@@@?@@@@@@@?@?@@@B@@?@@????A???@?@??@??@BDB????@@@BB@BDB@BB@B@B@@@???????A??AAAAAAACACACCCACACCAAAACACACACCACCAACAAAA?@@@@@@B@BB@B@B@@B@B@@@B@@@@@@@@@@@@?@@??@????A?A?AA?AAACAAAAACAACACACAAAC?AAAAAAAAA?AAAA?A?AA?AvB@BBBB@BBBBBDBB@BBK?@??AA?AAACAACJCCCCCACAEACAACAACACCCCCCCCAACACCCCAEUAACAAAAAAAA?AAA?AA?AA@?D@@@@@@FB@BpCB@?@@B@B@BBNECCACCA?EAC????BA?CAACAAAAA?AAAA?AAA?A?A??AA???A??A?A?A???@?H??@????AAAACCACCECCECECCCCCECCCCq@?????A???A????A???A???AM?J????@???@?@?@@?@?@@?@@@@@@@@@@@@@@@B@@?@@?@??A??A?A@@?@?@@?@BB@B@@B@@@@@@?@@@?@@??@?@??@???A??A?A?AAAA?AAA?AC?CACACCAAEAAAAGAAAA?AvAB@BB@B@BBBBBBBBBBBBB_@@B@LADBBBa@ACACCCACACCfACCCCCCCCACCACCCCACm@CCCECCCCCCCCdA@@@@@@B?@@?@???????A?A?AAAAAAAAACACAAAAAAAAAAAAAACAAACACA????A?A?AAAAAAAAAAAAA?AAC?@?@@@@@@?@@@@@@@@B?BBBB@@@B@m@@@?@?z@@B@@@@?A??A?@??@?@?@B@@?@??A?ACAACAAA?AA?AAAAAAAAACAACCACCCAC?CAAAAAAACAK???A????A???A???A?????L????A?????A?A@@?@@@@@@@@B@@B@B@BBBB@BBBB@B@BBDBBDBBBD@BBBB@BB@BB@BBBB@B@@@???AAAACCCCCCEACCECACAACCACACACACACAACACACCC?AAAAACAAAAAA@@@@@@@?@@?@@?@??@???????A?AA?AA?@???????A???A????????????A??A??A?C?A?AAA?AAC@B@@@B@B@BB@B@B@@@@B@@@BB@BBBB@BB@B@@@@@yB@@@@@B@@B@BBBB@BDBBBBB@BBBDBBBBBB@B@BBB@BB@BBDDyDA??A?????@???@?`ECCCECCCACACCCCCCCCCCECCCACCCCCCACACCCACCAACAAAAAAUA????AF@@@@@@@@@B@@B@BBBBBBBBBBDBBBBDBDBBD@B@B@@B@?@@?@???????AAAACAAAA?AA????????A?A???A??A????A?A?AAAAAAAAACACACAAAAAACAAACCCCACACAAAAACA?AAAAA?A?AA?A??A???A?????????C???????????N@@@@@@B@@B@BB@BBBBBBBBB@BBD@D@BB@BB@B@@@@B@@@?@@@@@?@???@?????A?AAAAA?AA@AkC@??????A??A?A??A?A??@?@?@@?@bBBEAA??A?AAACACAACEACACAACA?@AC?A@KBFJB@@???A??A?GAAACAAAA?A??@??@?@??@@B?@@B@@B@@@@?@A??AAAAAA_@?@????@?B@?????AE?A??A??AGA?A@@B@@@@B@B@Bb@@BBBBBBBD@BBB@@B@{@AACCCp@@@@?@@?????A?AAA?AAAA???A?A???A????@??@????????A?AAA?AAAAAACA?CAACAB@B@@B@@B@@c@f@@B?@@@?@??A?B@@BB@@@@@@?@@?@?@@?@@@?`@CCCCCCCCECCACACACCCCCCECCACCCCCCCCCCCCA?G@@?@?@B@@@i@?AA?A??A??@?@?@?@?@A@??@?@???@E??`CAAAAACACACCCCCACACAAAACA?CACACCACACACAAAAB@@@?@?@@@?@?@??@??????????@?????@??????????@?@?@?@???????A??A?AAA?AAAAAA?A@B@@@@H?@@BB@B@B@B@B@B@B@B@@BB@BB@BDBBBBBBBFB@@@@@??AAAACCACCCCCACCCCCCCCCCCECECCCCACACCCCACCCACACACAACAAAAAAA?AA@??@?????@M?@????@??@@?????L@`BD@B@@???????????A?A?AAAAAAAAAAACAAAAAAACAACAACACACACACACAAACAAA?@@@@@B@@@@B@@B@@@B@@@@@@?@@?@?@?@???????A?AA?AA?AAAAAAAAy@????G@??@?@@@@B?@B@@@@@B@B@BBBBBBBBDBBBBBBBBB@D@B?????A???mB????A???@C?@@@K?????jDB@@@B?@@@@@@@???AACCA?AAAACA?@???A?A?AA?BDBBBBBBB@eAAACCACCE?BBDz@AAAAAACAACAAABiC?@@@?@@@@@?@@@@@?@@B@@@B@B@B@@@B@@@@@@@@@?@??@????A?A?AA?CAAAAAAAACAAACAACAACACCACACAAACA@?@B@B@@dABB@@@AAACAEECCEAACCCCACCCCCACACAAAAACAA?AAAA?A?AA???D?@?????????????dBCC?d@AAAA@D@@?@DB@BBBBBBBB@B@@@@@???oBAlBAB?????Aa@CCCAAAAeBCAAACAAAA?AAA?AAA?AA?A@|@@@@B@@BBBBDBDBBBBBB@B@B@@@@@@@@?@@?@?@????@??A??AAAAAAC?@??A??A?AAAAAAAAAACB@B@B@@@@@@@?@?@?????A?AAAAAAAAAACAAAAACACACCCC]@@?@@@@@@@@@?@@??????A?AAAAAAAAAAAACAACACACACACAAAACAAAAAAA?AA?AA????@@@?@?@@@@@@@@@@B@B@BB@BBBBBBBBBBBBDBDBBBB@@@@?@@??@???????????@???@?B@@@BBDBBDBBBDBB@BF?GAACAACACACCCCCCCC@???A?AA?AA?AAAA?AA?A?AAA?AACAACACA???E???????A?????@N@?@???A?AA?AAAo@BBB?BB@BHBBDBBBBB@B@BB@B@B@B@@@@B@B@@@@@@@@@@???ACCAAA?AACCA@EA@VBBB}ACDBB~@AAAAAACAAIGDB@cC@B@@B@@@@@@@?@?@@@??AW????@?x@???VACCnAAAAACCACCDGoCB@@@B@BBBB@BBDBBDwA??@?E???D???@???A??????????????????????????fB???????A?A?AAA?AAAACAAAACACAe@?@?A??A?AA?AA?AA??A??ATAAA?AAA?@?????@??????A??U@?hBCCCCAECCCCCCOAAAAAAAA?AAA?A??A??AdBAACAC@@@@@@@?@?@????@??????@?@???A??AAAAAACACACACACACCACCACCACCACAACAAAACa@??H@??????@??@?@@?@@@@?@B@@@@B@@BB@BBB@@DBBBBBBDBBDDBBBBBBBBBBBBBBBBDBB@BBB_CBBBBBnBACCCECCEC@@@@@@@???A?A?A??????@@??A?AACCCCCACCCACAACAECCEECCCCCCC@A??AAAACAACAACAACAAAAbD?AAAACACACACACCCEACACCCCCEC@@@B??@?BBB@BBBBBBBBBBBBBBBBB@BB@@?@?AACCCCCECECC@?@@???A?CCACACCCCACCCCA?????????A@???????A???A?AAAAAAAAACACACACACCACCCCCACACAACAN@BNA@B@B@@@?????@@@B@@vB@@?@@?????AAA?AACECCCECCCEACCECCCACACCCCECCEm@GA?AAA?AAAAA@@?@@@@@?@?@?@@???A?A??A?AH@@?@A??????A??A`A@?@@?????@????@????A@@@@?@??@A??AAACCACC@B@@?@@?BBB@BB@@??????@??????@?????AAAAAAC?yB?E@?@@?@????@@??@????A??????A??Z@@@@@?@@@?@@?@@?@@?@????@??A???ABB@@B@B@@@m@A?J@@@AAAAA?A??AA?AA?AAACAACA?Q?A??@????????????A?A?AA?A?A????A?D??????A???@@?@@@@?@B@@@@B@@BB@DBBBB@BBBFBBBDBDBBBBBB@BBB@B@BB@@B@BB@B@@???AAAAACCCCACCCCCCCACCCCECCEECCCECCCCCCCCCCACACAAAAAAAAA?AAA?AA?A???A??????@??@?@?@@@@AAA?A????????@??@??????????A???????????A????A?????A????A??????@???@???@?@?@??@?????@????nAACAAAEAAAAACCACAN@@@@@\\Bh@BBBBBB@DBDBBDBBBB?AUCCCECCCCCCCCCACCCECCCC?????A??A?A?A@@@?@c@@@B@@@@@@@@@@@@@?@????AAA?AAAAAAAACACACACACCAC?A?E@VC@BCAEA??A??A?CAAOB@@@B@B@BB^B@B@@BFD@????@????A??@?????d@@BB@B?A?GCACCAGACCCCCLB@Jm@?A?A?AAA?AA?A??@????A??A?AA?AAA?AAACAAAAACAAACAAAAbB??@A??@@BB@BB@@B@?@@@@?AA?A?AAiC?A?@@@?H?AI@RB@@xB??@?@?@?A?AAKCACCCA@@?@@@@@@B@@?@@???AAAAACCF_B@B@BBB@B@HDBBBBB@@BBB@BBBB@BBB@BB@@@@@?@@@??AACCH?AAEAAACECCWCCACCCCCCEIACSCCACFd@@?@?@???@???gB?@?RCA@B@@B@BBBBBBBBBBBBBBBDBBB@@@{B??A????n@???A?AAE?@?@?c@?@?@@@?@@@@@@@@@@B?@@B@@B@BB@BBBBBBBDBDBBBBBBBwA@C@@??@????@AA?CAAAAAAAC?A?A?|BCCCCCCCCECECCECCCCCECCCCCCACAACAAAAA?@@@@@@@@??@?A?AAA?AA??A??????F@@@B@B@BBBBBBB@BBB@BBpA@B????A???AAA?A?AAAACAAACAACCACECCECECECCCCCCCCbB@B@@@?@??A@A?????AAA@@B@@@@@??A?AACCCCCACCCCCCAEACCCCECECCCCCECV??@?y@@?A?KGzBCFBCCCCCCCECCCECCCACCCCCCtAB@@@@@B@@@@B@@B@@?@@@B?@@A?AACCAACACACAACACAu@AGH@@@?@???AACACCAAA?A?A?A?AAAAA?A?k@@?B@@@@@B@B@BBBBu@????VD@@@@@@B@@AAm@A??A???A??????@??@?@@?@H??K??~A@@@k@AAACAAACACAACAAAZ@@B@@@@@@@@@?????A??A?AA?CAAAzCCAC??@??@@??ACACCCCCGCNCCCCCCCAAAm@DAAACCCACCACCCCACCCACCACAAAACAAAAAA?AA?AA?ArB@B@B@@B@B@D@B@BBBBBiCBBB@BBBBBBBDBtBCCECCEECCCCCCB@@B@@@@@@?AA???A?AA?@B@@B@@?@??A?????AACAAABB@BB@@@u@ACz@??cA??@AACAA???@?bBCCCCCCCCECCCCACAABz@}A@??~@CCUA??S@@@@@@@?@????????A?A?ACAAACAACCACCCCECC@@?@?i@???DCCCACj@?@???AA??AAAAA@?@??AACA}@A?A@?@@@?@@@@@@B@@@B@B@BBBBBDB@BBB@BBD@B@BDD@BB@BBBB@BBB@BBB@@gCAAAAAA?tCAACACCACCCAACCACCCCf@?????A?AA?AAA@@?@?A?A?A?????A?AAAACACA?????@?@?@?@??@?????A?BBBM@@BBBB@DBBB@@@@AAAAAA_BAB@B@t@?CACCCCCCACF?A?AA@??????AAACA?A?A@BE?@?B@@@@?@?A?sB?????@??@????????A?????????A??????????A?GA?|A@?@??@?@@@?@@?@?@???@@?@??A?ACACACACAAACACCACAAACAACAAK???A??????????????A?A?A??A?A?A??A???A?????A?????A?????M????????@????????????????@F?@???jCA@B@HBBBBBBBDBBBBB@B@??A?A?A??AF?AAACCI??@???CCCCCECCAEACCECAECECECCECCCCCECjA@?CAAAACCCEECCECCCCECCCCCCCAA?B@B@B@BBBBBBBD@BB@BAA?C?CAABBABDBDBDBBBD@BBBD@BDBBDBJDBBB@B?@AAAACACCCCCECECCCCCCECACCCECCCCCCCCCCCBB?C?CAAAAAAAN?A?A??A??@@@@@@AA?AA?@@B??A?CACAAAAAACCAAAAAAAAAAAA@@???????@???@?@@?@?@???@@?@??B@@@@@@@@dB@ECA@B@B@B@B@@A?AACAACCAAAAAAAC?ACAAAAACACCICECCGCACCCCCACECCACACAA?@@@@B@@B@@@B@@B@@@B@@?@@?@@?@?@@B@@@@@B@BCb@?AAAAA?AA??AAA?ACAAACACCACACA?@B@B@@B@?@?A??e@AAACAAD@@@@B@WC@BBBB@B@BB@B???@??@?@???@?@?@?@@@?@@?@??A??AABBDBeB@@@B@@BB@BBBBBBBBBB@BBB@BBB@B@@@B@yB?AG???@???F@???AAA?AA?A??A????@?@?@?@?@@?@@?@@@@@@@@@@@@?@?@?@?@?@?@?B@@@@@@@@@@@@@B@B@BB@B@@@@@???AAAAACAAAC?A?A?qA@@?@?@@@@@@@@@@@@?@@@@?@@??????@???@@@?@@@????A??AAAKCI@B@@@@B@B@B?@?@?B@@B@@@@B?@@@?@?A??AA?AA?AABB@BBBBB?@????????A?A?AA@BDBBD@BBBBBBBBB@BB@B@@?@@@@@@@@@?A?CAACCCCCCECACACCCACA@@@@@@?@?AwB?@?@??A?A????????A??AAAAA@@@@@?@?@?@@@@@@??A?AA?????A??A??A?A?A?@@AArCCCCCCCCCCCCCCECKCA???AACAACvA@DBBDCBB@BB@??????@@A?AA@@wCBEZ@@????@@?@@B@B@B@@B?@???@@@?@?CCCCCCCACCCCCCCACACCAClBBB@B@@BBBBBB?@??AAACCAC?AA?ACAAy@?@??@??@????CCCCCCACCCAAAAAs@?@@?@@@@@@@??dD??A?AAcCBB@B@BBB@BB@@@@@@?@BB@BB@B@B@@@@AAAA?ACAACACACA?AAAAAAAECCCCECACCACAAACAAAA~AB@BBRuCA?CD@@B@@@@@B@@B@BBBBDBBBB@@@?@@@BiAAAU??@?@?@??@@?@@?@@A?A?A??A?A?APZ?ACAAAAAAAAA?AAAA?AA?A??AJAAAABAAEAA?F?@?@@@@E?@@?@@@@@@@@@@@@@B@@@@B@CCCCAC?@@@@@@@@@@B?B_A????@A?AA?D@?@?`@?@B@@BB@BCACCCACCAAAAAAAAAAA???A?S????J@z@@@@E?CAAAd@@@F?AAC@@??@???A??CCACAAC{@?r@A?AAy@A?A@A?AA?AA?A??D?@@@@?@@@@@B@@@@B@@AAAAAA?AAAACAAA?A?AA?A??@?@??@?@?@?@??@???@?????????A????????A????????@?@?j@?@?@?AA??A?A?AAAAACAACAAB@@@_@@A?A??A?EA?A@???@???????????@????pAB@B@BBBBBd@A?@@??A???CCCACA???A?CACCCCCCCQBBB?@?B@??B@@??A@@@BA?A????@@?@A@@@???????????ACACCCAA?????AAACCCAA??qA@A????A?H@@?@?@@@@@@@@@B@@B@@@@B@@@D@@@@@@@BBBBBBFBBBBACACCGCQBB@BBBDBDBBsB?AA??A??AD@@?@@@@?@@@?@?A????A??AAA?AAAAzAACACCACACACCJBB@BBBD@B@@@@?@@?@?@???@A??????A?AACACACCACCACACACCA@BBB@BBBBB@@B@@B@@B@BB@BBB@BB@B@B@B@@@?BDBBB@@??CACCCCCCCCCCCCACCACACCACCCECCECCCCCAAAACAAk@@@@@@@@@B@@B@BB@B@B@DB@@@B@@@@@@@B?@?@??????A?A?AAAAAAAAAAAAA?A?A?CCCC?@??@@@@@?@@@@@@BBBBBDBBBB@BB@@@B@B@B@B@?@?{CA?ABB@????????A?A??AA?AA?C?A@??A??????@??@?@??@?@?dE?iC@@BBBBBxACACCGCCACCA?B_CAA?AA?A?A?A???A??A?A??@????A???A????A?DE@??????@????@?@????@CA`@AA@@B@B@BBBBDB@BBBBBB@HBBB`@ICACCECCCCCCCCCCCCACACCCCp@@@@?AEGCCCACCCGMECAAC@?@?AAAAM@?@@?@@@??A?@@@@@B@@B@BB??A@@?@@@?@@A?AA@BBBBBBB@BBLBB@B?@????@?@@@@?@?@B@@@_ACABBBBBMB@BICCACA?A?AA?AAAAA@@B@@@B@AX?A?ABDH@FD@B@BBBBB@BB@BB@B@@@?BByC@@@@B@B@B@B???@A??A?A@??@?A?A?AA?@???A?A?AAAAAAAACAAA@@B@@?@@@?]AAAAAAAA???p@@B@?@U@@@@?@@?@?????A?A?A??l@?A?A?@B?@@?@?@AA?A?AHBBDBB@BBBBBBBBDBB@{CA??A????A????A?@@@?@B@B@Bq@@??????A??N@@@@@@@hB@???????@??A?AAAAAAACCCEECCCCCACACACACECAADBb@@BBBBJACX??A??A?A?AAAAACACACCACCACA??@????AAAAAAACAACCCCCC?AA??A????@?@?@A?A?@@@BB@BBBB@BBB?@?BB@BDBB@??@B@BB???@@@?@?@????????A?A?AAAAAACACACBB@BB@B@B@@@B@@?BBBBBBDBDw@BB@KCCCEI[CCCCB@l@Bv@?AA?A?CACCAEAAAAACCCCC@??@??g@B@@B@@@@@@DBFBD@BB@BBBB@B@B@BB@@?oD?A???A????A@?@@@@@?@@@@@@B@B?A??AAAC?AAAAA?AAA?jD@BCCQAAAAAA?@??@@@???A@??qB@@@?q@?A?H?@@@z@@DD@HAAAAAB@@@@E?A???ACAAACACADBFBB@AA?BACCGCCABaA@?@?@?@@?@@?@@?@@?@@@@B?@?@?@?@?@???B@@@B@@@@@@@@@?@@B@@@??A?@@@@CCACCCCCCCCECCACAACU?@@@?@@@@@@@@@@B@B@B@B@B@B@B{@????A??zBAA?DB@Dh@CA?B@?@?A?AAACCCCCCCCCACCACACCCA?A???@@@B@?@???AAAACACjA???AACD?CEACCCCCCCAAACAAC??@?????AAAqA@BBBB@BBBBB@BBBBBHBBBBB@B@@@@@?@??????????A?A??A@??@?@@?@?@???A??AAAAAACACACECCECECCCCCCCCCACCCAlB@?@B@cBBB@@@@@@@@@@_AB@B@BBBDBBBBBFB@@?A???@A?A?CA?A?A@B@@BBnACCiBG|@??A?ACAA?AAACrBCACEAAA?CAAAACAC?BBDB@BB@B??AAACCCACCACCACCACCCCACACCCECC??A??A?A??A?A?A`BCAICACCu@qAAAAAHRAAC?U?X@DBBB@@@??A??A?ACAAAAPBB@BB@@@@BBBBBBBBBBB@BBBB@BDB@BmACAAAAAAAAAAAAAAAAAACAACI@@BxB?@?BBBB??ACCACCCAAAAA?AA??AACA?@BBBBBBBBYACAAAC@B?@@@?@@???@A?@???Eb@AAACACACACC@@@?@?????A?AAACAAACC?@m@@@B@@@@@BaA?BB?B@B@@@@@@@?@@?@@??A??@AClB@B@@@@@A?A}A@B@@BB@B@@B@@@?@????@?S????DBB@B@Ba@@?@@?@B@B@B@DBBB@DBBBB@B@@@@?A?A@?A?AAAACiD?B@@@@???????????A???AA?A?A?A?A????A?AA?bCAA?CACCACCCCCGCACFCACCAC@@@?@B@@??_@@Bp@DBBDBBB@BBmA??@B@?CACCCAT?ABD?AA?AAACAABB@BBBBBBB@BBBBB@B@@@B@@B@B@B@B@B@B?@@_B?AAAAAxBCA?@B@@@??ACCCCAACACA?AABBN@@@???CCKECC@BeAAAAA?AAAAAC_AAAAAA?A?A??A???A?A?A???A????tEa@A@@@?BL@BB@?AwCB@B?@???@AAAKCCWAA?X?AAA?AAXA?AA?AAAQ??@????A?AAA~C?B@BDB@B@@AAAA??AA?A???AAACAGAACCACAACCCCCAAACAACACAGCAACCCCCCECCCAU?AAA?AA?AAA??A??A????A@????T@F?@?@@@@@@B@BB??A?@@BBBBBBBDBDBBBBBBDBoAAACAAAAEAACAAAAAAAA???A??A?A??A?A???A?@A??????A?@?@??@@?@?@?@?@?@?@?B?@?@??@@@@@@@D@@@@@@@@?@A?AA?CCAGBBBBBD@@@HB@@B@@@@@@@CAQCACAAA?CAAAOA?AAE?AAAAAAAA?AAAAAA?AAA?A?ArA@?@@?B?A?`A??AAmC?@@@@@@@@@@@D?@F?@@B@@@@@@@@@FVB@?@CUAQa@CB@Bl@@B@BB@BSCCACCCCCCCCCCCACAAAAI???@?zD??B@@aACACCAEAAECCCCCCCjBCCEGCCACCECCCCCCCECECCCCCCACCACACACACACACAACAAAAAAA?AA?A?AAB@@@?@@@B@B@@B@BBBBBBBBBBDBBBBDBBH@BB@@B@@@B@@@@BB@B@@@@BB@DB@@@@????A??A?AA???yD???A????????FE?A??????Aj@CACCCAACAAAG????C@?????????Ah@AMCAAAAL@[@HCG????@?C@@@@?@?@?@?@AA?C@@tB?AAAAAAAA?A?AcA?A?AA?ABF@@@@@J`@@@??@AA?AH?@@?@???@?A??A?@@@B?@@?@?@??????AK??A?@@@@?@I?@??A??AA?AAAAAC@B@@D@?@?????B@@@?@?@SA?AA?ACACCCA?AA?AAA?AAAAACAAACAACAC?AAA?BBBBBBBDBBBBDBHBDBBBB@BBBBBmCU?@????@??@??@?@@?@?@@@@@@@@@@@B?@B?@?@@B@B@BB@B@B@@@@@@@@?@@@???A?AA?AAAGACAKA?AA?AAAAACAACAAAEAAAAAK????@?????@?D@@???@?@??@@@@@@@@@B@D@B@DB@@@@@?@@@@@@B@?@@?@?@???GAAAAAAGACECCCCCCACAAAAAAAAAAAAA?AA?AA?A???AH@@@@@@@@@@jDCCCCGACCCCCACCACCGCCECECCCCAAACAAACAACAACACAAAACA?AAADA?C?C?CAA?IA??B?A??A??????@??dC@B@B@@BB@@B?@@?KJ???AAA?AACACAA@BB@@B@B@B@@?@??A?AC???A?AAAACoD?????H@??????@??@?@?@@?@@?@?@@@@@@B@?@?@@@@@@@?B?@@@@??A?AAAAAC??A?A?ACAAAA?b@BBBB@B@@B@BBBFHBBBBBBB@B@B@?@?ACAACACCCAAAAAAAACCCCECCACCCCCC?@BWBBB@BB@@@@@@????AAAAAACAAAC?A?AA?AO?@?@?@@?@@?@?@?@?@@@@@???@?AA?AA?AAAAAAAAAB@BBBBBBBB@B@B@@@@@@B@B@BB@@@@D@BBBBBB@BBBB@B@?G?F?AAA@B@B@BBB@B_AcB@@@@@A?AAAAAAAA?@BBBBBBBDLD@@BDNH@BBBBBN@BB@B@@@@B????ACCAq@GAACACCKICCCACCECACCCCACAACAAAArACCECCCCCCCCC?QB@@B@BBBBBBB@@By@B@@B@BB@B@@BBBB@BBD@@B@@B@@gA@@@B@BBBBBBBBBBC@BBBBDBBBBBBB@@@BCCACACCCECCCCCCCACCCCCACAAAAYB^BBBBBB@BBBBFBB@BFBD@R@@??A?AAAAAAA?CCBB@JB@@@@@?@?A?A?AA?A?A?AACAACCCCCACGCACCCCCCCACAGCCACCCACACACAAAAAACAAAAA?AA?E?@?@@?@?@?@@@@@@@@@?@@@?@@?BBBBBBBBBDBBBBBDHFDHB@BBBBB@BBBDFBBaBnB@@?AsBAKCCCCCCACTB@BB@BB@m@@TB@BBcA@@@@???@?@@BB@@B@BQAC?B@@B@Bn@ACAAACEACCACCCCAOAL|AAACACCACbA??I????AF?CAACACACACACCCCCCCCECQMCECCCCCAT@BBBBBh@@BL@BB@BBBB@@@?@qD@@@@@@@@@@@t@ECCCACAA?AAA?CACJ@F@BB@BDBBBBBDBBBBBBB@ECAECSBBDBBBBB@B{BDFD@@BBBBBBBt@Bh@BBBBDBqA@@@?AC_B@@@@@@B@@BB@BDBBBBBBBBBBD@B@BDBBBBBBBBBBBBBDBDBDBBqA@@@BBSA?lACCECCCCACA?CCCCCCAECCoBA?A??A?????@??A?@BB???A@X@DBHB?F@@@B@@@@B@@BB@?A?u@?A?A?A?A?CMAAAA?AG??A?A????A??R@???????A????@@?@@@SB@?@?@?@@?@@??@???`@B@B@@B@@@R?MA?CAAAA?AACAAAACAACAACAAAnCAAAB@gD@@@@@@@@@@@@?@@@@????A?AAAAAAAAAMD@R@@?@tBBDJDkBVDBJCA?A?nACCAECCCACKCCCCACSMA_AAAAAA?EA?AAC?\\AA?AAA?A?A?AAAG@???@???@P@@@@@@@Bq@?A???@HF@@@?@@@ZB@@@B@@@@@?@@@?@?@???A??A?AA?AAAAAACAACAACAAr@?@?A?C{@??A?A?A?d@AC?AAAAS@x@BB?Yk@@BB@z@n@@B@@B?@??IJA??A?AAC@@JqA@??@??a@|AAAM@BBBBB@BBBB@?BBBBBBB@?@ADACCCCCACCCCEACACACACAA@???AAACCCECCCACCAjAL@BD@B@@????uDAA?AAA?AF?G@?HBAAA?A?AApADBD?AA}@?CAAAAAj@@@@?@?GAA?LHHDBBDLCCCAEACCaAAAAAAAEAACACAA?A?ARAAAAA??????@???????H?xC?A?AAABCCCCACACACECACCACACACCEAAAAAAACACAAECCCACCCzACCECEUCCCEe@@@@B@BB@BBNBBBBBBp@DB@BBB@D?@A?HAAAC?BB@@@C?I[CCCACQIECCOGCCCCACCACACA?f@DBBBBBBDBDBDBF@B@BBB@@B@@@B@B?BD@@?@??AAAACC?AAAA@BBBBB@@@D@B@@???ACACECCCECCCCACCCC@?@??????AAAAA?ACCCCCCECCDBBB@BB@B@B@@B@B@@@@@@@?@?@A??A?AAAACCCACCACCCCCCECCCCqA??VFF?@@@?FB`@@@TAAACA?@ACAGCCCCC_@CACAJBBB@jB@y@DA?nACCECCOPBLCA?CJqA@@~@KECKaABBB@D?DBDBBBB@@@@@B@[@HB@BZB@BD?@@???A?@CECECCCMA?@??@?AKACCCYCEs@@D@BBBBBBBHNBBDBFB@D@B}@CCACCCAZIKFPGc@LBBNECCOBBLYJTQDY@BBBBBLADYCCRY?BBBBBBBBBBIBDQBBBa@BB^AOGCGB^_@PBBMAPCCCCCCCZCAOEBBBOLBB@@B@@QBBFDSTEACCJSC`@BBBb@EKCCCICSCCCSxAACCCKOn@Go@CSITf@FBGDkB|BCACGMMECCCCCMCCIBB@r@BwA?@@@@@@@@@Hg@?A????@xAc@??@????A??A@??????LAACAA??A?A@??@?CAA?AAAA?CAAAAAA?A?A?@l@@@@@?@?@@@??@???@?C?AAAAAH?AAAN?@??@?A?A?AAE@???CAACHA?CAHAAA?CJEACa@?OAA?ACAA?E@?A?FC?A?C?AAJA?AAA?A?zB??A??A?AA?AACECCCCCACAAAAAEAACAACAACAAACBB@B@BBBBB@BBBDB?P@?@eABBB@BB@BB@@@?CECCCACGF@DB@B?B?D@KAHMAAKGC@B@BB@BPKQACZB]B@TB[FN@@IEHUpCB?EACECCg@AAOASCCAy@AB?@B@@@@?@?@SJG@@JEF?WAB@@@@@B@?@?D[@@@@BBBKJFAABYRBUF@H@?@Y@HDDBBBDh@HBJXNBBBBN??CAAAI_ABBB@BBBBBBB@BBBB@AHCACBBB{@BBf@?F}@?B@B@@?@mCD@?AAj@V@@\\??????A?A?AA?AAAAk@ECACAAA@F??A?A?ANjBBBBBH@s@NB^?CD?s@Jj@E?BICCACCAG}ABp@^JFB@HJ{BjBSCEs@UQRBRXVXy@?BDBB|@LQHBYN}@BBBj@Eu@^\\SKwB????@?@@@@@B@B@@BP@BB@BBBBB@B@B@@?U{@FC@@?EKB@FCJ@I|@B@BDBB@BBBBBBBBB?B@cBBBBBDHBaABBBBBIBBBBBBBBJwA@@@@BB@@@@?@@@@@@D?CAAAE?A?O`@QH@\\CCCn@ACMCCCECCvB@BBBB@_EFB@FQAA@DJMACEDA?A?A?A?A?AA?A?AC??VB@B@D@???CCCHBdACEEAC??A?AA?AAA?CCA\\i@ACAAAAACAA?AAAAAA?AAfDB@J@@iEF?E","ea":"?AAAA?AAA?A?AA?A?A?AA?AAA?A?A?A?AAA?AAA??A??A?A?A?AAAAAAAAA?A?AAA?AAAAAAAAAAAA?AA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAA?A?A?A?A?AAAAAAAAA?A?A?A?A?A?A?A?AA?AAAAAAAAA?A?A?A?A?A?A?A??A?A?A?AAAAAAAAAAAAAAAAAA?A?A?A?A?A?A??A?A?AAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAA?A?A?A?A?A???A?A?A?AAAAAAAAA??AAAAAAAAAA?AAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAA?A?A?A?A?A?A?AAA??AAAAAAAAAA??AAAAAAAAAAAAA?AAA?A?A??A??AAAAAA?AAAAAAAAAA?A?AAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAA?AAAAAAAAAAAAAAAAAAAA?AAA?A?AAAAAAAAA?AAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAA?A?A?A?A?A???A?A?A?A?A?A?A?A?A?AAAAA?AAAAAAAAAAAAAAAAAAAAA??A??A?A?AAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAA?A?A?A???A?AAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?AAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A??A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAA?A?A?A?AAAAAAAAA?A?A?AA?AAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?AC?A?A?A?A?A?A?A??A?A?A?A?A?A?A?A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??A??AAAAAAA?A?AA?A??AAAAAAAAAAAAAAAAAAAA?A?AAAAAAA??AAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAA?A???A?A?AAAAAA?AAAA?AA?A??AA?AAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAA?AAAAAAAAAAA??A?AA??AAAAAAAAA?AAA?AAAAAAAAAAAAAA??AAAAA??AAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A??AAAAAA??A?AA?AAA?A?AAAAAA?A?A?A??A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAA?AAA?AAAAA?AAAAAAAAAAAAAAAAAAAAAA?AAAA?AAAAAAAAAAAAAAAAACAAAAAAAA?A?AAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAA?A?AAAAAAAAAAAAAAACAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?AAA?A??A?A?AAA???AAAAAAAAAAAAAA?AAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAA?AAAAAAAAAAA??A??AAAAAAAA??AAAAAAAAAAA?AAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAA?AAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAA?A??AAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAA??A??AAAAA?AAAAAAAAAAA?A??A?AAAAA?AAAAA?AAA?A?A?A?A?A?AAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A??A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAA?AAA?A???AAAAAAAA??AAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAA??AAAA??AAAAAAAAAAAAAAA?AAAAAAAAA??AAA?AAAAA??AAAAAAA?AAAAAAAAAAAAAAAA?AAAAAAA?AAA?AAA?AA?A?AAAA??AAAAAAA?AAAAAAAA??AAAAAAAAA?A?A???A??AAAAAA?AAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAA?A?A?A?A?A?A?A?AAAAAAA?A?AAAAAAA?AAAAAC???AA?A?A?AA??????A??AAAAAAAAAAAAAA???AAA?AA?AA?AA??AA?AAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA?AAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?AA?A?A??A??AAAAAAAA??A?A??A?AAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A??A??A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A???A?A?A?A?AAAAA??AAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A??A?AAAAAAAAAACAAAAAA?AAAAAAA?AAAAAAAAAAAAAA?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAACAAAAAAAA?AA??AAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAA??A?AA??AAAAAAAAAA??AAAAAAAAAAA?AAA?AAAA??AAAAC?AA?AAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AA?A?A?A?A?A?AAAA?A?A?A?A?AAAAA?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAA?A?A?A?A??CAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAA?ACAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAA?AAAAAAAAAAAA??AAAAAAAACA?A??AA?A?AA????AAAAAAAAA?A?A??A?A?A?A?A?A?A??AA?AA?AAAA?A?A?A??AAAA?AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAA?A?CAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A?AAAAAAAAAAAAAAAA?A?AAAAACAAAAAAAAA??AAAAAAAAAAAAAA???A?AAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA?A?A?A??A?A?A???A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAA?AAAAACAAAAAAAAAAAAAAAAAA??AAAA?AAAAAAAAAACAAAAAAA?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?AAAAAAACAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??A?A?A?AAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAA?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAA??A?A?AAAAAA?AAAAAA?A?A?A?A?A?A?A?A?A?AAAAAAAAAA?A?A?AAAAA?AAAAAA?A?A?A?AA?A?A?A?AAAAAAAA?A?A?A?A?A?A?A?A?AAAAAAAAAAAAACAAAAAAAAAAAAAA?AA???AACAAAAAA?A?AAA?A?A?A?A?AAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?AAA?A??AA?AAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA?A?A?A?A?AAAAA?A?A?A?AA?AAAAAAAA?AAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAA?A??A??A??AAA?A?A??A?A?A?A?A?A?A?A?AA?AAAAAAAA?A??A??A??A??AAAAAAAAAAAA??AAAAAA?A?AA?AA?AAAAAAA?AAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A?A?A?A?AAAAAAA?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?AAAAAA?A??A?A?A?A?A?A?AAA?AAA?A?A?AAAAA?A?A?A?AAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAA?AC?A?AAAAAAAAAA?ACAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAA?A?A?AAAAAA?A?A?A?A??A?A?A??A?A?A?AAA?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAC?AAAAAAAAA?AAAAAAA?AAAA?AAA?AAA?AAAAAA???AAAAACA??AACAAAAAAAAAAAAAAAAA?A?A?AAAAAAAAAAAAAAAAAAAAAA?AAAAAA?CAA???A?A?A?A?A??AAAAAAAAAAAA?AAAA?A?A?A?A?AAAAA??AAAAA?A?A?AAAA?A?A?A?A?A?AAAAAAAAAA??AAAAAAAAAAAAAAAAAA?AAA?AAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?CAAAAAACAAAAAAAAAAAAC?A?A?AAAAAAAAAAAAAA?A?A??AA??A??A?AAAAAAAAAAAAAAAAAAAAAAAA?AC?A?AAAA?A?A?A?AAA?AAAAAAAAAA?A?A?AAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAA?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAC?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAACAAACAAAAEAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?ACAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACACAAAAACAAAAAA?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAA?A?A?A?A?A?AAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA???AAAAAAAAAAAAA?AAAAAA?A?A?A?A?A?A?A?A?AA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAA?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAA?A?A?A?A?A?A?A?A?A?A?A?A?A??A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAA???AAAAAAAAAAA?AAAAAAAAAA?A?AAAAAAAAAAA?A?A?A?AAAA??A?A?A?A?A?AAAAA?A?A?A?A?A?A?A?AAAAAACA?A?A?A?A?A?A?A?A?A?AA?AAAAAAAAAAAAAAAAAAAAA?A?A?A?AAAAAAAAAAAAC?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAA?AA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?AAAAAAA?A?A?AAAAAAA?A?A?AAAAAAAA?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A?AAA??A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA?A?AAAA?A?A??AAACAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAA?AAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAA??A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?CAAAAA???AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?AA???AAAA?AA?AAAA???AA?AAAAA?AAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAA?A?A?A??A??A??AAAAAA?A?A?A?A?A?A?AAAAAAA?A?A?A?A?A???A????A????A???A?AA?A???A?A??A?A?AAAAAAAAAAA?A?A?A??A??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A???A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAA?A?AAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAA?AAC?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A?AAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAA?AAAAAAAAAAAA???CAAAAAAAAA?AAA?AAAAAAAAAAAAAAAAAA??AAAAA??A?AAA?A?AAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?CAAAAA?A?A?A?A?AAAAAAAAA?AA?A??AAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAACA?A?AAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAA?AAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?AAAA??A??A?AA?A?A?A?A?A?AAAAA?AA?AAA?CA?AAAAAAAAAAA?AAAAAAAAAAAA?AAAAAAAACAAAAAAAACA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A??AAA??A?AAAAAAAA??A??A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAA?A?A?A?A?A?AAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA???AAAA?A?AAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAA?AAA??AAA?AAAAAAAAAA?AAAA?AAAAAAAAAAAA?A?A?A??AA?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAA?A?A?A?A?ACAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAAAAAACAA?AAAAA??AA??A?A?AAA?AAAAAAAAAAAAAAAA?AAA?A?AA?AAAAAA?AAA?A?A?A?A?A?A?A?A?A?A?A?AAAAAA?AAA??AAA?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAACAAAAAAA?AAAAAAAAA?A?A?A?A?AAAAAAAAAAAAAAAAAACAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A??AAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAA?AAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?A?A?A??A?A?A?A?AA?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAA?A?A?A?A?A?AAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAC?AAAA?AAAAA?A?AAAAAAAAAAAAAAAAAAAAAA?A?A?AAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAA?AAAAAAAAAAAAA?A?AAAAAAAAAAAAAAAAAAAAAAAAA?AA?AAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAACAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAA?A?AAAAAAAAAA?A?A?A?AAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAA?A?A?A?A??AAAAA?AAA?AAAA?A?AAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAACAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAACAAAAAAAAAAAAAAAAAAAAACA?A?A?A?AAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAA?AACAAAAAAAAA?AAC?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??A??A??A?CAAAAACAAAAAAAAA?AAAAAA?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC?AAAAAAAAAAAA?A??CAAA?A?A?AA?A?A?A?A??A?A?A??AA?AAAAAAA?AAAAAAA?A?AA??AA?A?A?A?AAAA?A?A?A?A???A???A???A???A??A???A???A???A??A?A???A???AA?A??A??A??AA?A??A??A??A?A???A?AAAA?A?A?A?A?A?A?A?A?A?A?A?A?A???A?A?A?A?A?A?A?A?A?A??A??A?A?A?A?AA?AAA?A?A??AAA?AA?A?A?A?AAAAAAAAAAA?AAAAAAAA?A?A?A?A?A?A?A?AAAA?AAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AA?AAAA?A?A?A?A?A?AA?AA?AA?A?A?A?A?A?A?A??A????A?A????A??A?????A???A?AA?AAAAAAAAA??A?AA?A???A??A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAA?A?A?A?A?A?A?A?A?A?A?A?A?AA?A?A?A?A?A?A?A?A?A?A?A?A??A?A?A?A??A?A?A?A?A?A?AA?A?A?AAA??AA?A?A?A?A?A?A?AAAAAAAAAAAA?A???A???A???A??A??A??A??A?A?A?A?A?A?A?A?AAAAA?A?A?A?A?AA??A?A?A?A?AAAAAAAAAAAAAAAAAAAA?A?AAAA?A?AAA?AAAAAA?A?AAAAA?A??A??A?A???A?AAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A??A?A?A??A?AA?A?A?A?AAAAAAA?A?A?A?AAA?A?A?A?AAAA?A?A?A?A?AAAA?AAAAA?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A??A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?AA?AAAAAAAAAAAAA?A?AAAAAAAAC?A??A?????A????A?????A?????A???A???A?????A?????A?????A?????????A???A??A?A?A?A???A???A??A???????A????A???A???A???A???A??????A?????A???A??A??A??A???A?????A??AA??A?A?A???A?A???A???A??A??A?AA?A?AA?A?AAAA????A????A???A??A???A??A?A?ACA?A?AA??A?AA?AAAAAAAAAAAAA?AA?A?AA?AAA??A??A??A??A??A??A??A?A?A?A?AA?C??AA??A??AA??A??A??A?A?A?A?A?A?A?AAAAAAAAAACA?A?AAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAC?A?A?A?A?A?A?AAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAA?A?AAA?A?A?A??A?A?A?A?AAAA?AAAA??A??A?A?A?A?A??A??A?AAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAA?AAA?A?A?A??AAAAAAAAAAAAAAAAAA??AAAAAAAAAAAAAAAAAAAAAAAAA?A?AA?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAAAAAAAAA?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?AAAA?A?A?A?A?A?AAAAA?A??A?A?A?A?A?A?A?A?A?A?AAA???A??A?A???A????AAAA??A?AA?A?A?A??A?A?A?A?A?AAAA?A?A?A?A?AA?AAAAAAAAAAAAAAA?A?A?AAAAAAAAAAAAAAAAAAAAAAAC?A?A?A?A?A?A?A?AA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAA?AA?AAAAAAAAAAAA?A?A?A?A?AA?AAAAAA?A?AAAAA?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAAAA?AAA?AAAA?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAA?A?AA?A?A?A????A???A??A??A?AAA?A?A?A?A?A?AAA??A??A?AAAAAAA?A?A?AAAA?A?A???A?A?A?A?A?A?A?A?A??A??A?AAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A?A??A?AAAAAAAAAAAAAA?AAAAAAAAA?AA?A?A?AAA?AAAAA?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAC??A??A??A??A?A?A?A?A?A?A?A?A???A??????A???A????A?????A???A??A?????A????A???A?A???A???A???A?A???A?AAAAAAA?A?????A??A??A?A?A?A?A?AAAAAAAA?A?A?A?AA?C?A?????A?A?????A??????A?????A????A???A??????A???A?????A????A??A????A?AAAAAA?A?A?A?A?A?A?AAAAA?A?AA?A?AAAAAAAAAAAAAAAAA??A?A?A?A?A???A??A??A???AA?A?A??A??A??A??A??A??A???A???A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?A??A?A???A??A???A??AA????A??A???A??AAAAAAAAA?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAAAAAAAAAAAAA???A?A?AAAAAC???A????A?A?AAA?A?A?A???A??A?AAAA?AAAAAAAAA?A??A?A?AA?A?AAAAAAAAAAAAACA?A?A?A?A?AA??A?????A??????A???A????A???A????A?????A????A???A?AA?A??????A???A???A??A??A???A??A??AA??A??A???A???A?A??A????A?A?A??A??A?????A??A??A???A????A???A???A???A?A?A??A????A???A??AAAAAAAAA???????A???????A????A???????A??A?????A??A??A??AAAAAAAAAAAAAAAAAAAAAAA?AAAAAAAAAAAAAA??A?????A?A??A????A?A??A????A??A?????A??????A?A??A????A????AAA???A?A?A?A?A?A???A????A?A?A?A?A?A?A?A?A?A?A??A?AAA?A?A?A?A?AAAAAAAAAAACA??A???A?A??A?AAAAAAAACAAAAAAAAA??A??A???ACAAAAAAAAAAAAAAAAAAAAAAAAA?A?AA?AA?A?A???AAA?A?A?AA?A??A??A?A??A?AAAAAAAAA?AAAAA?A?A?A?A?A?A?A??A?????A?A???A?A????A?AAAAAAAA?A?A?A??A??A???A???A?A?A?A??AA??A??A???A???A??AA??A?A??C?A?AAAAA?A?A?A?AA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAAAA?A????A??????A????????AA??A??A?A?A?AAA?AAAAAAAAAAAAAAA?AAAAAAAAAAAAAAAAAAA?A?A?AA?A?AAAAAAAAAAAAAAA?A?A?A?A?A?A?A?AAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?AA?ACAA?AAA?AAAAAA?A?A?A?A?A?A??A??A??AAAAAAAAAAAAAAAAAAAA?AAA?A?A?ACAAAAAAAAAAAAA?A???A?????A???A????A??A????A????A???A??A?????A????A??A????A???A???A??A??A??AACAAAAAAAAAAAAAAAA?A?A?A?A?A??A?A?A?A?AAAAAAAAAAAAAAAAAAAAAC?AA??A??AA?AAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAA?A?A?A?A?A??A??A??A??A??A??A??A??A??A??A?A?AA??AAAA?A??A??A??A??A??A??A??A??A?A??A?A?A??A?AA?A?A?AA?AAAAAAA?AAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAA???A??A??AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?A?AAA?A?ACAAAAAAAAAAAAAAA?A?AAAACAAA??C?AAAAAAAACAAAAAAAAAAAAACAAAAAAAACAAAAAACAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACCAA?A????A?A??A??A??AA?A?A??A?????A?A???A??A???A??AA?A?????AA???A??A??A???A???A??A??A???A???A?A??????A??????A??A????????A????A????A???A??A????A???A??A??A??A??A??A??AAAA?A?A?A?A?AA?A?A?A?A?A?A?A?AAAAAA?AA?A?A??A???A??A?AAAA????A????A??AAAA??A?A?A??A???A??A?AA?A?A?A?A?A?A?A??A?A?A?A??A??A??A?A?AAAAAAAAA?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA??A??A??A?A?AA??A?AA?A?A?AAAAAAAAAAA?A?A?A?A?A?A?A?A?A?A??A??A?A?A?A??A?A??A?A?A?A?A?A?A?A?A?A?A?A?A?AAAAAAAAAA?A?A?AAAAAAAA?A?A?A?AA?A?A?AA?AAAAA?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?A?CAAAAAAAAAAAAAACAAAAAAAAAAAA?A?A?A?A?A??A??A??A??A??A???A???A????A???AA??A????AAA?A?A?A??A??A???A???A?????A?A?A?A?A?A?A?AAAAAAAAAC???A??A?A?A??A??A????AAAAA?A?A?A???A??A?A????A???A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?AAA??A???A???A?????A?A??AAA?A?A?A?A??AA?????A???????A??????A??A??A??A???A????A???A??A???A??AAA?AAA?C???C?A??A??A?A???A??A??A??A??A?A???A?A?AA?A?A???A?A???A??A??A??AAA?AAA?CA?A??AA?A????A???A?????A?A???A?A?AA??A???CA????A?A???AA?A?AA?A????A??AA?A?A??A??AAAAAA?A?A?A?AAA??AAA??AA?A??AAAA?A??A?A??A??A??A??A???A?A????A????A??AA????A??AAAAA?A?A?A?AAAA?AA?A???A?????A????A??????A????A???A??A??A???ACA?AA?A?AA?AAAA???A??AA?A??A???A?AA?A?AAAAAA?A?A?A?AAAAAAAAAAA?ACAAAAAAAAAAAAAAAAAAAAAAA?A?A?A?A?A?A?A??A?CAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?ACAA??A?A??A??A?A??AAAAA?A?A?A???A????A???AA??A??A?AAA?A?A??A??A?A?A?AAAAAAAAAAAAAAAAAA???A????A????A???C???A?A?AA?AA?A??A?A?CAACAAACAAA?A?AAAAAAAAAAA?AAACAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAA?A?AAAAA?CAAAC?A?????A????????A??A??????AA?A??AA???A?A??AA??AA?AA???A????A??A????AA?A?A??A???A?A??A??????A????A??C?A?A?A?A?AA??ACAA?AAAA??A??AA???A?A?AA?AAAAAC?AACAAACAAAAAAAAAAAA?A??AAAAC??A??A???A???A?????A???????A???????A??????A????A????????A??????A?????????A???????AA?AAAA??A??A???AAA?A????A???A????A?A??A???A??A????????A???A???A??CA??A???A?????A?????A???A??A???A?A??E??CA?AA?AAA?A?ACAA?A?AAAAAAAA?AAAAAAAAAAAAAACA??A???A??A???A???A???A??A??A?A?A?A?A??A??A?A?AA?AA?A?A?A?AC?A?A?A????ACAAAAAAACA??A?C?A?AAACAAAAAAAAAAAAAAAAAAAAAAAACAAAAAACAA??A?A??A?A?AA????AAAA??A?A?A?AAAAAAAAA?A?A??A?A?A?AAAA??A?AAAAAC??CAA?AA??AA?A?AAACAAAAAA??C??AC?AAA?A?A?A??A?AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC??AA???A?A??A?A?A??A??A??AACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAACACAAAAAAAAAAAACAAAAACAAACACACAAAAAAAAAAAAAAAAAAAAAAC?A??A??A??A?AA?A??A?AAA?A?ACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAACAA","eb":"AAAAAkaEAAAAAgaEAAAAAAaaEAA_aEAAA}`EA_dH@A@AAAAqcHAAAAcxTAAeoRAAAAAu`EAAAAAAAAAs`EAoaHAAAs`EAAAAAAAAAAAAq`EAAo`EueSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAm`E_q[AAAAAAAAAAAc`EAAAAAAAAAAAAAAAAAAAAAAAs_EAAq_EAAAAAAAAAAAAAAAAAAAAAAAA}f^AAAAA{~DAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAotQAAAg~DAAAAAAAAAAAAAAAAAAAAAAAAE@A@AAAAAAAAAAAAAAAAAAmrQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmt\\AAAAAAAAAAAAAAAAAAAAAAAAAAAu_BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAouB@A@A@A@A@AwcAycAAwcA@A@AAAAAAAAAAysBsaTAAAAAAAAAAsrBAAAAAAAAAAAAAAAAAAAipB@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAA}nB@A@A@A@A@A@AAAAenB{uSAAAAAAAAAA}wV}wVAAAAAAAAAAAAAikBAAA_kB@A@AkvJ@AcxHAAAAAAcjBAAAAAAAAAAmaFAsnAAAAAAAAAAAAAAAAAAqfBAAAAAAAAAAAAAAAAAAAAAAAucBAAAAAAAAybBAAAAAAAAAAAAAAAAAAAAk`BAAAkqUA{_BAAAAAAAAAw~AAAAAAAAAAAAAAAAy|Ay|AAAAAAAAAAAAAAAAAAyzA@A@A@A@A@Au{Lw{L@A@A@A@A@A@A@A@A@AAAAAAkyAAAAAAAAAAAAAAAAAAAAAAyvAcuD@A__C@A@AAAAAAAAAAAAAAAAAAAAa|LAAAAAAAAAAAAAAAAkrA@A@A@AowLowL@AAAAAAAAAAAAAAAAAAAAyoA@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAijA@A@AAAAAAAAAAAAAAshA@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@AoyD@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAAweA@A@A@AAAAAAAAAAqdA@A@AAAedAAAAAAAAAAAAAAAAAAAAAAAAAiaA@A@A@A@AAAAAAAAAAAAAAAAAAaiUAAAAAAAAAozYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAagUagUAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAsyOA}xOAAAAAAAgNiNAAAAAAAAAAAAs`XAAAAAAAAAAAAAAAAAAAAAAAAAe_Hg_HAAAAAAA}S@AshEwpN@A@AAAAAAAcSAAAAcgEAAktDAitDufEAAitDAAAAgtDAAAAAAAAAAAAAAAAAAAAAAActDAAAAAAAAAgtDAAAAAAAAAAAEe|PAC@DA}{PAAAAAAAAA}rDAAAitBAAAAAAAAAAAAAAorBkcUAAAAA}qBcdFAAAAAAAmnPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAuA@AAoAkqPAAAAAA{@skS@AAAs@AAAg@fN@AAAAAAO@A@A@AygO@A@A@A@AAAAjOAAp@v@AAAlApAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaiV@AAAAAAAAAAAAAAAAAAAAAsfVAAAwoMAAAAAweVAAAAAAAAAAAAAAAAAAAAAA}kLAAAAgvKAAAAAAAAAAAAAAAAA`SAAAtSAAAAkdDAwsDAAAAAAAA_dOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwoIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvcAoBxcAAAAAAAAAAAAA_AA}@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAu~Lu~LAAAAAAAAAAdgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA]AAAQ@AyzM@A@AAAAi}A_uB}xPAHAAZAAAAAAAAAwbOAAAAy}KAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmgFAAAAAAAAAAkgKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAkmKAAAAAAAAAAAAAmmJAAAAAAAAAAAAAA}fF}fFAAAAAAAAmoLooLAAAAAAAAAAAgsCAAAAAAAAAApnAAAcYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwiCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAaaIAAAAAAAAAAr_BAAAAAAAAAAAAAAAAAcuYAytHAAAAAAAAA~`AAAAAAAAAAAAAAAAAAAAAAAAqzGjdAAAAAAAneAAAAffAAAAAAAAAAAAbjAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtoAAAAAAAAAAAAAAAAAA`rAAAAAAAAAAAAAAAftAAAAAAAAAAAAAAAAAAApvAAAAAAAAAAAAAAAAAAAAhyAAAAzyAAAAAAAAAAAAAAAAAinFinFAAAAAAAAAAAAAAAA_jKAAAAAAAAAodW~_BAAh`BAAAAAAAAAAAAAAAAAAvbBAAAAAAAouJAAAAAAAAAAAAAAAAAAAAAAAomPAAAAAAAAAAAAAAAAA`YAowBAAAAAAAA`jBAAAAvjBAfkBAAAAAAAAAAAAA|lB|lBAAAAAAAAAAdnBAwfPAnnBAAAloBAAAAAAAAAAAAAAAAAprBAAAAAAAAAxsBA{lPAAAAAAAA|tBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAu|DAq|DAAAAAAAAAAAAAAAAAAAA}wHAAAAAAAAAAAAAAAAAAAAAkeCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAa`NAAAAAeaZAkxVmxVAAAAAAAAAAAAAAAAAAAAAAAAAAAseLAeeLAAceLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAk~Kk~KAAAAAAAmhEq~U@AouWAAAAAelSAAAAAAAAAAAAA_oAclS@AAAAAA{nNAAAAAca@AAAmmA@A@A@A@A@AAAAAAAAAAAAAAAAAAA{jAAAAAAAAAAAAAAAAAAAAAAAA_hAAAAAAAAAAAAAAAAAAAAAAAAAAAAAodAAAAAAAAAAAAAacAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAk~@@Aa|I@A@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAoy@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA|~BAAAAAAAAAAAAAAAAAAAAAAAAAAAyq@AmjEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAe_CAAAAAc_Cc_C{yGAAAAAAAAca@ea@AAAAAAAAAAAAAAAAkdHmdHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsyKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA|pBAAAAAAAAA|qBAgqBAAAnrBAyoQAAAAAAAAAAAAAAAaiTAAAAAAAAAi}@meMAAAAAAAAAm_Em_EAAAAAAA{bNAAAAAAAAAAAAAAAAoJAAAAAAAsbEAAAenRAAAukKAA_dNAwwJAAAAywJweKAAAAAAA}wJAAAAAAAAc|Je|JAAAAAAAAAcjIAohWAuuRozTqzTAsuRuuRAAAAAAegDAAA`a@uk@AAAAAAAAAAAAAAAAAAAAAAAAAAAAqsWAmrSAAAAAAwfMyfMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeSAAAAAdrDh}AA@A@A@A@A@A@A@AAAAAAAAafLAiUAAAAAAAmTAAAAAACCioB@AAAAA}dBAA}dB}dB_jP_jP_jPwsWA}dBcmLAAAAAAAAAlJAAAA_wDktNmcRAAAgkOAAclJAAevLAAmcAy}LAA{yJLAfaEbaE|`EAz`EAAAAAAAAz`EAAAAAAAp`EAr`EAAp`EAAAAAAAAAAn`EAn`EAgdMAAAAAAAAAAAAAAAAAAAAAAAAAAAj`EAh`EAAAAAAA~_EAAq{MAAAAAAl_EAAAAAAAAAAAAAAAt~DAAAAAAAAAAAAAAAAAAAitAAAAAAAAAAAAAAAAAAAA}qAba@@da@A@A@A@A@A@A@A@A@A@AAAaqA@A@Ae_E@Ag{DAAAAAAAA}oA_cG@A@A_lR@AAAAAAAA{nA@A@A@A@A@A@A@A@A@A@A@A@A@AesM@AmrM@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A_eMoeM@A@A@A@AAAAAA{kAmfMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAbSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA{aTAkoDgjQAioDAAAAAAAAAAAAAAAAAopKAAAAAfUjUAAAAAAdVAAAAAAAAk[AAAAAg[AAc[AAAAAAAAAAAAAAAAAAAAAAAAtq@AAwwCAAAAAAAAAAAAAAAAAAAAAAAA`uDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAajMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb~@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA~bAAAAAAAAAAAAAcfGAAAAAAAAAAAAAAAAAAAAAAAAAAAAmIAAAAAAAAAAAAAAAAAAAAAAA}cMAAAAAAAAAAAAAAAA`mAArk@AAAAAjnAAAAznAAAAAAAA~oAlyDojAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjrAAAA_uBAAAAAAAAAAAAAAAAAAjtDAhtDhtDAk|JftDAAdtDAAAAAAAAAAAAAAAAAAAAAA_vPAAAAAAAAyjRACAdtDujRuzRAzrDAAAAAAAh}@AagKAf}@AAAAAAAAh[cqJ`[AAyfIAA`qCAsdBudBAhdDAAAkl@AAkl@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAel@AAAAAAAAAAAA{k@AAAAAAAAAAAAqk@AAAAAAAAAAAAAAAAAAAAA_k@AAAAAAAAAAAAAAAAAAAAAAA}Qwj@AAAActCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlwBjaFAAAAAAAAAAAdsCAAAAAAAAAAAA}yGAczGAAAAupAAAAAAAAAAAAAAAAAAcgPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtfEAcjJAAAAmcOAAAAAAAAAAArhEAagHAAtsDAtNAAAAAIAEm}BAAab@FDAA_fNafNafNydQAAAAAAAAAu@@A@AitK@A@A@A@A@A@A@AymBAA]AAgxQAAAAEAC@k`@DAcuJAAATAZ`@AAAAAAAnAAAAAAAAAAAAAAiwHAAAAAAAAAC@{_@AAAAAAAAyvByvBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAzQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAazIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA_fMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAsoDuoDAAAAAAAAAAAAAAAheCAAAAAA{}IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAweByeBAAAAAAAAAAAAAAAAAAAAAsqDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA_iS_iSAAAAAAAAAAAmkBmkBAAAAAAAAAAAAAAAAAAAAAAAAAxkAAAAjlAAAAAAAtoAAAAAAAxpAdqAAAAAAAAAAAAAAAAAAAAAkoDAAAAAAAAAAAAAAAAAAAAAAAAAAhl@Ahl@AAAAAAAAAAAAAAAAAAAAAAAAdl@Abl@AAvk@AAAlk@AAAAAAAAAAAAAA|j@bdFupBfqBA@A@Ax_BAAAAAAAAAAAA`cHAdcHAAncHAxcHAAAAAAA~~EAzdB|dBzdBqbPzdBAAApeBAAAAAAAAACmzMozM@CD`BAAAAAAAAAAAAAb_CAAb_C`_CuyCAAAAnhEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG@A@A@}qA}qAAunQ@A@Aa|Ic|IAa|I@A@A@A@A@A@A@A@A@A@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAijQ@A@A@AA}rJAAAAAAAAAAAAAAAAAAAAAA{{FAAAAAAAAAAAAAAAAAAAAAAAAg{Ni{NAAAAk_GAAAAAAAAAAAAAAAAAAAAAAg_CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAq|A@A@AAAAAAAAAAAAAAAAAAc|CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwgCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwgAcxI@A@A@AAAAAAAAAAAAAAA{eA@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAAgbA@A@A@A@A@A@A@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwsBAAAAAAAAAAAAAAAAAAAAAAAAAA_v@qbC@A@AAAAAAAgu@AAAAAAqt@@A@A@A@A@A@A@A@A@AAAAAAAAAAAyr@@A@AAAAAAa}BAAAAAAiq@@A@Ar|D@AA}p@@A@A@AAAAAAAAAyo@@A@A@A@A@A@A@A@AAAAAAAAAAAAAAAAAAAAAAAAAAAAA{}CAAy}C}}CwiLAAAAAAAAA_e@@AAAAud@@A@AAmd@@AAAAAAAAAAAAAAAAAAib@@A@A@A@A@A@A@A@A@AAAAma@@}_@}nJ|fFAAArpAAAAA{gEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`xHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAy~Li_MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAd_HoiAf_HA@ArdB@Ass@AAAAAos@AAAAACAAAAAAAAAAAqrAAAAAAAAAAAAAAAAAgA@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@woAAArAAAEAEgcMAAoWBBqvOAAAgvOAevOB@A@A@AA{uO@A@A@A@A@AAA{bMAjhEAAAAAAuc@Aqc@qc@@@A@@A@@AAAAAAAAAAAAAelKelKAAAAAAqbMAacFAAwbFAAsdHAAAAbgDAAuhAAAAAAAAAAAAAAAAAAAAAkfIAAAAAAAAAAAAAAAAAAA|tBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAafDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmpBAmaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`lI`lIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA|_@A@A@A@A@AnjE@AAAAAAAI@A@A@A@ka@JAAAAAxxCAta@AAAAAAAAAAAAAAAhd@nd@zd@AwfIAAAAAAAAAAAAAAAAAj_EAAAAAAAAAelGAAAAAA_qLAAqcGAAAAAAAAAAAspLAAAwUAbrBnWA@A@AAAAAA_jL@A@A@AAAAAAAAAAAAAAk|EAAAAAAAAAAAAAAAAAAAAAAAAAA_JAAkkL@AAAApbEAAAAAAwgEAAAAAAAAAAAAAAAfo@AAAAAAtp@rnFAAAAAA`r@AAAArr@AAAAAAAA|s@AAAAdu@AAAxu@AAAAAveBUxeBAAAAG@A@A@AAPXAAAAAAAAAAwpFAAAAAA}pFAAAAAi{NAAAAAAAAAAAAAAAAAAAAAAAAvvBvvBAqzNAAAAAAAAAAAAAAAAAAAAAAAAl}BAAAAAAAAAAspGAAAAAA@AAAAAKAAAgWAAAmkOAAAZArc@kiJkiJkiJAAAAAfoDjoDAyyKAAAAAvbAAAAAAAAAAAAAngAvgAA@A@AAAAAAAAAAAAAAAAAAAAAAAaw@AAAAAjkBjkBBAAsCuCq{@AqC@A@A@A@AipHAAd{DAAAAAAAAAidAAAAAmA@A@A@A@AAAAAAs@idAAAAAAa@@A@AAAAAM@A@A@A@A@A@AAAZAAAAr@AwbAAAbAAAAAAAAAAAb_EAAfCrC{v@AAAC@~CAAAAAAA}kFgrHAAAAArWAAls@ls@x~GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAuvQAt_JAAAAAAAAAAhvJAAAAAAAAu|CAukKAskKAAAAAAAAAAAAAAawP@A@AwkKAAAskK`M@ukKAehFAAAAAAAAAAAAAAAAAAAAAAA@{OAja@A@AAAAAoV@A@A@AAAAaVAAAAAAAAAA{T@A@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA}HAAAAAAAAAAAAAAAAqHAAAAAAAAAAAAAAAAAAAAAAAAAAsK@AAAAunKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgvAmoHAAAAAAAAAAAAtoIAAzHAAAzHA~mFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdCAnKAAvtHAAAAAAAAAAAAAAAAAAAAAAAAAAAAuvLAAAAAAAAAAAAAAAAAh]AAAAtTAAAAAAAA~UfVAxVAAAAAAAAAAAAAAAAAAAAAAAAAAAn_AAAAAAAAAAAU@A@A@A@A@A@A@A@A@A@arHAAAAAAAAAAAAAAAAAAAAAAAAAA_|OAAAxyBAAAAwqH@A@A@A@A@AAAAAAAAAAAA~`Iy{GAAAAAAAAAAAAutGh_CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApjCAAAAAAAAAAAAAAAAAAAAAAAcPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAtsBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA{gN{gN{gNAAAAAAAAAAAAAmAAAAAAAy@@A@A@A@A@A@A@A@AAAc@@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@f@AAAjAlAA@A`w@@AAAVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfaCAAAAA@A@A@A@A@A@A@A@A@A@AxyG@zyGA@A@A_tF@A@A@A@A@A@A@A@A@A@A@An{@@p{@A@_uGAAroDEtoDA@AAAAAAAAAAAAAAAAAAAAAAAzwHAAAAAAAAAAAAA|iAAAAAAAAAAAAAAAAAAAAAAA`PAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApqDAAAAAAAAAAAAA_vMavMavMAAAAAAAAAAAk}DAAAAAAAAAAmbHAkbHAAAAAAAAAAAAAAAAneAneAAAAAs@s@@A@A@A@A@AAAAAhdAejFvbAA@A@A@A@A@AjdH@ldHrdGAAAAp@AAAAAAAAAAAAAAAAAE@A@AchJAAAAAAAAAAAAAAAAAAAAAwnEAC@sfGA{nEAAAAAAAAAAAAAq`JAAAAAAAAAAAAAAAAAAAAAAAAAAAA`|CAAAAAAAAAAAAAAAAAAAAAAAAy]AAAAAAAAAAAAAAAAAAAAAAAAAAqfEAAAAAAAkUAAg|Gi|GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAjpBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAt{L@v{LA@A@AAAAlwLAAAAAkjAAAAAAAAq@@A@AAAAAAAAAO@A@A@A@A@A@A@i}FAAAAAAj@AAAAAAAAAAAAAAAAAAAvfJAAAAAAAAAAAAAAAAAAE@AfvK@AAAkoJkoJAcqLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApkIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAq\\z}Cz}CAAAAAAAAgjGijGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmpDAAAAAA{oDAAhUAAAAAAAAAAAAAAyd@AAAAAAAAAAAAAAAAAAAAAAAAAAAAmCAAAAAAAAAAriKACC@wiDAAAAA{iDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhmKAAAAv]AAAAAAAAAjCAAAAAAAAAAAAAAA{_@AAAAAAAAAAAAAAAAAAAAbzMAAAAAAAAAAAAAAfvAAAAAAAA{uH{uH}yIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArlAAAAAAA~{IOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA}eDAAAii@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA_@AAukHobKuqNAAAA}bCAA}`AAAAA{jH}jH}jHAAo_A\\AAAAgp@AAA`jIAAAAAAAAAAAAAAA{aBAAAAAAAAAAAAAAAAAAAAAyrF@A@A@AA@AA@AmrFAAAAAAyqF@A@A@A@A@A@AAAAAAAAAAsuFAAAAAAAAA}oF@AAAikK@AAAikK@AguFguF@AAAmoFAkoFcuFckK@A@AakK@AA_kKAAAAAAAAAAAumF@A@A@AAp\\n\\@AAAAAAAAAAAAAtiNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA~eDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAd}DAAAc}JAcmJemJa}Jvd@s~EAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAx_@AAAuwCAAAAAAAAAAAAAAAAAAAAloLzyGAAzgEA`zGxoLAAAAAAAAAAAAAAAr`MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAC@AAC@oGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAiyFAAAAAAAAAAAAAAtmEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAnuMAAAAAAAAAAAAAAAAAAAAAAAAAAAdqDAAAkmEmmEAAAAAAAAAAAAAAAAugCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAurFAAAAAAAAAAAAAAAAAAAAAAAAAvxEAAAA|bOAG@A`gH@vpNAAAAAAA}f@AAAAAAAAAAAAAAAAAAAAAAA@Ax{FAAAgjIAAAAAAAAAAAAAAAAon@AAAAAAAAAAAr|C_nFanF{gIAAAAAAAAAvwJtwJAAAqkBAvwJAAAAAAAAzwJAtzIAAAAAi{Di{DAAAAAcrFcrFAoRAAAobMA{qFAAAAAAAezDezDAAAAh_GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAh~KAAAckAAAAAAAK@A@Ab|J@d|JA@AAAAjDAAA{z@AAk|LAqsIssIAAAAAAAAAAAAAAAAAAAAAAAAA{{LAAAAAAAAAAAAE@A@AAAAAAAA`eLIAAAleLpeLAAAAAAAAAAAAAAAAAAAAAAAArCAAAAyh@AAAAAAvzMAAAAAAAAAAAAAAAAAAAAAAAxyJAAAAAAAAAA_}AAteKAAAAAAAAAAAAcg@AAAAg{AAAAAAAAAAAAfwHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAqsCAAAG@A@A@AAA}hD}hDAegGggGAwj@AAAAAAAAAAAAAtgEAAAAkaFArkKqwAAAAeiCAAc|BAAAAAAywAAAAAoaAAAtbFz`AlR~bFAAAAAAy}EAAAAAAAAAAAAAAAAAAnyKA@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAbgDAiqA@A_]AAAAg^AaqAAAAAAAAAAa|EAAokGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvgOAAAAAAAg@@A@A@A@A@AAzxOAAAAAw`CAAAApyOAZAAAAAAAAAAAd|DAAAAAAAAAqdCAAAAAAAAAAqsDAAAAAAAAAAAzf@AAAAAAA|cOAlyFAAAAAAAAAAAAAAAAAAAh|EyjE{jEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAltQAAAAAAAAAAAAjrQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvh@AlmKAAAAAAAAAAAAAAAAAAAAroKAAAA`g@zeLAAAAAAAAAAAxaBAmrCorCorCAAA@A@A@AAAAAAAAAAAAAA~yIAAAAAAAAAAAAAAAAAAAAAAAAAAAgoFAA~\\Ag~DAAA{}DAAAAAAAAAr]AAAAAC@AAAd^AAAAAAAW@A@An|JAOl|JbjJA@A@A@A@A@P~@AAAAAAAAAAAAtj@AAAAAAAAA`mLAAAl|LAAAAAAAAAAAAAAAAAAAAAAAAtpFAAAAAzpFAAAAAAAAAAA}gA`kI~_NAAAAAAAAAa\\AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAx}IAAAAAAAAAAAAAAAAAAAAAAAvn@AAAAAAAAAq`FAc_HAAAAAAAAAAhqPAAAAAAwvAAAAAtaGtaGknDAAE{mD@A@sIAAAquAAAAAAAAAAAAAAbvLAAysAAAAskDAo|@AAi]fwLAAAAAscBncGzkF|kFA|{P@d|P`gKleMA@A@A@A@A@A@A@A@AAAAAAA}cAAAAscAyaFAAAkcA@AbuJ@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAxcFAAAAAAAAAAAsEAnjNAAAAAAAAAAAAAAAAAAAAAAAAAAAAApIAA{TAAAAAbmGAAAIvfM@xfMA@A@c}AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAzbCpdHAAAlaAl_LAApEAAAAAAAnAAAAAAAAAAAAAAAAAAAAAAA{@@A`|I@b|IAutIAAAAA_@@A@A@A@A@A@A@A@AteS@fdMA@A@A@A@A@AAAAAv}Ir@AAh~IAAAAAAAmeHAavGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA~[AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAw}FAAAAAAAAixCAAAAAAAAAAAAAAAAAAAppGAAAAAAAAAAAAAG@A@A@w@e{@FA@A@A@A|dM~dMA@A@A@AAAAFATAAAAAAAAAAAt@AAAAAAAAAjfMAAAAAAAAAAAAAAAAxTAxbNAAAAAAAAAAAAAAAAftKAAAAAAAAAAAAAAAAAAd{AAAAAAAAAA||AAdkBnwAAAAAAAnkBAAAAAAAAAvwAA~fBAAAwLA`jDziDA@A@A@AAaL@AAAAAAAAAAAAAAAAAAA`p@lr@AAAAAAA~pAAnfEjpDAAUAAAAC@AAAPA@qn@AAAAAAAAAAAAAAAAjrMAAtnEAAE@A@qu@xnEAAbsMAAAAh@zrJ~rJAActFAAAAAAAAAAAAAAAA`|SAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAndOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvoOAAAhfIAAhaAAGAADAA|KbLAAtLAAA_fFA_~AAAAAAAAAAAAAAAAAAAAAAAAAA{LAAuzAAAAAAAAAAAAAAAAAAAAAlkDAM@A@A@A@AzuS@vfPe[AAAAAAAAAAAAAAAAAAAAAAAAAAAAAjpCAAAAAAAAAAAAAAAAA~tSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA@A@AraT@zlPA@sNl|@AAAAAAAAAAAr~@AAAAAAAAAAAAA|sFAAAAAAAAAAAAAfpHAAAAAAa`@AAAAAnlNAArjFzsKAAAAAAAAAAAAApmCAA@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAAAAqc@@AAAAAAAAAAAib@@A@A@AAAAAAAAAAAAAAAAAAAAAA@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A|nJ@pcAAzcAAAAApdA|iIAI@A@A@Ab|B@{bBjrAAAAAid@AAA}c@AAAAmc@@AAAAAAAAAAAAAAAAAqa@hw@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeqCAymBAAAAAAAAAAAAAAAAAAAAAAAAAAA|zMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAvuDAAAo@@A@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhwDAAAAAAAAApsRAbiCAAAAdkOvsAAAAAAAAAAAAnuAAAAAAAtvAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb{@AAAn`CA@A@ArkS@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAnsCAAAAAAAAAAAAAAAAndCAAAAAAAAAAAAA|eMAAAAAAAAAAAAAAAAAAAAAA|bAAAAAAAAAc`BAAAAAAA~_@AAAAAAAAEABhz@AAAAAAAAA`@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAweBweBAa}Fa}FAudCy_EAsdCAAAAAAAAAAAAAAAAmDAAAAAAwC@A@A@AAAAAAAA`b@AAAAAAAAlc@AAAAAhd@AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAnCAAAAjDAvDAAAAAAAAAAAAhc@AAAzc@AAfd@AAq}EAAAAm}EAAAAAAAA@AmnDAAAAqpD@A@AAAgpD@A@A@A@AA@cnDAskFAw@w@AA_`BAAAAAAAAAAAAAAA{VACAAo~AipFAAAAAAAA{iFAAt@AAAAAAAAAAA_oF@AAA@AAA@AAAAAAAAAsnF@AAA~eN~eN~eN@`fNAC@A@AAA@As}AaiFAAanF@AA@AA@As}AAAA|iP|iPyhFAAgaGACm}AAABAAk}AAqhFAAAAAzhDzhDAAAAAAAAAAAAAAAAAAAAAAAk`Am`AwgFAAbzDbzDf{Df{DAAAAAAAAblKblKAAAAAAA_fCA}eCA}eCAAAAAA{eCAAAAtmKtmKAAw|DseCAAgpAAAAAAAAAo}FAAAAAAAAAAAgvBAAAAAAAAAAAAAAAAAAAAAAwuBAAjbHAAsuBAAAAAAAhpRAAAAAAAAcrC@A@A@A@A@A@A@A@A@A@A@A@A@A@A@AjmE@AA}pCAAAAmpC@A@A@A@A@AAA{oCAAuoCAAmoC@A@AA_[BA@A@A@Aa~C@ACa~Ca~CAs}CBBBAA@AA@AAAm[m[@@Am[@AAAyZAAAp~EAAAAAmHoH@AAAeH@AcHkH@@A@A@A@Af|G@h|GA@A@A@A@A@A@A@A@A@AAAA}F@A@A@A@A@A@A@A@A@A@A@AfjG@AnjGA@AviL@AwE@A@A@A@A@A@A@AAe{C@AcE@AboF@joFAroFsDmY|oFA@A@AAgD@AppFAAA{X@A@AAjqFAsWsWAAuB@AlrF@AiB@A@A@AAAAAAAAAAAAAAAAo@q@@@AA@@A{cClrClrC@nrCAA@AA@AueE@A@}s@AAAAAAAAAAliUkpCAAAzhUAAAAAAAAzfUipCAr@AobC@A@A@A@AAAAAAA`BAA`vFAAAAAAAAAAArCAAA`DpuFhDpDpD`uFA`uFA|DfEAhtFbGhHqcClHscCAhHhHAAAAAK@AquC@A@AssAouC@A@AAAA{rA@AAytC@A@A@A@A@A@A@A@A@A@A@AyK@A@A@AwM@AAAsM@A@A@A@AAAAAAicAAgcA@A@AAAAunBAy}B@A@AAAAAg}B@A@A@A@AAAAlzMq|BAAAAAa|BxoQ@jcUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmtAAob@ob@A_dEAAAAArxCAAAAAAAAnsDAAAAAAAAAAAAAAAAAAAAAAArzAAAAAAAAAAAAAAAAAAAAAAAACAA_gCAA|}AAAAAAAAAAAAAAAAAAAAAAA_C@AA@AAYkCkC@@@AA@@@AAY@@@AAY@@ACAWYYB@AAcA}BAAUUsAwB@@@AAU@@@AAAUWqAqrD@AAA@}eA}eAAq@@AA}@AAe@e@Z@AAVV@VVVAAk@k@cB@@@AAT@@{qDVV@c@AkeAkeAkeA@@@A@@@@AAw@@@@@AA@@AA@As@@AA@AA@AAA@Ao@s@_Aw|BAs@udAj@bAd@A@A@AjA@AA@@b@b@b@q@fAj@AA@AA@AAAAa@AAFAAxAArA@pAAv@t@AAKK@@@AepE@@@A@@Ap@@@A@@{oEAkpEdAdAp@tMJAvMAArBrBAzB@bCbAAbAAAAAAAAAAvZAAC@AAAy`Cf[p[l[ANAAAAAAAAAAAAAAAAAAAAAAAAAAAAaFAAaFAQQAvWvWA@@AAAEE@@A@@sjEHHAAAAAAAAAAbTgjE`YAAAAAAAAAAAAA_CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAApnSpnSAAAAAAAAAAAAAeAAAAx~LA@A@A@A@A@A@A@AAAAAA@AAAAAA~BAAAAAAAAnAAAAAAAAnBAAAecEAAAAAAAAAAAfyFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArrFAAAAAAAAAAAAAAAAAAAAmyA@AAA@A~mF@rkK`nFAuxAuxA@A@A@A@AAAAAqxDAAAAAowA@AevD@A@A@AtkK@vkKAawAtkKivDivDxyKtkKAAAAAA}uA@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@A@AxjE@AAAAAetAAAA{sA@AAejCAssAssAAviLAAAnjLAAAAAAAAAAxbMAoqAoqAAAAAAblSAAAAAAAAAAblSAv}EAAAAnbM`rF`rFzqFxqFAAkIAm`BAxbBAAAAAAAAAAAAAhaFAbnRAAAfkLjcRpkDAAAAAAAAAAAxmDAAAAAhnDAAAA|pL|pLAAAA`gPA`kVAAAAAAAAAAecAAor@AAAAAAAAAAoaDA}`Dlb@lb@AAAAAi`DAAx}DAAd~DAAAAAAAA~{EAAAAAAAAAArnKAAAAAAAAAwcBAAAfxCAAAAAAAAAAAAAAAAAAAAAaxA@A@A@A@A@A@A@A@Af{N@AAAAcwA@Aj`A@l`AA@AAwvAAAAhIhIAzjHzjH@AArkHrkHtkHA@A@A@A@A@AruR@tuRAAAAmcAmcAucA@@AAqcA@AecAocA@@A}bAacAAAA|s@gtAgtAvuHAxuHAAAAAAAA_zAAAAAAAAAAub@AAAAAAAAAAAAkb@AAib@teVAAAAApfVAAAAAAAAAAAAgb@AAAAAAA|hVAAAAvmBAAAAAAAAAAAAAAAAAAAAAAAAl`JAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAmtDAAAAAAACAAgtDAAAAAAAAAAAAAAAAAAAA_tDAA_tDAAAAAAAAysDAAAAAAAAAAAAAAAAAAAisDAAAAAAAAAAAAAA|kR`hJAAAAAAAAAAAAAAAAAAAAAAA``BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAdpAqlDAAAAA_EAAA{DAAAAAAAAAAAAAAAAAAAAAAAAeDAAAAAAAAAAAAAAAAAAAAAcDAs[AAAAAA{CAAAAe[AAyCyCBAA@AAAwCAAAAAsCAAAAAAAmCAAAAAAAgCA{hAAAAAAAAAAAAaCAAAAAAAAAw^qw@AAAAAwBteBteBAAAAAAAAAmBytC@A}gD@AAAAAAfcA|DxDAAvDAAAAAAAAAAAAAAAAAAA`D|CxCxCAAAAAAArCy~CpCfCAAAAAAbCAAA~BtBtBAAAAl~AAAAAmpCABA@A@Ad`Br}Ar}AAAAAAAAp}AgjCj}A}nCj}AA@A@A@A@A@AdgG@fgGAAinCAAAAAAAAAAAAAAAAAAksB@AA@AapA@A@A@A@A@A@A@A@A@AAszC@@AA{`B_gBszC@AA}fB@AAuAwA@AwUwUejBglB@@A_Y@@A@@AmiB{yC_zC@@AkU}yCAcReReRAyDAAAwD@AAA@AAghBAAAA{Q{QAyQmgBAAAAAAAAiaCkaCkaCkaCceCAsbCqeCA_eCaeC@AAmcCAAAAAydCAAAAjrSAAAAAAAAA}_CAA{_CAAvAAACCCAAxAAAAACAAehBehB}iBajBajB@@AAAyiB@@AAA@AAA@AAsUwU{hBcjB@@AA@AAkUoUqhB@AAwhBwhB@AqhB@AcUcUwhBAuQ@AAAA@A@A@A@A@A@A@AAAAAAomBAC@DAA_ZAAAAAAAAAAAAAAAAhDAkzA@A@A@AvD@@AActCAA{vCBAABBA}yABrdAAvdAvdAAAAAAAAAAAAAAAAAAAAAAAAAAaaAAAAAAApsAqv@AAAAAAAAhoJhoJ`c@AzyIA|b@AApb@fb@AAAAAAAAAAAAAAAAAAAAAAAAAhb@_v@AAAAA_v@AAAAAAAAAAAbqCAAAAAAAAAAAAAAAAAn`FAAAAAAAAAAAAp`XAAAAAAAAAAAAAAAAAAAAAlkGAAAAAAAAAAAdoFAAAAAAAjtAAAAAAAA_P_PAAAAcrCsrCAAirC@AyOsrCAwO_rCAAAAsOsOAAsOBBAqO@AqOAAAAAAAAAAAAAAAAAAAAAAvjRvjRrjRAh~WAAAAAAAAAAAAvaFAAnwQAAAAAxtBA|Zd[jVAA@A@AAAAAAAA}I_JA}I}I_Jo~AAmHAa|AAAAQ@A@qlAAcuAguAguA`R`RkuAvQAAAAuD{`BAAAAAAAAAA@AW@A@AAAK@AArvLAcaBAPAAAAAAAAA}gC@A@A@A@AvBAA}rAvQAAAesAqtA@AAcsAcsAesAesA@AAktA@@AmsAwsA@@AqtA@@@AAbB@@AAAjU@@AAlUfB@orAzUAA`VocCAAyu@yu@{u@o{@s{@@@AA@AAo{@@AA@AA@AAyu@@AA@AAi{@tdCAuz@xdC@A@@AcwB@@@A@ABBA@@A}h@qwB@AAuvBAsvBi{BAg{Bg{BBB@Ao{Bo{BB@A@@AA}zBg{Bk{B@@@A{|B@@A}{B@A{s@yuB@A}{B}{B@AAkzBAekAi|BA_kAczBczBe|B@@AyjAA{D_wAAAAAAA`E|TbUAAAAooAooAaqAjU@@@@AAmrA@@@AArUnU@@@AAepA@AAzUvU@AAorA@AA@AcoA~X@yoAAAAAAAbvBAA~xKAAAAAAAAAAAAAeiAmz@AAAAAAAAAAAfGjHesAesAAAmpAirAurAurAAAAcrAmrA@AirAqrA_uA@A@A[@@AAWAA_rABAAAA}qAB@AACCEAKAA}pAAGG{pA{pA@A{iAypAaqA@@NAActATTA}sAAAAAAA|I|IAysA|I|IA{dA{dAAAAAAAAAAwqAAAAAAAAAAAAAKAAAAxD}uBzDA@AAAAAs`AAAAAAAAAA|Y`P|OzOzOxOxOrOrOAuaCpOAAAeaCAAAAAAnOAAAAAAAAAAAC}BAu_Aw_AB@AwBAAAAAAAAAAAAAAAAAAAAAAAAAAAmQ@AABAAAeB@A@A}A{PAAAmsB@A@AAAaP@A{@@@A@AAAasBA}rBAAAAAAAAAgNAA`oBvB|BA@A@A@A@A@A@AAA{{@@AAc{@c{@eqBAeNAeNeNeNACBBAcNs{@AsqBAAAAAAA|AAAmpBfB{MAc@kiB@@A@@AA@@A[@A@A@A|bAAQA`cAAAhcAhcA@lcAAAA@AAsPnzTnzT@pzTHkPkPPAZ@aPzeCAzeCAAxeCAveCAAl~Ul~UlqAlqAnuO_v@`vOAAtvOev@AAAAAAAAAAAAAAAAAAAAAApsApsAvsAtsAAbtAAAl`HAAAAxaTAA{`B@A}_Bs`B_aB@A}~A}~A}~A__Bu`B~vA@@@@k~Aw~As`Bs`BbwAnwAAm~A@Aq}A@AAi}AAk`BAjxAxgIvxAAAAhyAAAAAAdjIAAAAAi_@AAAAAAAAAAAAAAAAA`vEAy\\@A@AAAm\\@AAAAAAAAAAAAAAA@A@A@A@A@A@A@AxmQ@AxnQAAf{NAAAAAAAAAAAAAAAAAAAAAAAAAAoaBAAmaBAAAAikBAArw@|s@AAAAAAAAAAAAAAAAAAAAAAAAm@m@AAAAAAAAAAAAAAAAAAbbCxcCxcCAz@AAAAAu`AAAA|wQAA||BAAr}Bz}BAAAAA@AAA@AAim@im@ebB@@AA@@A_bB_bB@AcbB@@Agm@{aB@@AA}aB@AA{l@@AAtOtO@A}k@sbBzOhN@@@bNAAfP@AAibB@@AA@@AA@AA@AAzPzP@dQAAAAAAAAAAAAAAzpNApcCrcCA@AbmJ@dmJA@A@AAAAAAAAAAAA|nCAroCxoCA`pCAAAzpCl_JAAAAAAAheZ|OAAAAAttAttAAxtArPi{@huAzaKAAAAtvAxvAAtsQAAAAAAAAAAAmM@A@A@A@A@A@A@A@A@A@A@A@A@A@AAAAAAAA@AAmiBAqA@A@A@AA@AA@AA@AA@AA@AA@AA@AA@AA@AAAu@As@AAk@m@AAAAAAA[@AA@AA@AA@AA@AA@AA@AC@AlxVjxV@lxVApsI@rsIAA@{HA^A@Aj@@p@v@agBtAAAAAl}BbkCnv@AAAAAAAAAAAAAAAAAApv@AA`v@AAAAAAvzYhzYAA`xYAAAAAAAAAAArhAAoO_rA_rAAkOmOA{IkPAAAAAAAAAAAAAAAAAAAAAvkOAAAAAAAAtcBAAAAAAAt}FAAAAAAAo_BAAAm_BAm_BAdgCAA|eFAAAAAAAAzfCx`CAAAAw{AAp}CAAAt}CA`~CAg{AvNEAf}JAAAAAAfkKAbkK|tC|jK`{Cf{CAAAAAAAAAAAAAnLAAztCruChIAAA`qLAAAA`_HAAAjnDAAAAA|p[AAbnDAh\\Ar\\AAA`tFAAAAAAAAAAAAAAAAf_@AAAjpDAxIAqhAAAiDkDmEAAAAeD@AA@A_DAAAAAAA_gAxs@xs@@AAkCAiCAeCeCgCAcCwD@AaCwDxu@@}BAxu@A@AaZcZagAagAAAyY{Yab@AAwYAAuYzu@AAA@AC_hA@AmD@AA@AAAACCaY@A@AAA{X{Xua@@@ACCCCBBAB@@AACib@ob@{fA@@AAcgA@AAAkA@ACma@AkXkXB@AAyfA@A{C{CA}@}@@@A@@AAA}eA@AAAm@gfAAAcWbpGA@A@AAAAgb@dpAAAAAAAAAAAAAAAzoAAAAAAAn@AAv@t@AAbAAA@AAuApA@A@AAbB~BdCbCAAs@fCfCAAAlCAsbAAAA~CzCebAhD}aAjOa@lOAA@AA[AAWAAv_Ev_EA@A@A@A@A@A@A@AA@{s@tz@AZ@nElElEtDr@A@AAp{@p{@p{@AAl{@jDAAAnAxCAuaAAAAAAAAAAAAAAAAAAAAAAAAAAA~uGAAAAAAAoL@AA~uM~uM@AAACAAA_LAyMAAwK@A@Ajz@AAAAAAAAAAAAAAAAAAA|hS|hSAAAAAAxgNxgNAAAAAsnAAAAAAAAACAAAAmnAAAAAAAAAAAAAAAAAAAAAAAAAAyKAAAAAAAAAAAAAAqKAAAAAAAAAAAAAAkKAAAAAACAAaKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`gP`v@~u@AAAAAdmQAdv@AAAAAAAAA|tCAAnlAAAiR@A@A@AjzA@|yAA}x@@@A@@A@@A@@A@@A{x@@@Agy@@@@Asx@@@AaQ@AAUh{@`l@@@Sp_AAAAAAAAAAY@AA@AAAP@AAz{@vl@vl@R@Cx{@t{@VA~l@~l@dm@A@AACBAus@AAz`A|`ApK|KAhcNzSAAAAA}KAAAAAAmL@AAAeLeLgLgLAAAAAAAAAAzdAAAeLzdAAmCAoL|jA~dABAA~jA@@AbkAAhkAAfTAAAdNAAAbiAAAAAAAAArMAAAAAAArKAAAAAAAnKfKAAAA~JAAnV~fBA`WAriAAAAAuHwl@@AAAviA@AiIiIgm@@AAiHiHAhXpXpXAyGAil@AsGAkH}HrYxYvYAAgGgGzY@@AAAA}G`Z`Z`Z`Z@@@bZAgHAA}FjCjCol@AAAOrgB@AAe@@@AAAAO@AAMbuA@AA~qANGbhBJPPreBzrAnoAnoAAu@@AO|rA@@bsAi@dsAdsAAKAAA`sAOOjiBAA@AGfsA@JJHIFMdpA[v@nsAnsAXXdjBAA{n@AA@AAAAAAAAAvpAAoAhgBp@h@Zt@APAd@jhBjhBfhBdCAAAAAAAi@s@AAAsA@Ac@c@c@e@@AAAGGAAAe@WAAAAAS_@AzhBhrAAOO@AzhBzhBH@AniBAnrA@AHHb@^^^Sh@d@AviB~iBjoAp@@LM]r@r@BAA`CPjsALA@A@A@AAAnpAAIlpAAAUUlAHKxpAJAAAVdBFlqAjqAA@A@AM@@AAKMfrA@AZZ@AjrA@`rA|qAAIY@AGUUJ@@rrAd|AvrAtrAJEprAHHBAAAzrAzrAbsAVf@AvrAtrAAAAtqAme@jKlK`Gza@AA]`b@AAAq@q@nG@@AAfLdLpG@@k@k@fLAAqc@qc@ta@ta@@WAA]@AA`sAja@@AlHAXAA`HZZU~Lhb@VdHhHAp~ApsAtM\\hIdIdIftAxsAbAn@Emc@VAEEjMzHX`IBrrDxqDAAA~mBfb@jsBgi@AAAAAgl@AAA|PAAAAAAxlB}e@AAAAAAAAAAAhbAzaAAAAl{@AlhWAzqCraBAAA]AAAAAAAAAAAAAAGAq@DAAAZAAA`aBAAAAAAAAAjt\\AA|@AAAAAAAAn}EAAj}EAAAAAAA~|\\AAAA@@A@A@A_BBBAAqBAwBwBAAAAA_B@AAmAAUUuABAEE_ABBA}@BAAcAAAMAw@AAAAl@l@AAaAAAw@AAAAJu@AAAAAAAA`uYAAAAAAAx@dAv@j@IAAAAAAAAAK|A|AzAzAAACKHHJJAjBjBHAAAAIAAnBlB^AtBAduVAAAAAl`DAl`DAl`DA|cEAAKLAAAHQAAAAAANAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA|{OAAAAAAAAAAAAAAAAAAAAAAAAu@AAAnsWAC``Cx_CAAhaCoAjaCAAAAg@jaC@Ac@g@i@iAaBaB@@A@@A[]g@g@AAAAuAgBAAKe@oAAe@BAAe@BAk@HJAAAAAaAZAy@{@{@\\AAb@b@b@@u@h@lbCAd@d@AAuAAAUYAMAAM@AAAIKoAnbC@@AAd@d@@d@d@HAC_Ap@HPAAbAbAXjAAADAAAAx@t@AxBrA|@Z`A`Ap@Gz@AdBP@zAF@AAjAA`eC~dCzdCAhArAheCb@zs@A~iFAApkFAAtiFAA~hFvhFAvsWvsWwCAAAnhFAAAAAAAAAAAAAAAAAAAAAAAAAAiAiAAAAAAAOOAAAWo@o@gAAAAAAAAAAAACCCAAAAAACfvDfvDj~Ah~AAAAAAAj~Aj~Aj~Aj~Aj~Aj~Aj~AKh~ALJAATx~Ax~ACTWs@~~AA]u@[j@AAAA[y@y@AAA[A[qXsXsXAAAAAl@AAATAAAAACWWg@g@}XAAAoXj@AA}X^k@k@AAAAAAAAAAAAIIfAAAAA[fAfAXi@l@Ei@bAbAbAbA`@FZZBv`Bv`Bv@r@pA`@JZ{VAr@AARAAAfAf@oV~@b@AAAfnCjnCnrTAxmFsRpoCvnFAAAAbqFAAjpFAAArtCAAAAAAAo@AAAAAAAAAAcE~tBAAAAAAAA}CAAAAAAAAAAAbvBAAAAjvBArvBvvBU~|FAAAAAAAOAAAAAj@eCnwBnwBpmApmApmAtwBAAAAAAAA|hBAEE@AAAzlDniBrjEAAAAAAAA~rIAAAAAAAAAA|bBjaBAAAAAA`qEAAAAAA`rEhpEfzBAAAApzBAAAAxzBxzBb{BnfA~B~B~B~BfCArn@l{Bl{BnaAHHl{BBlaAAlaAbE`{BbrAAARAAc@AA`gA`gAw@AAAAx{B[zo@Atl@fl@rc@rc@zk@Uf|BAAv|Bp@~eAfdAKAll@rl@OvfApm@JCzm@BAxfA@hgAjc@f_CxgAAAAA`xB~aBdt@C|aB`t@GAtrBjt@bt@A@A@A|aB@ft@AGL@zpBnqBpt@~t@nbBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAArvQAAroEzyCzn@SjzC~yCACQ~sC~sC`zCbtCBpzCMpcCA@AA@AAjf@P@LBby@hy@AAAAAAAAAAAAAAAAAfkBAdkBAAAAAdi@AtlAAAAAAfgDAAAAAAAArgCAAAAAhtDAAAAAAAAAAAdtDA|sDAAAxsDAAAtsDAr}FAAAAdl@ApRnWAAAAAAAAAAAAdrC|qCAvqCAAtaClrCAJbzFn{AAAAAAAAAAAAAAAAAAAApXzVrXAAlV@SAOQlXnVAAGACMvW@DzXNLRPJAj_Bj_BAAAAAAAAAAAAAjiBAAhiBphBAh|LAAAAAAAAAAAAAAAAz{LAAAnnAAAroEAbeE","ec":"00000000000000000000000000000000000000002002000000000000000000000000000000000000022000000000000000000000000000000030000000000000000000000000000000000000020000000000000000000000003000000000000000000000000000000000000020000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000022000000000000000000000000000000000000000000000000000000000000000000000000000000220000000000330000000000000000000000100100000000000000000000000000000000000002000000000000000000000002000000000000000000000000000000000303000000000200000000000000011000000000000000000000000000022000000000000000000000000000000000000000000000000000000000000000000000000020000000000000000000000022000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000030303030303030330303030303030303303303303303303303303303303303303303303303303303303303303303303303303303303303303303300000003030030330000000000000000000020200000000000000000000030000000000000000000000000110000000000220000000000000003000022000000000000000000000000000000030000000000000000000002200020200000000000003000000000000003300000000000000200000000000000000000000000000000000000000000000000000000000000000000000000000000000200000002000000000000000000000000200000000000000000000000000000000000000000000000000330000000000000000000003000200000300000000000000000000002000020000000000000000000000000000000000000200000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000020200000000000000000000000000000022000000000000000000000000000000000000000000000000000000000000000000000000000000000200000000020000000000000020000200000000000000000000000000000000000001000000000020000000000000000000000000000000000000002000000000000020000000000011011000000002200000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000200000000000000000000000000003010000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000110000000000000000200000000033000000000000000000000000000002000000000000000000000002000000000000000000000000000000000000000000000000033000000000020200000000000000000000000000000000020200000000000000000000000000000000000000000000000000101000000000000000000002000000000000000000000000000000000000000000000000000002000003033000000000000000000000000000202002000000000000000000000000000000000002200000001330300000300000000000300300000002000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000101000000000000000000000000000000000000000000000002200000000000000000000000000220000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000000000000000000000000000002000000000000000303000000000000000300000000022000000000110000000200000000000000000000000010003000200202000022000000020000000022000000000203033303300000010000000000000000000000000000000003030000002200000000000000000000000000000000000000000000000000000000000000000000200000000020000000010000000000333330020000000000000012300020020020002002000000000000000000000000000000000000000002020000000000000000000000000000000000000000200000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000100100000000020000300000000000000000000000000000000000020020000000000000000000000000000000000000000002200000000000000200000000000000000000000000000000000000000000000000000000000000303301000000000000000002000000200000000000000020000000000000000000000000000000001001000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000002000000000000000000000000200000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000003002020000000000000000000000000030000000330300330000000002020000000000020002000011000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000000000000000000000000000202000010000000000000000030000000000000000000000000000000202000030000000000020200000000000011000010033330000000000000020000000000000010000030000200002020003000000000000000000000000200000000000000000000130000000000000000000000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000220000000000000000000000200000000000000000000000000000110000000000000000000002000000000000000000000000000000003300000000000110000000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000002020000000000000003030000000000000003300000000000000000000002000001111111111111111111111111111111111111111111111131331312213313131313131313131311111111111111111111111111111133131311211111111111111111111112111111111111111111111111331111211111111111111111121212111111111111111111111111111111111111111111111111111111111111111111111111111121111111111111111111111111111121111111111111111111111111111111111111111111111111111112111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111211111111111111111111111111121111111111111111111111111111111111111111111111111111111121111111111111111111111111111111111111111111111111111111111111111111111111112113231111111111111111111111111111111111111111111111111111111111111111112111111111211111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111133111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111113113131133111313331313113313131313111311111111113333133133111111111111133111111312112112111111111111111111111111111121111111111111111111111111111111111111111111111111111111111111111111111111111111111121111111111111111111111111111111211111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111211111111111111111111111111121111111111111111111111111112111111313213131313131311111131313111111331313111111111111112111111111111111111111111111113311111111111211111111111111111111111111111121111111111111111111111111111111111111111111111313131313213131321313131113131313131313131313131313111111111111111111111111111111111112111111111111311111113111111333111111313111111111111111111111111111111111111111111111112111111111121211111111112111111111111211111111111111111122111111111111111111111111111111111121211111111111111111121111111111111221111111111111111111111111111111111111111311111111111111111111121313111111111111113313131133133121111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111113111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111112211111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111131111111111111111111111111111111111111111111111111111111111111111112222222222222222222222222222222222222222222222222222223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222333222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222333222222222222222222222232322222222222222222222222222222222222222222222222222222222222222222222222222222222222322222222222222222222222222222222222222222322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223323222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222323222232323322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222233322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222333222222222222333222222222222222222222222222222222222222222222222223323232332332322222233232323232322222222323232323233332333323333233322232333323233223222222222223323232323322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223233323222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222322222222222222222222222222222222222222222222222222222222222222222222222222222233222222222222222222222222222222222222222222222222222222222222222222232222222222222222222222222222222222222222222222222222222222222222222222222223222222222222222222222222222223332222222222222222222222222222222223322222332222232322222223322222222222222222222222222222222222222222222222222222222222222222222222323322222222222222222222222323222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223323322222222222222222222322222222222222222222222222222222223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222232222222222222222222222222222222222222222223322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222233322222222222222222222222222222222222222222222222222322223222322222222222222222222222222222222232222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222323222222222222222222222222322232222222222222222222222222222322222222222222222222222222222222222222222222222223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223232222222222222222222222222222222222222222232222222222323222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223222222223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223223222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222323222222222222222222222222222232222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222232222222222222222222222222222222222222222222222222222222222222222232322222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223222222222222222222222222222222222222222222222222222222222222222223323323323222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222223222233333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333","ev":"ws@ACixAww@Ao}BAAa|@AA","mPerUnit":33321158.58692645,"bbox":[-84.55,33.62,-84.2,33.9]};

return {GRAPH};})();
const graph=(()=>{
/* PERSPECTIVAL GROUND — the operative topology.

   There is one geometry and many topologies. This module holds the geometry:
   every node, every edge, every real junction of the real city, plus whatever
   the players have since drawn into it. It never decides what is passable.
   That is the being's job (see beings.js), and it is the whole game.

   An edge is not a road. It is a piece of ground with properties — a class, a
   length, a grade, a width, a pitch relative to the rest of this city, whether
   it bridges water. Ask CAR and it is a road. Ask RAIN and it is a channel
   with a fall. Ask WHEELCHAIR and it may be a wall. */

const { GRAPH }=graph_data;
const { distToSeg, metres, units, M_PER_UNIT }=geo;

/* ---------- ASCII varint, the inverse of the compiler's ---------- */
function dec(str) {
  const out = [];
  let i = 0;
  const n = str.length;
  while (i < n) {
    let sh = 0, r = 0, b;
    do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20 && i < n);
    out.push((r & 1) ? ~(r >> 1) : (r >> 1));
  }
  return out;
}
function undelta(list, scale) {
  const out = new Float64Array(list.length);
  let acc = 0;
  for (let i = 0; i < list.length; i++) { acc += list[i]; out[i] = acc / scale; }
  return out;
}

/* ---------- edge classes ---------- */
/* The four the city came with, then the two the players make. */
const CLS_MOTORWAY = 0, CLS_PRIMARY = 1, CLS_SECONDARY = 2, CLS_RAIL = 3;
const CLS_MARK = 4;   /* something a player drew */
const CLS_GHOST = 5;  /* a desire line that enough traffic has hardened */
const CLS_NAME = ["motorway", "primary", "secondary", "rail", "mark", "ghost"];

/* ---------- the graph ---------- */
const G = {
  n: 0,
  nx: null, ny: null, nh: null,   /* node mercator x, y, height in metres */
  adj: null,                      /* node -> [edge index, ...] */

  /* edges, struct-of-arrays so the render loop can stay cheap */
  ea: [], eb: [], ec: [], elen: [], egrade: [], epitch: [], ecul: [],
  ewidth: [],   /* metres; how much room the ground gives you */
  ecurb: [],    /* 0..1; how hard the edge is to get onto from beside it */
  euse: [],     /* traversals, all beings, ever — this is what makes ghosts */
  emark: [],    /* the mark object, for edges a player drew */
  e: 0,
};

let built = false;

function loadGraph() {
  if (built) return G;
  built = true;

  const nx = undelta(dec(GRAPH.nx), GRAPH.nq);
  const ny = undelta(dec(GRAPH.ny), GRAPH.nq);
  const nh = undelta(dec(GRAPH.nh), 2);
  G.n = GRAPH.n;
  /* room to grow: players will add nodes all game */
  G.nx = Array.from(nx); G.ny = Array.from(ny); G.nh = Array.from(nh);

  const ea = dec(GRAPH.ea), eb = dec(GRAPH.eb);
  let a = 0;
  const culv = new Set();
  {
    let acc = 0;
    for (const d of dec(GRAPH.ev)) { acc += d; culv.add(acc); }
  }

  G.adj = Array.from({ length: G.n }, () => []);
  for (let i = 0; i < GRAPH.e; i++) {
    a += ea[i];
    const b = a + eb[i];
    const cls = GRAPH.ec.charCodeAt(i) - 48;
    pushEdge(a, b, cls, culv.has(i) ? 1 : 0, null);
  }

  derivePitch();
  buildIndex();
  return G;
}

/* Width and curb are not in OSM at this scale, so they come from what the
   class of ground actually is. A motorway is wide and its edge is a barrier;
   a drawn line is as wide as the hand that drew it. */
const CLS_WIDTH = [14, 10, 7, 4, 1.6, 2.4];
const CLS_CURB = [1.0, 0.75, 0.45, 0.9, 0.0, 0.1];

function pushEdge(a, b, cls, culvert, mark) {
  const i = G.e++;
  G.ea.push(a); G.eb.push(b); G.ec.push(cls);
  const dx = G.nx[b] - G.nx[a], dy = G.ny[b] - G.ny[a];
  const len = metres(Math.hypot(dx, dy));
  G.elen.push(len);
  const g = len > 12 ? ((G.nh[b] - G.nh[a]) / len) * 100 : 0;
  G.egrade.push(Math.max(-18, Math.min(18, g)));
  G.epitch.push(0);
  G.ecul.push(culvert);
  G.ewidth.push(mark ? mark.width : CLS_WIDTH[cls]);
  G.ecurb.push(CLS_CURB[cls]);
  G.euse.push(0);
  G.emark.push(mark || null);
  G.adj[a].push(i); G.adj[b].push(i);
  return i;
}

/* How steep is this, for here? The real creeks are sparse, so absolute grade
   is gentle everywhere; what a traveller actually reads is whether this is
   among the steep ground of this city. That is a rank, and it is honest. */
function derivePitch() {
  const abs = G.egrade.map(Math.abs).sort((p, q) => p - q);
  for (let i = 0; i < G.e; i++) {
    const v = Math.abs(G.egrade[i]);
    let lo = 0, hi = abs.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (abs[mid] < v) lo = mid + 1; else hi = mid; }
    G.epitch[i] = lo / abs.length;
  }
}

/* ---------- adding ground ----------
   When a player draws, the drawing becomes ground. Not a decoration on the
   ground — ground, with the same rights as the interstate beside it. */
function addNode(x, y, h) {
  const i = G.n++;
  G.nx.push(x); G.ny.push(y);
  G.nh.push(h != null ? h : heightAt(x, y));
  G.adj.push([]);
  return i;
}

/* Height between the surveyed nodes: whatever the nearest known ground says. */
function heightAt(x, y) {
  const near = nearestNode(x, y, units(400));
  return near >= 0 ? G.nh[near] : 30;
}

/* Lay a polyline into the graph as real, traversable ground.
   Returns the edge indices it became. */
function addWay(pts, cls, mark) {
  const out = [];
  if (pts.length < 4) return out;
  const ends = [];
  let prev = snapOrAdd(pts[0], pts[1]);
  ends.push(prev);
  for (let i = 2; i + 1 < pts.length; i += 2) {
    const cur = snapOrAdd(pts[i], pts[i + 1]);
    if (cur === prev) continue;
    const e = pushEdge(prev, cur, cls, 0, mark || null);
    gradeBuilt(e);
    indexEdge(e);
    out.push(e);
    prev = cur;
  }
  ends.push(prev);

  /* TIE IT IN.

     A line that touches nothing is not infrastructure, it is a doodle. Welding
     only where a vertex happens to land within a few metres of an existing
     node leaves a way stranded exactly when it matters most — drawn out of a
     body that is stuck precisely because there is no ground near it. So both
     ends reach for the nearest real ground and, if it is within a walk, run a
     short connector out to meet it. */
  for (const end of ends) {
    const near = nearestNodeOther(G.nx[end], G.ny[end], units(REACH), ends);
    if (near < 0) continue;
    const d = metres(Math.hypot(G.nx[near] - G.nx[end], G.ny[near] - G.ny[end]));
    if (d < 1) continue;
    const e = pushEdge(end, near, cls, 0, mark || null);
    gradeBuilt(e);
    indexEdge(e);
    out.push(e);
  }
  return out;
}

/* how far a drawn way will reach to find ground to join */
const REACH = 260;

/* A built way is built: somebody laid it, so it is graded, and it is not read
   against the ranked steepness of ground that simply happened. This is why a
   ramp you draw is a ramp and not another hill. */
function gradeBuilt(e) {
  G.egrade[e] = Math.max(-4, Math.min(4, G.egrade[e]));
  G.epitch[e] = 0.2;
}

/* nearest node that is not part of the way we just laid */
function nearestNodeOther(x, y, tol, exclude) {
  const R = Math.max(1, Math.ceil(tol / CELL));
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  let best = -1, bd = tol;
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const b = nodeCells.get(ckey(cx + dx, cy + dy));
    if (!b) continue;
    for (const i of b) {
      if (exclude.includes(i)) continue;
      const d = Math.hypot(G.nx[i] - x, G.ny[i] - y);
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}
let pitchTable = null;
function pitchOf(v) {
  if (!pitchTable) pitchTable = G.egrade.map(Math.abs).sort((p, q) => p - q);
  let lo = 0, hi = pitchTable.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (pitchTable[mid] < v) lo = mid + 1; else hi = mid; }
  return lo / pitchTable.length;
}

/* A drawn line that ends near existing ground joins it. This is why what you
   draw becomes infrastructure and not graffiti. */
const JOIN = units(45);
function snapOrAdd(x, y) {
  const n = nearestNode(x, y, JOIN);
  if (n >= 0) return n;
  const i = addNode(x, y);
  indexNode(i);
  return i;
}

/* ---------- spatial index ---------- */
const CELL = 1 / Math.pow(2, 16);
const nodeCells = new Map();
const edgeCells = new Map();
const ckey = (cx, cy) => cx * 2097152 + cy;

function indexNode(i) {
  const k = ckey(Math.floor(G.nx[i] / CELL), Math.floor(G.ny[i] / CELL));
  let b = nodeCells.get(k);
  if (!b) nodeCells.set(k, b = []);
  b.push(i);
}
function indexEdge(i) {
  const a = G.ea[i], b = G.eb[i];
  const cx0 = Math.floor(Math.min(G.nx[a], G.nx[b]) / CELL), cx1 = Math.floor(Math.max(G.nx[a], G.nx[b]) / CELL);
  const cy0 = Math.floor(Math.min(G.ny[a], G.ny[b]) / CELL), cy1 = Math.floor(Math.max(G.ny[a], G.ny[b]) / CELL);
  for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
    const k = ckey(cx, cy);
    let bb = edgeCells.get(k);
    if (!bb) edgeCells.set(k, bb = []);
    bb.push(i);
  }
}
function buildIndex() {
  for (let i = 0; i < G.n; i++) indexNode(i);
  for (let i = 0; i < G.e; i++) indexEdge(i);
}

/* Which pieces of ground are on screen right now.
   The render loop must never walk the whole city to find out what it can see;
   it asks here and gets back only what falls in the box. Edges straddle cells,
   so a generation stamp does the de-duplicating without allocating a Set. */
let vpStamp = null, vpGen = 0;
function edgesInBox(x0, y0, x1, y1, out, filter) {
  out = out || [];
  out.length = 0;
  if (!vpStamp || vpStamp.length < G.e) {
    const next = new Int32Array(Math.max(4096, G.e * 2));
    if (vpStamp) next.set(vpStamp);
    vpStamp = next;
  }
  const gen = ++vpGen;
  const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
  const cy0 = Math.floor(y0 / CELL), cy1 = Math.floor(y1 / CELL);
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const b = edgeCells.get(ckey(cx, cy));
      if (!b) continue;
      for (let i = 0; i < b.length; i++) {
        const e = b[i];
        if (vpStamp[e] === gen) continue;
        vpStamp[e] = gen;
        if (filter && !filter(e)) continue;
        out.push(e);
      }
    }
  }
  return out;
}

function nearestNode(x, y, tol) {
  const R = Math.max(1, Math.ceil((tol || CELL) / CELL));
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  let best = -1, bd = tol != null ? tol : Infinity;
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const b = nodeCells.get(ckey(cx + dx, cy + dy));
    if (!b) continue;
    for (const i of b) {
      const d = Math.hypot(G.nx[i] - x, G.ny[i] - y);
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

/* The nearest ground a given being can actually stand on. A destination that
   only a car can reach is not a destination when you are rain. */
function nearestNodeFor(x, y, being, tol) {
  const R = Math.max(2, Math.ceil((tol || CELL * 3) / CELL));
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  let best = -1, bd = Infinity;
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const b = nodeCells.get(ckey(cx + dx, cy + dy));
    if (!b) continue;
    for (const i of b) {
      if (being && !nodeLives(i, being)) continue;
      const d = Math.hypot(G.nx[i] - x, G.ny[i] - y);
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}
function nodeLives(i, being) {
  for (const e of G.adj[i]) if (isFinite(being.cost(e, G.ea[e] === i))) return true;
  return false;
}

function nearestEdge(x, y, tol, filter) {
  const R = Math.max(1, Math.ceil((tol || CELL) / CELL));
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  let best = -1, bd = tol != null ? tol : Infinity, bp = null;
  const seen = new Set();
  for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    const b = edgeCells.get(ckey(cx + dx, cy + dy));
    if (!b) continue;
    for (const i of b) {
      if (seen.has(i)) continue;
      seen.add(i);
      if (filter && !filter(i)) continue;
      const a = G.ea[i], c = G.eb[i];
      const r = distToSeg(x, y, G.nx[a], G.ny[a], G.nx[c], G.ny[c]);
      if (r.d < bd) { bd = r.d; best = i; bp = r; }
    }
  }
  return best < 0 ? null : { edge: best, d: bd, ...bp };
}

/* ---------- routing ----------
   A* over whatever topology the being can see. If a being's cost is Infinity
   the edge is not slow for it — it does not exist for it. */
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(node, f) {
    const a = this.a;
    a.push({ node, f });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

const MAX_EXPAND = 24000;

/* route(from, to, being) -> {nodes, edges, dist, cost, balk} | null
   balk is the interesting failure: where the being got closest before the
   ground stopped offering it anything. A balk is not an error, it is a
   discovery, and it is what the player is invited to draw across. */
function route(from, to, being) {
  if (from < 0 || to < 0) return null;
  if (from === to) return { nodes: [from], edges: [], dist: 0, cost: 0, balk: null };

  const gScore = new Map(), cameFrom = new Map(), cameEdge = new Map();
  const open = new Heap();
  const tx = G.nx[to], ty = G.ny[to];
  const h = (n) => metres(Math.hypot(G.nx[n] - tx, G.ny[n] - ty)) * being.hMul;

  gScore.set(from, 0);
  open.push(from, h(from));
  const closed = new Set();
  let expanded = 0;
  let nearest = from, nearD = Infinity;

  while (open.size) {
    const { node: cur } = open.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    if (++expanded > MAX_EXPAND) break;

    const d = Math.hypot(G.nx[cur] - tx, G.ny[cur] - ty);
    if (d < nearD) { nearD = d; nearest = cur; }

    if (cur === to) {
      const nodes = [cur], edges = [];
      let n = cur;
      while (cameFrom.has(n)) { edges.push(cameEdge.get(n)); n = cameFrom.get(n); nodes.push(n); }
      nodes.reverse(); edges.reverse();
      let dist = 0;
      for (const e of edges) dist += G.elen[e];
      return { nodes, edges, dist, cost: gScore.get(cur), balk: null };
    }

    const gc = gScore.get(cur);
    for (const e of G.adj[cur]) {
      const forward = G.ea[e] === cur;
      const nxt = forward ? G.eb[e] : G.ea[e];
      if (closed.has(nxt)) continue;
      const c = being.cost(e, forward);
      if (!isFinite(c)) continue;
      const ng = gc + c;
      if (ng < (gScore.get(nxt) ?? Infinity)) {
        gScore.set(nxt, ng);
        cameFrom.set(nxt, cur);
        cameEdge.set(nxt, e);
        open.push(nxt, ng + h(nxt));
      }
    }
  }

  /* Nowhere left to go. Hand back how far it got and where it stopped. */
  const nodes = [nearest], edges = [];
  let n = nearest;
  while (cameFrom.has(n)) { edges.push(cameEdge.get(n)); n = cameFrom.get(n); nodes.push(n); }
  nodes.reverse(); edges.reverse();
  let dist = 0;
  for (const e of edges) dist += G.elen[e];
  return {
    nodes, edges, dist, cost: gScore.get(nearest) ?? 0,
    balk: { node: nearest, x: G.nx[nearest], y: G.ny[nearest], toX: tx, toY: ty, gap: metres(nearD) },
  };
}

/* ---------- what a turn can afford ----------
   A turn is not a distance, it is an effort. The same effort carries a car two
   miles down the interstate and a wheelchair four hundred metres up a hill,
   because the interstate costs a car almost nothing and the hill costs the
   chair almost everything. Chutes and ladders were never a separate mechanic:
   they are what a cost function looks like when you only get so much.

   Returns the part of the route the traveller can pay for, and whether it had
   to be cut short. */
function afford(r, being, budget) {
  if (!r || !r.edges.length) return { r, cut: false, spent: 0 };
  let spent = 0, i = 0;
  for (; i < r.edges.length; i++) {
    const e = r.edges[i];
    const forward = G.ea[e] === r.nodes[i];
    const c = being.cost(e, forward);
    if (!isFinite(c)) break;
    if (spent + c > budget && i > 0) break;
    spent += c;
  }
  if (i >= r.edges.length) return { r, cut: false, spent };

  const nodes = r.nodes.slice(0, i + 1);
  const edges = r.edges.slice(0, i);
  let dist = 0;
  for (const e of edges) dist += G.elen[e];
  return {
    r: { nodes, edges, dist, cost: spent, balk: null, short: true },
    cut: true, spent,
  };
}

/* the polyline a route draws on the ground */
function routePoints(r) {
  const pts = [];
  for (const n of r.nodes) pts.push(G.nx[n], G.ny[n]);
  return pts;
}

/* ---------- traces ----------
   Every passage is remembered by the ground it passed over. */
function wear(edges, amount = 1) {
  for (const e of edges) G.euse[e] += amount;
}

return {G,loadGraph,nearestNode,route,addWay,wear,CLS_MARK,CLS_MOTORWAY,CLS_PRIMARY,CLS_SECONDARY,CLS_RAIL,CLS_GHOST};})();
const beings=(()=>{
/* PERSPECTIVAL GROUND — the beings.

   This is the game. Not the map, not the drawing — this.

   Every being is a function from the same ground to a different topology.
   Nothing here labels an edge a ladder or a chute. A being only says what a
   piece of ground costs it, and everything else is a consequence:

     cost is Infinity  ->  the ground does not exist for you
     cost is cheap     ->  it carries you (a ladder)
     cost is dear      ->  it takes from you (a chute)

   So the same line a player draws is genuinely three different things to
   three different travellers, and it is three different things because of
   what it physically IS — its fall, its width, its kerb — never because
   somebody tagged it. There is nothing to read. You find out by going. */

const { G, CLS_MOTORWAY, CLS_PRIMARY, CLS_SECONDARY, CLS_RAIL, CLS_MARK, CLS_GHOST }=graph;

/* A multiplier on metres. 1 is ordinary going. */
const LADDER = 0.62;    /* at or below this, the ground is carrying you */
const CHUTE_AT = 1.85;  /* at or above this, the ground is taking from you */
const CHUTE = CHUTE_AT;

/* How hard the traffic on an edge presses back. Roads silt up with use; paths
   are worn open by it. The same number, read opposite ways. */
function press(e) { return Math.min(1, G.euse[e] / 26); }

function make(def) {
  const b = {
    ...def,
    hMul: def.hMul ?? 0.8,
    /* what this being makes of a piece of ground, in one word it never says */
    read(e, forward) {
      const c = b.cost(e, forward);
      if (!isFinite(c)) return { live: false, kind: "none", ratio: Infinity };
      const r = G.elen[e] > 0 ? c / G.elen[e] : 1;
      return {
        live: true,
        kind: r <= LADDER ? "ladder" : r >= CHUTE ? "chute" : "plain",
        ratio: r,
      };
    },
  };
  return b;
}

/* ============================================================
   CAR
   Sees road. Does not see the creek it drives over, does not see the stair,
   does not see the line somebody drew unless it is wide enough to drive on.
   Its ladder is the interstate. Its chute is everybody else also driving.
   ============================================================ */
const CAR = make({
  id: "car", name: "CAR", glyph: "▰",
  ink: { live: "#3a403a", ladder: "#bf4526", chute: "#8a6a2f", dead: "#c9c2b2" },
  speed: 260,
  cost(e, forward) {
    const cls = G.ec[e], len = G.elen[e];
    if (cls === CLS_RAIL) return Infinity;
    if (cls === CLS_MARK && G.ewidth[e] < 3) return Infinity;  /* too narrow to drive */
    let m;
    if (cls === CLS_MOTORWAY) m = 0.42;
    else if (cls === CLS_PRIMARY) m = 0.74;
    else if (cls === CLS_SECONDARY) m = 1.0;
    else if (cls === CLS_GHOST) m = 0.88;
    else m = 1.15;
    /* the road silts up with everything that has used it */
    m *= 1 + press(e) * 1.9;
    return len * m;
  },
});

/* ============================================================
   RAIN
   Does not see road at all. Sees fall. It cannot go up, ever, so most of the
   city simply is not there. A kerb is a wall it must pool against; a culvert
   is the fastest thing in the world.
   ============================================================ */
const RAIN = make({
  id: "rain", name: "RAIN", glyph: "◈",
  ink: { live: "#2f7d84", ladder: "#0f6f70", chute: "#7a2f4e", dead: "#cfc8b8" },
  speed: 420,
  hMul: 0.4,
  cost(e, forward) {
    const len = G.elen[e];
    /* grade is signed a->b; going the other way flips the hill */
    const grade = forward ? G.egrade[e] : -G.egrade[e];
    if (grade > 0.25) return Infinity;      /* water does not climb */
    const fall = -grade;                    /* 0 .. 18 */
    if (G.ecul[e]) return len * 0.28;       /* a real culvert under a real road */
    /* steeper is faster; flat ground behind a high kerb is where rain stands */
    const m = (1.02 - Math.min(0.75, fall * 0.5)) * (1 + G.ecurb[e] * 0.95);
    return len * Math.max(0.3, m);
  },
});

/* ============================================================
   WHEELCHAIR
   Sees grade, kerb, width — and almost nothing else. The interstate is not
   slow for it, it is absent. The steepest ground in the city is a wall. What
   it needs most is the thing nobody draws on purpose: a wide, gentle line
   that touches down where the kerb is.
   ============================================================ */
const CHAIR = make({
  id: "chair", name: "WHEELCHAIR", glyph: "◍",
  ink: { live: "#484e47", ladder: "#19a08a", chute: "#bf4526", dead: "#d2ccbd" },
  speed: 95,
  cost(e, forward) {
    const cls = G.ec[e], len = G.elen[e];
    if (cls === CLS_MOTORWAY || cls === CLS_RAIL) return Infinity;
    if (G.ewidth[e] < 1.15) return Infinity;          /* will not fit */
    if (G.epitch[e] > 0.93) return Infinity;          /* the steepest ground here is a wall */
    if (G.ecurb[e] >= 0.7) return Infinity;           /* a kerb with no cut */
    let m = 0.92 + Math.pow(G.epitch[e], 1.6) * 2.4;
    if (cls === CLS_MARK || cls === CLS_GHOST) {
      /* somebody laid a gentle wide line. this is the whole point. */
      m = G.epitch[e] < 0.72 ? 0.5 : 1.7;
    }
    m *= 1 + G.ecurb[e] * 0.75;
    return len * m;
  },
});

/* ============================================================
   FOOT
   Sees the most and is slowest at it. Walks the rail corridor, cuts the
   drawn line, and is the being whose repeated detours become the desire
   lines everybody else eventually inherits.
   ============================================================ */
const FOOT = make({
  id: "foot", name: "FOOT", glyph: "⏦",
  ink: { live: "#5d635c", ladder: "#bf4526", chute: "#9a9083", dead: "#d2ccbd" },
  speed: 78,
  cost(e, forward) {
    const cls = G.ec[e], len = G.elen[e];
    if (cls === CLS_MOTORWAY) return Infinity;        /* nobody walks the Connector */
    let m;
    if (cls === CLS_RAIL) m = 1.15;                   /* the corridor is a path here */
    else if (cls === CLS_MARK) m = 0.78;
    else if (cls === CLS_GHOST) m = 0.6;              /* worn open by everyone before you */
    else if (cls === CLS_PRIMARY) m = 1.5;            /* wide, loud, no shade */
    else m = 1.0;
    m *= 1 + G.epitch[e] * 0.5;
    /* a path is made better by being used, not worse */
    m *= 1 - press(e) * 0.3;
    return len * m;
  },
});

const BEINGS = [CAR, RAIN, CHAIR, FOOT];
const byId = (id) => BEINGS.find((b) => b.id === id) || CAR;

/* The order you become things. Never the same twice running, and never a
   being whose board is the one you just left. */
function nextBeing(cur, rand = Math.random) {
  const others = BEINGS.filter((b) => b.id !== cur.id);
  return others[Math.floor(rand() * others.length)];
}

/* ---------- what a being is trying to do ----------
   Used for the travellers the ground supplies when nobody else is here, and
   for proposing somewhere to go. Rain wants the bottom. Everyone else wants
   somewhere that is a real distance away. */
function wants(being, fromNode) {
  if (being.id === "rain") return { downhill: true };
  return { far: true };
}

return {CHAIR,CAR,FOOT,byId,BEINGS};})();
const state=(()=>{
/* PERSPECTIVAL GROUND — what persists.

   The city is given. Everything else in here was made by somebody passing
   through, and it outlives them. Marks become ground. Journeys become
   pressure. Pressure becomes ghost road. Nothing is ever deleted, because
   the whole point is that the used world accumulates.

   Multiplayer with no server: every tab on this device shares one cloth over
   a BroadcastChannel, and the cloth is written to localStorage so it is still
   there tomorrow. When nobody else is on the ground, travellers.js supplies
   travellers — but they write to the same cloth as a person would. */

const { G, addWay, CLS_MARK, CLS_GHOST, wear }=graph;
const { byId, CAR, BEINGS }=beings;

const KEY = "pg.cloth.v1";
const CH = "pg.cloth";

/* ---------- events ----------
   Modules talk through here and never import each other, which is what lets
   them be rebuilt one at a time. */
const handlers = new Map();
function on(ev, fn) {
  let a = handlers.get(ev);
  if (!a) handlers.set(ev, a = []);
  a.push(fn);
  return () => { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); };
}
function emit(ev, payload) {
  const a = handlers.get(ev);
  if (a) for (const fn of a.slice()) fn(payload);
}

/* ---------- identity ---------- */
function rid() { return Math.random().toString(36).slice(2, 9); }
function ls(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } }
const ME = (() => {
  let m = ls("pg.me", "");
  if (!m) { m = rid(); try { localStorage.setItem("pg.me", m); } catch {} }
  return m;
})();

/* ---------- the state ---------- */
const S = {
  me: ME,
  being: CAR,
  turn: 0,

  /* what people drew. each has become edges in G. */
  marks: [],
  /* every completed passage, as a polyline. this is the ghost-road archive. */
  journeys: [],
  /* where travel stopped because the ground offered nothing: {x,y,n,being} */
  pressure: [],
  /* travellers currently on the ground, mine and everyone else's */
  travellers: [],

  /* the one the player is */
  you: null,

  /* set when a mark of yours is used by somebody who is not you */
  witness: null,

  /* the crossing */
  goal: null,
  rival: null,
  allowance: 1500,

  seq: 0,
  ready: false,
};

/* ---------- the log ----------
   Ops, not snapshots, so two tabs can merge without either winning. */
let ops = [];
const seen = new Set();

function opId() { return ME + "." + (++S.seq).toString(36); }

function apply(op, { local = true } = {}) {
  if (!op || seen.has(op.id)) return false;
  seen.add(op.id);
  ops.push(op);

  if (op.k === "mark") {
    const mark = {
      id: op.id, pts: op.pts, width: op.w, by: op.by, being: op.b, t: op.t,
      edges: [], use: 0, users: [],
    };
    mark.edges = addWay(op.pts, CLS_MARK, mark);
    S.marks.push(mark);
    emit("mark", mark);
  } else if (op.k === "journey") {
    const j = { id: op.id, pts: op.pts, by: op.by, being: op.b, t: op.t };
    S.journeys.push(j);
    if (op.e) wear(op.e, 1);
    emit("journey", j);
  } else if (op.k === "balk") {
    /* tx,ty is where the body was trying to get to. It is what makes a bruise
       into a desire line later, so it is kept even though nothing reads it yet. */
    const p = { x: op.x, y: op.y, tx: op.tx, ty: op.ty, n: 1, being: op.b, t: op.t };
    const near = S.pressure.find((q) => (!split || (q.tx===p.tx && q.ty===p.ty)) && Math.hypot(q.x - p.x, q.y - p.y) < 0.0000045);
    if (near) {
      near.n++;
      if (near.tx == null) { near.tx = p.tx; near.ty = p.ty; }
    } else S.pressure.push(p);
    emit("balk", near || p);
  } else if (op.k === "ghost") {
    const g = { id: op.id, pts: op.pts, t: op.t, edges: [] };
    g.edges = addWay(op.pts, CLS_GHOST, null);
    S.journeys.push({ ...g, ghost: true });
    emit("ghost", g);
  }

  if (local) { broadcast(op); save(); }
  return true;
}

/* ---------- writing into the cloth ---------- */
function layMark(pts, width, being) {
  return apply({ k: "mark", id: opId(), pts, w: width, by: ME, b: being.id, t: Date.now() });
}
function logJourney(pts, edges, being) {
  return apply({ k: "journey", id: opId(), pts, e: edges, by: ME, b: being.id, t: Date.now() });
}
function logBalk(x, y, being, tx, ty) {
  return apply({ k: "balk", id: opId(), x, y, tx, ty, b: being.id, t: Date.now() });
}
function layGhost(pts) {
  return apply({ k: "ghost", id: opId(), pts, t: Date.now() });
}


return {S,on,emit,logBalk,layGhost};})();
const traces=(()=>{
/* PERSPECTIVAL GROUND — what passage leaves behind.

   The city was planned by somebody who is not here. Everything in this layer
   was made by going, and going is the only thing that makes it.

   There are three states and a passage moves through all of them:

     WEAR      every journey darkens the ground it crossed. One passage is
               almost nothing. Forty passages over the same block is a road
               that no one drew.

     PRESSURE  where a body wanted to go and the ground offered it nothing,
               a bruise. Bruises in the same place stack.

     GHOST     past a threshold the bruise gives way: the line the traffic
               kept wanting becomes ground, and the next body through can
               simply use it. Nobody planned it. It is the most valuable
               thing on the map and it is made of other people's failures.

   The visual argument of the whole game lives here. Early on this layer is
   nothing and Atlanta is everything. Late on, the paper is written over by
   use, and the planned city reads as the faint thing underneath. That
   inversion is the point, so it is drawn with more care than anything else. */

const {
  View, sx, sy, worldSize, viewBounds, clamp, lerp, ease, hash01,
  units, metres, pathLength, distToSeg,
}=geo;
const { G, nearestNode }=graph;
const { S, on, emit, layGhost }=state;


/* how many times a body has to be refused in one place before the ground
   gives way and the wanted line becomes real */
const HARDEN = 3;

/* the wear layer is redrawn onto its own cloth and blitted, because it grows
   without bound and must not cost a frame */
const MARGIN = 150;
let layer = null, lctx = null;
let lx = NaN, ly = NaN, lz = NaN, lw = 0, lh = 0;
let dirty = true;

/* The colour of use itself — not any being's, everybody's. Deliberately warm,
   where the city's ink is cool grey: wear has to read as earth worn open
   rather than as more road, or the two layers collapse into one another and
   Atlanta stops being legible under its own traffic. */
const WORN = "94,66,44";
const GHOST_INK = "#8a5a3c";

/* Wear thickens ground in proportion to what that ground already is, so a
   busy side street never grows into something that reads like the Connector.
   The city's hierarchy has to survive its own traffic. */
const CLASS_BODY = [1.0, 0.78, 0.55, 0.42, 0.4, 0.6];

function init() {
  on("balk", (p) => { dirty = true; if (p.n >= HARDEN && !p.hardened) harden(p); });
  on("journey", () => { dirty = true; });
  on("ghost", () => { dirty = true; });
  on("mark", () => { dirty = true; });
  on("loaded", () => { dirty = true; });
  on("resize", () => { layer = null; dirty = true; });
}

/* ---------- a bruise becomes ground ----------
   The desire line is not invented. It is the piece the traffic kept asking
   for: from where bodies actually got stuck, to the ground they were trying
   to reach, tied at both ends into what already exists. */
function harden(p) {
  const a = nearestNode(p.x, p.y, units(140));
  if (a < 0 || p.tx == null) return;

  /* Where the traffic kept wanting to be, tied into whatever ground is
     actually there. The desire line is not invented — it is the piece that
     was missing, and the bodies named it by failing at it. */
  const z = nearestNode(p.tx, p.ty, units(400));
  if (z < 0 || z === a) return;

  const gap = metres(Math.hypot(G.nx[z] - G.nx[a], G.ny[z] - G.ny[a]));
  if (gap < 15 || gap > 900) return;
  p.hardened = true;

  layGhost([G.nx[a], G.ny[a], G.nx[z], G.ny[z]]);
  emit("hardened", { x: G.nx[a], y: G.ny[a], tx: G.nx[z], ty: G.ny[z], at: performance.now() });
  dirty = true;
}


return {init};})();

function save(){}
function broadcast(){}
graph.loadGraph();traces.init();
return {G:graph.G,route:graph.route,CHAIR:beings.CHAIR,FOOT:beings.FOOT,CAR:beings.CAR,metres:geo.metres,...state}
}

// Field study nodes in their original graph order. Positive x is east, y is south.
const origin=10649, stopId=10642, northId=10282, southId=10633;
function experiment(order){
  const {G,metres,route,logBalk,CHAIR,FOOT,CAR}=apparatus();
  const xy=n=>[metres(G.nx[n]-G.nx[origin]),metres(G.ny[n]-G.ny[origin])];
  const paths=b=>[northId,southId].map(n=>{
    const r=route(origin,n,b);
    return {points:r.nodes.map(xy),gap:Math.round(r.balk?.gap||0),length:Math.round(r.dist)}
  });
  const before=[CHAIR,FOOT,CAR].map(paths),base=G.e;
  for(const t of order){
    const q=route(origin,t==='N'?northId:southId,CHAIR).balk;
    if(q) logBalk(q.x,q.y,CHAIR,q.toX,q.toY);
  }
  const edges=[];
  for(let i=base;i<G.e;i++) edges.push([xy(G.ea[i]),xy(G.eb[i])]);
  return {before,edges,after:paths(CHAIR),pins:[origin,stopId,northId,southId].map(xy),G,xy,base};
}
const north=experiment("NSS"),south=experiment("SNS");
