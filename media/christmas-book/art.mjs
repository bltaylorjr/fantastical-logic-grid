// Christmas drawings for the puzzle book cover, drawn here as SVG (no stock
// art). The interior is black ink with no illustrations (Bobby, 2026-12-02);
// the cover uses star, flake, holly and the gift motif.

export const C = {
  red: '#c8102e', deep: '#8e0b20', green: '#1f6b45', pine: '#0f4a2f', leaf: '#3c9a5f',
  gold: '#d9a521', goldL: '#f3d27a', cream: '#fff8ec', snow: '#ffffff', ice: '#dcecf7',
  sky: '#2d4f8a', night: '#16264a', brown: '#8a5a2b', tan: '#c98a4b', ink: '#1d1d1d', pink: '#f2a7b5',
};

const star = (x, y, r, fill = C.gold) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(x + rr * Math.cos(a)).toFixed(2)},${(y + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};
const flake = (x, y, r, c = C.snow, w = 1.4) => {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const ex = x + r * Math.cos(a), ey = y + r * Math.sin(a);
    const mx = x + r * 0.6 * Math.cos(a), my = y + r * 0.6 * Math.sin(a);
    d += `M${x} ${y}L${ex.toFixed(2)} ${ey.toFixed(2)}`;
    for (const s of [-1, 1]) d += `M${mx.toFixed(2)} ${my.toFixed(2)}L${(mx + r * 0.28 * Math.cos(a + s * 0.8)).toFixed(2)} ${(my + r * 0.28 * Math.sin(a + s * 0.8)).toFixed(2)}`;
  }
  return `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
};
const holly = (x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
<path d="M0 0c-6-8-16-9-22-4c4 1 5 5 3 8c4-1 7 2 7 6c3-3 8-3 12-10z" fill="${C.green}"/>
<path d="M0 0c6-8 16-9 22-4c-4 1-5 5-3 8c-4-1-7 2-7 6c-3-3-8-3-12-10z" fill="${C.leaf}"/>
<circle cx="-3" cy="2" r="3.6" fill="${C.red}"/><circle cx="3.5" cy="2.5" r="3.6" fill="${C.red}"/><circle cx="0" cy="-3" r="3.6" fill="${C.deep}"/></g>`;

const M = {};
M.tree = () => `<rect x="45" y="78" width="10" height="12" fill="${C.brown}"/>
<path d="M50 14L22 52h12L16 80h68L66 52h12z" fill="${C.green}"/>
<path d="M50 14L36 33h28z" fill="${C.leaf}"/>
<path d="M30 60q20 8 40-4M24 74q26 8 52-6" stroke="${C.gold}" stroke-width="2.2" fill="none"/>
<circle cx="38" cy="45" r="3.4" fill="${C.red}"/><circle cx="60" cy="50" r="3.4" fill="${C.gold}"/><circle cx="44" cy="66" r="3.4" fill="${C.ice}"/>
<circle cx="64" cy="70" r="3.4" fill="${C.red}"/><circle cx="30" cy="76" r="3" fill="${C.gold}"/>${star(50, 13, 9)}`;
M.gift = () => `<rect x="18" y="42" width="64" height="46" rx="3" fill="${C.red}"/><rect x="14" y="32" width="72" height="14" rx="3" fill="${C.deep}"/>
<rect x="45" y="32" width="10" height="56" fill="${C.gold}"/>
<path d="M50 32c-10-16-28-14-24-4c3 6 16 5 24 4zM50 32c10-16 28-14 24-4c-3 6-16 5-24 4z" fill="${C.goldL}" stroke="${C.gold}" stroke-width="2"/>
<circle cx="30" cy="62" r="2" fill="${C.goldL}"/><circle cx="70" cy="72" r="2" fill="${C.goldL}"/><circle cx="34" cy="78" r="2" fill="${C.goldL}"/><circle cx="68" cy="55" r="2" fill="${C.goldL}"/>`;
M.gingerman = () => `<path d="M50 12a12 12 0 1 1-.1 0zM36 34h28c4 0 8 2 14 4c5 2 4 9-1 9c-5 0-9-2-11-2v14l10 22c2 5-4 8-7 4l-9-15h-2l-9 15c-3 4-9 1-7-4l10-22V45c-2 0-6 2-11 2c-5 0-6-7-1-9c6-2 10-4 14-4z" fill="${C.tan}" stroke="${C.brown}" stroke-width="1.5"/>
<path d="M44 21v.1M56 21v.1" stroke="${C.ink}" stroke-width="3.4" stroke-linecap="round"/><path d="M44 28q6 5 12 0" stroke="${C.cream}" stroke-width="2" fill="none"/>
<circle cx="50" cy="44" r="2.6" fill="${C.red}"/><circle cx="50" cy="52" r="2.6" fill="${C.green}"/>
<path d="M24 40l4 4M76 40l-4 4M38 78l4-3M62 78l-4-3" stroke="${C.cream}" stroke-width="2" stroke-linecap="round"/>`;
M.cookies = () => `<ellipse cx="50" cy="78" rx="40" ry="9" fill="${C.ice}"/>
<circle cx="32" cy="62" r="16" fill="${C.tan}" stroke="${C.brown}" stroke-width="1.5"/><circle cx="27" cy="58" r="2" fill="${C.brown}"/><circle cx="36" cy="65" r="2" fill="${C.brown}"/><circle cx="31" cy="69" r="1.8" fill="${C.brown}"/>
${star(66, 58, 20, C.goldL)}<path d="M66 46l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7z" fill="${C.cream}"/>
<path d="M30 30c-4-8 4-12 8-6c4-6 12-2 8 6l-8 8z" fill="${C.red}"/>
<circle cx="56" cy="30" r="9" fill="${C.cream}" stroke="${C.tan}" stroke-width="2"/><circle cx="56" cy="30" r="4" fill="${C.red}"/>`;
M.stockings = () => `<rect x="8" y="16" width="84" height="6" rx="3" fill="${C.brown}"/>
<g><path d="M22 22h20v36c0 4 2 6 8 6c8 0 10 12 0 14H30c-6 0-10-4-10-10z" fill="${C.red}"/><rect x="20" y="22" width="24" height="10" rx="2" fill="${C.snow}"/>
<path d="M22 44h20M22 52h20" stroke="${C.snow}" stroke-width="2" stroke-dasharray="3 3"/></g>
<g><path d="M58 22h20v36c0 4 2 6 8 6c8 0 10 12 0 14H66c-6 0-10-4-10-10z" fill="${C.green}"/><rect x="56" y="22" width="24" height="10" rx="2" fill="${C.snow}"/>
${star(68, 47, 6, C.gold)}</g>`;
M.snowman = () => `<circle cx="50" cy="70" r="20" fill="${C.snow}" stroke="#9fb7cc" stroke-width="1.5"/><circle cx="50" cy="38" r="14" fill="${C.snow}" stroke="#9fb7cc" stroke-width="1.5"/>
<rect x="38" y="14" width="24" height="14" fill="${C.ink}"/><rect x="33" y="26" width="34" height="4" fill="${C.ink}"/><rect x="38" y="22" width="24" height="3" fill="${C.red}"/>
<circle cx="45" cy="36" r="1.8" fill="${C.ink}"/><circle cx="55" cy="36" r="1.8" fill="${C.ink}"/><path d="M50 40l12 3-12 2z" fill="#f08a24"/>
<path d="M38 50q12 6 24 0l2 6q-14 6-28 0z" fill="${C.red}"/><path d="M58 53l4 14 5-2-4-12z" fill="${C.deep}"/>
<circle cx="50" cy="64" r="2" fill="${C.ink}"/><circle cx="50" cy="73" r="2" fill="${C.ink}"/>
<path d="M32 62L16 50M68 62l16-12M20 53l-6 1M80 53l6 1" stroke="${C.brown}" stroke-width="2.4" stroke-linecap="round"/>`;
M.sweater = () => `<path d="M30 18l-20 12 6 22 10-4v42h48V48l10 4 6-22-20-12q-10 10-20 0q-10 10-20 0z" fill="${C.red}"/>
<path d="M30 18q10 10 20 0q10 10 20 0" stroke="${C.snow}" stroke-width="3" fill="none"/>
<path d="M26 82h48M26 76h48" stroke="${C.snow}" stroke-width="2.4" stroke-dasharray="4 3"/>
<path d="M50 34l-14 22h8l-10 14h32l-10-14h8z" fill="${C.green}"/>${star(50, 33, 5)}<circle cx="44" cy="56" r="2" fill="${C.gold}"/><circle cx="56" cy="62" r="2" fill="${C.snow}"/>
${flake(20, 42, 4)}${flake(80, 42, 4)}`;
M.letter = () => `<rect x="12" y="28" width="76" height="50" rx="4" fill="${C.cream}" stroke="${C.tan}" stroke-width="2"/>
<path d="M12 30l38 28 38-28" stroke="${C.tan}" stroke-width="2" fill="none"/>
<path d="M14 30L12 78M86 30" stroke="${C.red}" stroke-width="0"/>
<path d="M12 32h4M20 32h4M28 32h4M36 32h4M44 32h4M52 32h4M60 32h4M68 32h4M76 32h4M84 32h4" stroke="${C.red}" stroke-width="3"/>
<path d="M12 76h4M20 76h4M28 76h4M36 76h4M44 76h4M52 76h4M60 76h4M68 76h4M76 76h4M84 76h4" stroke="${C.sky}" stroke-width="3"/>
<circle cx="50" cy="58" r="8" fill="${C.red}"/>${star(50, 58, 5, C.goldL)}
<rect x="68" y="38" width="13" height="15" fill="${C.green}" stroke="${C.snow}" stroke-width="1.5"/>${star(74.5, 45.5, 4, C.gold)}`;
M.carolers = () => `<rect x="47" y="18" width="6" height="74" fill="${C.ink}"/><rect x="40" y="88" width="20" height="4" fill="${C.ink}"/>
<path d="M40 18h20l-4-10H44z" fill="${C.ink}"/><rect x="42" y="18" width="16" height="16" fill="${C.goldL}" stroke="${C.ink}" stroke-width="2"/>
<circle cx="50" cy="26" r="10" fill="${C.gold}" opacity=".35"/>
<g fill="${C.sky}"><circle cx="22" cy="50" r="7" fill="${C.tan}"/><path d="M12 92V66q10-10 20 0v26z"/><rect x="14" y="64" width="14" height="10" fill="${C.cream}"/></g>
<path d="M15 44q7-8 14 0" fill="${C.red}"/>
<g><circle cx="78" cy="50" r="7" fill="${C.tan}"/><path d="M68 92V66q10-10 20 0v26z" fill="${C.green}"/><rect x="72" y="64" width="14" height="10" fill="${C.cream}"/><path d="M71 44q7-8 14 0" fill="${C.snow}"/></g>
<path d="M30 36q2-4 4 0v6M66 34q2-4 4 0v6" stroke="${C.ink}" stroke-width="1.6" fill="none"/><circle cx="33" cy="42" r="2" fill="${C.ink}"/><circle cx="69" cy="40" r="2" fill="${C.ink}"/>`;
M.car = () => `<path d="M10 72V58l10-14h44l14 14h10v14z" fill="${C.red}"/><path d="M24 48h16v10H18zM44 48h16l10 10H44z" fill="${C.ice}"/>
<circle cx="28" cy="74" r="8" fill="${C.ink}"/><circle cx="72" cy="74" r="8" fill="${C.ink}"/><circle cx="28" cy="74" r="3" fill="#999"/><circle cx="72" cy="74" r="3" fill="#999"/>
<rect x="16" y="40" width="60" height="4" fill="${C.ink}"/>
<path d="M20 40L46 16L72 40z" fill="${C.green}"/><path d="M28 40L46 22L64 40z" fill="${C.leaf}"/>${flake(86, 26, 6, C.sky)}`;
M.mug = () => `<path d="M22 36h44v38q0 12-12 12H34q-12 0-12-12z" fill="${C.red}"/><path d="M66 44h6q10 0 10 12t-10 12h-6v-6h6q4 0 4-6t-4-6h-6z" fill="${C.deep}"/>
<ellipse cx="44" cy="36" rx="22" ry="5" fill="${C.brown}"/>
<rect x="30" y="26" width="10" height="10" rx="3" fill="${C.snow}" stroke="#ccc"/><rect x="44" y="24" width="10" height="10" rx="3" fill="${C.snow}" stroke="#ccc"/>
<path d="M34 20q-4-6 0-12M46 18q-4-6 0-12M58 20q-4-6 0-12" stroke="#b8c5d1" stroke-width="2" fill="none" stroke-linecap="round"/>
${flake(44, 60, 9)}`;
M.pajamas = () => `<path d="M30 16l-18 10 6 20 8-3v40h48V43l8 3 6-20-18-10q-10 8-20 0q-10 8-20 0z" fill="${C.green}"/>
<path d="M26 30h48M26 44h48M26 58h48M26 72h48M38 16v67M50 24v59M62 16v67" stroke="${C.red}" stroke-width="2.4" opacity=".75"/>
<path d="M44 16l6 8 6-8" fill="${C.snow}"/><circle cx="50" cy="34" r="2" fill="${C.gold}"/><circle cx="50" cy="46" r="2" fill="${C.gold}"/><circle cx="50" cy="58" r="2" fill="${C.gold}"/>`;
M.mitten = () => `<path d="M30 74V40q0-22 20-22t18 22v6l6-6q8-4 10 4t-8 14L68 74z" fill="${C.red}"/><rect x="26" y="72" width="46" height="14" rx="4" fill="${C.snow}"/>
<path d="M36 40h26M36 50h26" stroke="${C.snow}" stroke-width="2.4" stroke-dasharray="3 3"/>${flake(48, 60, 6)}
<path d="M48 86v8" stroke="${C.gold}" stroke-width="2"/>`;
M.advent = () => `<rect x="12" y="12" width="76" height="80" rx="6" fill="${C.green}"/>
${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${20 + c * 22}" y="${20 + r * 18}" width="16" height="13" rx="2" fill="${(r + c) % 2 ? C.red : C.cream}"/><text x="${28 + c * 22}" y="${30 + r * 18}" font-size="8" text-anchor="middle" font-family="Georgia,serif" fill="${(r + c) % 2 ? C.cream : C.ink}">${[3, 8, 12, 17, 21, 24, 5, 10, 14, 1, 19, 22][r * 3 + c]}</text>`).join('')).join('')}`;
M.angel = () => `<path d="M50 30l-22 58h44z" fill="${C.snow}" stroke="#c9d6e2" stroke-width="1.5"/>
<path d="M44 42c-14-10-30-6-34 8c10-2 20 2 30 8zM56 42c14-10 30-6 34 8c-10-2-20 2-30 8z" fill="${C.ice}" stroke="#a9c1d6" stroke-width="1.5"/>
<circle cx="50" cy="26" r="9" fill="${C.tan}"/><ellipse cx="50" cy="13" rx="10" ry="3" fill="none" stroke="${C.gold}" stroke-width="2.6"/>
<path d="M42 22q8-8 16 0" fill="${C.brown}"/>${star(80, 20, 6)}${star(18, 26, 4)}`;
M.train = () => `<rect x="14" y="36" width="34" height="30" fill="${C.red}"/><rect x="48" y="46" width="34" height="20" fill="${C.deep}"/>
<rect x="56" y="30" width="10" height="16" fill="${C.ink}"/><path d="M52 30h18l-3-6H55z" fill="${C.ink}"/><rect x="18" y="40" width="12" height="10" fill="${C.goldL}"/><rect x="32" y="40" width="12" height="10" fill="${C.goldL}"/>
<path d="M82 66l10 0-10-14z" fill="${C.gold}"/>
<circle cx="24" cy="70" r="7" fill="${C.ink}"/><circle cx="40" cy="70" r="7" fill="${C.ink}"/><circle cx="60" cy="70" r="7" fill="${C.ink}"/><circle cx="76" cy="70" r="7" fill="${C.ink}"/>
<rect x="8" y="78" width="88" height="3" fill="${C.brown}"/><circle cx="64" cy="18" r="6" fill="#d8dee5"/><circle cx="74" cy="10" r="4.5" fill="#e4e9ee"/>
<path d="M14 36h34" stroke="${C.gold}" stroke-width="3"/>${holly(31, 60, 0.45)}`;
M.workshop = () => `<rect x="12" y="62" width="76" height="8" fill="${C.brown}"/><rect x="18" y="70" width="6" height="20" fill="${C.brown}"/><rect x="76" y="70" width="6" height="20" fill="${C.brown}"/>
<path d="M22 62V44h18v18z" fill="${C.red}"/><path d="M26 44v-6h10v6" stroke="${C.gold}" stroke-width="2" fill="none"/>
<path d="M56 62q0-10 10-10t10 10z" fill="${C.sky}"/><circle cx="66" cy="44" r="6" fill="${C.goldL}"/><path d="M66 38v-6" stroke="${C.ink}" stroke-width="2"/>
<path d="M44 58l10-24" stroke="${C.brown}" stroke-width="3"/><rect x="48" y="26" width="14" height="8" rx="2" transform="rotate(22 55 30)" fill="#7a8592"/>
<path d="M30 20l8 -12 8 12z" fill="${C.green}"/><circle cx="38" cy="7" r="2.5" fill="${C.snow}"/>`;
M.recipes = () => `<path d="M16 50h68v36H16z" fill="${C.tan}" stroke="${C.brown}" stroke-width="2"/><path d="M16 50l6-10h56l6 10" fill="${C.brown}"/>
<rect x="26" y="20" width="40" height="40" rx="2" fill="${C.cream}" stroke="#d8c7a6" transform="rotate(-8 46 40)"/>
<rect x="36" y="22" width="40" height="40" rx="2" fill="${C.snow}" stroke="#d8c7a6" transform="rotate(6 56 42)"/>
<path d="M44 34h24M44 40h20M44 46h22" stroke="${C.sky}" stroke-width="1.6" transform="rotate(6 56 42)"/>
<path d="M44 28h16" stroke="${C.red}" stroke-width="2.4" transform="rotate(6 56 42)"/>${holly(50, 64, 0.6)}`;
M.lights = () => `<path d="M14 82V46l20-18 20 18v36z" fill="${C.cream}" stroke="${C.tan}" stroke-width="1.5"/><path d="M10 48l24-22 24 22" stroke="${C.deep}" stroke-width="4" fill="none"/>
<rect x="28" y="60" width="12" height="22" fill="${C.deep}"/><rect x="18" y="52" width="8" height="8" fill="${C.goldL}"/><rect x="42" y="52" width="8" height="8" fill="${C.goldL}"/>
<path d="M10 48l24-22 24 22" stroke="${C.ink}" stroke-width="0.8" stroke-dasharray="1 5" fill="none"/>
${[[14, 44, C.red], [20, 38, C.gold], [26, 33, C.green], [33, 27, C.sky], [40, 32, C.red], [46, 37, C.gold], [52, 43, C.green]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}"/>`).join('')}
<path d="M64 82l12-40 12 40z" fill="${C.green}"/>${star(76, 40, 6)}<path d="M64 82h24" stroke="${C.ink}" stroke-width="1"/>
${[[70, 66, C.red], [80, 60, C.gold], [76, 74, C.sky], [83, 76, C.red]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${c}"/>`).join('')}`;
M.skate = () => `<path d="M30 20h22v34l18 6q8 4 8 12v4H30z" fill="${C.snow}" stroke="#9aa7b4" stroke-width="2"/>
<path d="M36 26l12 4M36 32l12 4M36 38l12 4M36 44l12 4" stroke="${C.red}" stroke-width="2"/>
<path d="M26 84h58q6 0 6-6" stroke="#7a8592" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M36 76v8M70 76v8" stroke="#7a8592" stroke-width="3"/>
<path d="M30 20h22v6H30z" fill="${C.red}"/>${flake(78, 26, 8, C.sky)}`;
M.wrapping = () => `<rect x="10" y="44" width="40" height="40" fill="${C.green}"/><rect x="27" y="44" width="6" height="40" fill="${C.red}"/><rect x="10" y="61" width="40" height="6" fill="${C.red}"/>
<rect x="54" y="56" width="34" height="28" fill="${C.sky}"/><rect x="68" y="56" width="6" height="28" fill="${C.goldL}"/>
<path d="M30 44c-8-10-18-8-14-2c2 4 10 3 14 2zM30 44c8-10 18-8 14-2c-2 4-10 3-14 2z" fill="${C.red}"/>
<path d="M58 14l26 0-4 34-18 0z" fill="${C.cream}" stroke="${C.tan}" stroke-width="1.5" transform="rotate(10 70 30)"/>
<circle cx="64" cy="22" r="2" fill="${C.red}"/><circle cx="74" cy="30" r="2" fill="${C.green}"/><circle cx="66" cy="38" r="2" fill="${C.red}"/>
<path d="M14 18l14 12M28 18L14 30" stroke="#7a8592" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="16" r="3.5" fill="none" stroke="#7a8592" stroke-width="2"/><circle cx="30" cy="16" r="3.5" fill="none" stroke="#7a8592" stroke-width="2"/>`;
M.candy = () => `<path d="M40 88V34q0-18 16-18t16 16" stroke="${C.snow}" stroke-width="12" fill="none" stroke-linecap="round"/>
<path d="M40 88V34q0-18 16-18t16 16" stroke="${C.red}" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="6 6"/>
<circle cx="24" cy="70" r="12" fill="${C.green}"/><path d="M24 58v24M12 70h24" stroke="${C.snow}" stroke-width="3"/><path d="M8 66l4 4-4 4M40 66l-4 4 4 4" fill="${C.green}"/>
<circle cx="78" cy="68" r="10" fill="${C.gold}"/><path d="M70 62q8 6 16 0M70 74q8-6 16 0" stroke="${C.cream}" stroke-width="2" fill="none"/>`;
M.santa = () => `<path d="M20 52q0-36 34-36q20 0 26 30l6 6-10 4-4-16q-6-14-18-14q-24 0-24 26z" fill="${C.red}"/><circle cx="88" cy="56" r="6" fill="${C.snow}"/>
<rect x="16" y="50" width="62" height="12" rx="6" fill="${C.snow}"/>
<circle cx="47" cy="68" r="14" fill="${C.tan}" opacity=".9"/><path d="M28 70q0 26 19 26t19-26q-6 8-19 8t-19-8z" fill="${C.snow}"/>
<circle cx="41" cy="66" r="1.8" fill="${C.ink}"/><circle cx="53" cy="66" r="1.8" fill="${C.ink}"/><circle cx="47" cy="72" r="3" fill="${C.pink}"/>`;
M.sled = () => `<path d="M14 58h62q10 0 10-10" stroke="${C.brown}" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M10 74h70q10 0 10-10" stroke="${C.deep}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M26 58v16M60 58v16" stroke="${C.deep}" stroke-width="4"/>
<rect x="16" y="48" width="60" height="10" rx="2" fill="${C.red}"/><path d="M22 48h48" stroke="${C.gold}" stroke-width="2"/>
<path d="M4 86q46-10 92 0v10H4z" fill="${C.ice}"/>${flake(30, 24, 7, C.sky)}${flake(64, 18, 5, C.sky)}${flake(84, 34, 4, C.sky)}`;
M.reindeer = () => `<path d="M34 40q-10-14-4-28M34 30l-10-6M32 20l-8-2M58 40q10-14 4-28M58 30l10-6M60 20l8-2" stroke="${C.brown}" stroke-width="3" fill="none" stroke-linecap="round"/>
<ellipse cx="46" cy="54" rx="16" ry="18" fill="${C.tan}"/><ellipse cx="46" cy="70" rx="10" ry="8" fill="#e3b27f"/>
<ellipse cx="28" cy="44" rx="7" ry="4" fill="${C.tan}" transform="rotate(-30 28 44)"/><ellipse cx="64" cy="44" rx="7" ry="4" fill="${C.tan}" transform="rotate(30 64 44)"/>
<circle cx="40" cy="52" r="2.2" fill="${C.ink}"/><circle cx="52" cy="52" r="2.2" fill="${C.ink}"/><circle cx="46" cy="70" r="5" fill="${C.red}"/>
<path d="M30 84q16 8 32 0" stroke="${C.red}" stroke-width="5" fill="none"/><circle cx="46" cy="90" r="4" fill="${C.gold}"/>${star(82, 22, 6)}${star(14, 70, 4)}`;
M.book = () => `<path d="M50 30q-18-10-38-6v54q20-4 38 6z" fill="${C.cream}" stroke="${C.tan}" stroke-width="2"/><path d="M50 30q18-10 38-6v54q-20-4-38 6z" fill="${C.snow}" stroke="${C.tan}" stroke-width="2"/>
<path d="M50 30v54" stroke="${C.tan}" stroke-width="2"/><path d="M20 38q12-2 24 2M20 46q12-2 24 2M20 54q12-2 24 2" stroke="#b9a98a" stroke-width="1.4"/>
<path d="M60 64l8-20 8 20z" fill="${C.green}"/>${star(68, 42, 4)}<path d="M66 14q4 8 0 14" stroke="${C.red}" stroke-width="4" fill="none"/>`;
M.market = () => `<path d="M12 40l38-22 38 22z" fill="${C.red}"/><path d="M12 40h76v6H12z" fill="${C.snow}"/>
<path d="M18 46q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0q4 6 8 0" fill="${C.red}"/>
<rect x="16" y="52" width="68" height="34" fill="${C.brown}"/><rect x="20" y="56" width="60" height="16" fill="${C.cream}"/>
<circle cx="30" cy="64" r="4" fill="${C.red}"/><circle cx="42" cy="64" r="4" fill="${C.gold}"/><circle cx="54" cy="64" r="4" fill="${C.green}"/><circle cx="66" cy="64" r="4" fill="${C.sky}"/>
<path d="M30 58v2M42 58v2M54 58v2M66 58v2" stroke="${C.ink}" stroke-width="1.4"/>${holly(50, 22, 0.5)}`;
M.inn = () => `<path d="M10 88V48l40-28 40 28v40z" fill="${C.tan}"/><path d="M4 50l46-34 46 34" stroke="${C.snow}" stroke-width="8" fill="none" stroke-linecap="round"/>
<rect x="42" y="62" width="16" height="26" fill="${C.deep}"/><rect x="20" y="56" width="14" height="12" fill="${C.goldL}"/><rect x="66" y="56" width="14" height="12" fill="${C.goldL}"/>
<rect x="66" y="18" width="10" height="18" fill="${C.brown}"/><circle cx="72" cy="10" r="4" fill="#dfe5ea"/>
<circle cx="50" cy="56" r="5" fill="none" stroke="${C.green}" stroke-width="3"/><circle cx="50" cy="52" r="1.5" fill="${C.red}"/>
<path d="M0 90h100v10H0z" fill="${C.snow}"/>${flake(20, 22, 5, C.sky)}${flake(88, 30, 4, C.sky)}`;
M.choir = () => `<path d="M30 92V52q0-10 10-10h20q10 0 10 10v40z" fill="${C.deep}"/><path d="M40 42l10 10 10-10" fill="${C.snow}"/>
<circle cx="50" cy="30" r="11" fill="${C.tan}"/><path d="M39 28q11-14 22 0" fill="${C.brown}"/><ellipse cx="50" cy="36" rx="3" ry="2.4" fill="${C.ink}"/>
<rect x="38" y="58" width="24" height="16" fill="${C.ink}"/><path d="M50 58v16" stroke="${C.gold}" stroke-width="1"/>
<rect x="14" y="58" width="5" height="18" fill="${C.cream}"/><path d="M16.5 58q-3-5 0-9q3 4 0 9" fill="${C.gold}"/>
<rect x="81" y="58" width="5" height="18" fill="${C.cream}"/><path d="M83.5 58q-3-5 0-9q3 4 0 9" fill="${C.gold}"/>
<path d="M72 20v-12l10-3v12" stroke="${C.ink}" stroke-width="2" fill="none"/><circle cx="70" cy="20" r="3" fill="${C.ink}"/><circle cx="80" cy="17" r="3" fill="${C.ink}"/>`;
M.ornament = () => `<path d="M50 6v12" stroke="${C.gold}" stroke-width="2"/><rect x="42" y="16" width="16" height="8" rx="2" fill="${C.gold}"/>
<circle cx="50" cy="56" r="32" fill="${C.red}"/><path d="M18 52q32 12 64 0M20 64q30 10 60 0" stroke="${C.goldL}" stroke-width="3" fill="none"/>
${star(50, 42, 6, C.goldL)}<circle cx="34" cy="68" r="2" fill="${C.snow}"/><circle cx="66" cy="70" r="2" fill="${C.snow}"/>
<ellipse cx="38" cy="40" rx="6" ry="10" fill="${C.snow}" opacity=".35" transform="rotate(30 38 40)"/>`;
M.mail = () => `<rect x="16" y="44" width="68" height="40" rx="4" fill="${C.brown}"/><rect x="22" y="38" width="56" height="20" fill="${C.cream}" stroke="${C.tan}" transform="rotate(-6 50 48)"/>
<rect x="26" y="30" width="50" height="22" fill="${C.snow}" stroke="${C.tan}" transform="rotate(5 50 41)"/><path d="M30 34l20 12 22-10" stroke="${C.tan}" fill="none" transform="rotate(5 50 41)"/>
<rect x="64" y="32" width="8" height="10" fill="${C.red}" transform="rotate(5 50 41)"/><path d="M16 60h68" stroke="${C.deep}" stroke-width="3"/>
<text x="50" y="76" font-size="9" text-anchor="middle" font-family="Georgia,serif" fill="${C.cream}" letter-spacing="1">NORTH POLE</text>`;
M.parade = () => `<path d="M8 74h84" stroke="${C.ink}" stroke-width="2"/><rect x="12" y="52" width="76" height="20" rx="4" fill="${C.green}"/>
<path d="M12 60q6 6 12 0q6 6 12 0q6 6 12 0q6 6 12 0q6 6 12 0q6 6 12 0q6 6 12 0" stroke="${C.gold}" stroke-width="2" fill="none"/>
<circle cx="24" cy="76" r="6" fill="${C.ink}"/><circle cx="76" cy="76" r="6" fill="${C.ink}"/>
<rect x="38" y="20" width="24" height="32" rx="2" fill="${C.red}"/><circle cx="50" cy="16" r="8" fill="${C.tan}"/><rect x="40" y="2" width="20" height="10" fill="${C.ink}"/>
<path d="M42 24h16M42 30h16" stroke="${C.gold}" stroke-width="2"/><rect x="45" y="20" width="10" height="4" fill="${C.snow}"/>
<path d="M76 52V30" stroke="${C.brown}" stroke-width="2"/><path d="M76 30l12 5-12 5z" fill="${C.gold}"/>`;
M.pet = () => `<ellipse cx="50" cy="70" rx="22" ry="16" fill="${C.tan}"/><circle cx="50" cy="46" r="18" fill="${C.tan}"/>
<ellipse cx="33" cy="50" rx="6" ry="13" fill="${C.brown}"/><ellipse cx="67" cy="50" rx="6" ry="13" fill="${C.brown}"/>
<circle cx="43" cy="44" r="2.4" fill="${C.ink}"/><circle cx="57" cy="44" r="2.4" fill="${C.ink}"/><ellipse cx="50" cy="53" rx="4" ry="3" fill="${C.ink}"/>
<path d="M34 34q16-26 34 0z" fill="${C.red}"/><circle cx="66" cy="20" r="0"/><path d="M58 22q14-6 18 6" stroke="${C.red}" stroke-width="7" fill="none"/><circle cx="78" cy="30" r="5" fill="${C.snow}"/><rect x="32" y="32" width="36" height="6" rx="3" fill="${C.snow}"/>
<path d="M32 64q18 8 36 0" stroke="${C.green}" stroke-width="4" fill="none"/><circle cx="50" cy="69" r="3" fill="${C.gold}"/>`;
M.farm = () => `<path d="M14 86V48l22-16 22 16v38z" fill="${C.red}"/><path d="M8 50l28-22 28 22" stroke="${C.snow}" stroke-width="6" fill="none" stroke-linecap="round"/>
<rect x="28" y="62" width="16" height="24" fill="${C.cream}"/><path d="M28 62l16 24M44 62L28 86" stroke="${C.red}" stroke-width="2"/><circle cx="36" cy="50" r="4" fill="${C.cream}"/>
<path d="M66 86l10-34 10 34z" fill="${C.green}"/><path d="M72 86l4-20 4 20" fill="${C.leaf}"/>${star(76, 52, 4)}
<path d="M0 88h100v12H0z" fill="${C.snow}"/>${holly(36, 46, 0.35)}`;
M.station = () => `<circle cx="50" cy="40" r="26" fill="${C.cream}" stroke="${C.gold}" stroke-width="5"/>
${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `<path d="M${(50 + 20 * Math.sin(a)).toFixed(1)} ${(40 - 20 * Math.cos(a)).toFixed(1)}L${(50 + 23 * Math.sin(a)).toFixed(1)} ${(40 - 23 * Math.cos(a)).toFixed(1)}" stroke="${C.ink}" stroke-width="2"/>`; }).join('')}
<path d="M50 40V24M50 40l10 6" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="40" r="2.4" fill="${C.red}"/>
<path d="M50 66v22M36 92h28" stroke="${C.ink}" stroke-width="4"/>${holly(50, 12, 0.7)}`;
M.science = () => `<circle cx="40" cy="40" r="24" fill="${C.ice}" stroke="${C.sky}" stroke-width="5"/>${flake(40, 40, 14, C.sky, 2)}
<path d="M58 58l26 26" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><path d="M58 58l8 8" stroke="#666" stroke-width="10"/>
<rect x="64" y="12" width="22" height="16" rx="2" fill="${C.sky}"/><path d="M66 32l9 6 9-6" fill="${C.red}"/><path d="M68 16h14M68 21h10" stroke="${C.snow}" stroke-width="2"/>`;
M.ballet = () => `<path d="M30 80q0-26 12-40q4 20 14 18" fill="${C.pink}" stroke="#d17c90" stroke-width="2"/>
<path d="M54 80q0-26 12-40q4 20 14 18" fill="${C.pink}" stroke="#d17c90" stroke-width="2"/>
<path d="M30 80h26M54 80h26" stroke="#d17c90" stroke-width="3" stroke-linecap="round"/>
<path d="M42 40q-14-12-4-30M66 40q-14-12-4-30M42 40q8-14 26-18M66 40q8-14 22-12" stroke="${C.red}" stroke-width="2" fill="none"/>
<rect x="12" y="14" width="10" height="34" fill="${C.red}"/><circle cx="17" cy="10" r="6" fill="${C.tan}"/><rect x="11" y="4" width="12" height="4" fill="${C.ink}"/><path d="M12 22h10M12 30h10" stroke="${C.gold}" stroke-width="2"/>`;
M.raffle = () => `<rect x="12" y="30" width="60" height="30" rx="3" fill="${C.goldL}" stroke="${C.gold}" stroke-width="2" transform="rotate(-10 42 45)"/>
<rect x="28" y="44" width="60" height="30" rx="3" fill="${C.red}" stroke="${C.deep}" stroke-width="2" transform="rotate(6 58 59)"/>
<text x="58" y="64" font-size="12" text-anchor="middle" font-family="Georgia,serif" fill="${C.cream}" transform="rotate(6 58 59)">No. 217</text>
<text x="40" y="49" font-size="9" text-anchor="middle" font-family="Georgia,serif" fill="${C.deep}" transform="rotate(-10 42 45)">ADMIT ONE</text>
<path d="M44 44" />${star(82, 22, 7)}${star(18, 80, 5, C.red)}`;
M.ski = () => `<path d="M0 90L60 20l40 70z" fill="${C.snow}" stroke="#bcd0e2"/><path d="M60 20l-12 14 6 2 6-6 6 8 6-4z" fill="${C.ice}"/>
<path d="M14 92l30-56M24 92l26-56" stroke="${C.red}" stroke-width="3" stroke-linecap="round"/>
<path d="M66 84l8-22M78 84l2-24" stroke="${C.ink}" stroke-width="2"/>
<path d="M26 22l-4 8h8z" fill="${C.green}"/><path d="M84 30l-5 10h10z" fill="${C.green}"/><path d="M90 46l-4 8h8z" fill="${C.pine}"/>${flake(16, 12, 5, C.sky)}`;
M.inspect = () => `<rect x="14" y="34" width="44" height="34" rx="4" fill="${C.cream}" stroke="${C.tan}" stroke-width="2"/>
<path d="M22 44h28M22 52h22M22 60h26" stroke="#b9a98a" stroke-width="2"/><path d="M50 22l4 12h-8z" fill="${C.green}"/>
<path d="M62 56l8 8 16-20" stroke="${C.green}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="56" y="72" width="30" height="16" rx="2" fill="${C.sky}"/><circle cx="64" cy="88" r="4" fill="${C.ink}"/><circle cx="78" cy="88" r="4" fill="${C.ink}"/><rect x="62" y="64" width="12" height="8" fill="${C.red}"/>`;
M.morning = () => `<circle cx="74" cy="26" r="12" fill="${C.goldL}"/><path d="M74 6v4M74 42v4M54 26h4M90 26h4M60 12l3 3M85 37l3 3M88 12l-3 3M63 37l-3 3" stroke="${C.gold}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M0 70q30-16 60-6t40-4v40H0z" fill="${C.snow}" stroke="#c9d8e6"/>
<path d="M14 72V50l14-10 14 10v22z" fill="${C.red}"/><path d="M10 52l18-14 18 14" stroke="${C.snow}" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="24" y="58" width="8" height="14" fill="${C.cream}"/>
<path d="M50 80l8-24 8 24z" fill="${C.green}"/><path d="M76 84l6-18 6 18z" fill="${C.pine}"/>`;

// Which drawing goes with each story's `art` key.
export const ART_FOR = {
  cookies: 'cookies', stockings: 'stockings', snowman: 'snowman', sweater: 'sweater', gingerbread: 'gingerman', letters: 'letter',
  carolers: 'carolers', tree: 'car', pajamas: 'pajamas', mittens: 'mitten', advent: 'advent', pageant: 'angel', train: 'train',
  workshop: 'workshop', recipes: 'recipes', lights: 'lights', skating: 'skate', wrapping: 'wrapping', candy: 'candy', cocoa: 'mug',
  secretsanta: 'gift', sledding: 'sled', reindeer: 'reindeer', library: 'book', market: 'market', inn: 'inn', choir: 'choir',
  ornaments: 'ornament', mailroom: 'mail', parade: 'parade', petphotos: 'pet', farmchores: 'farm', station: 'station',
  gingerbreadcomp: 'gingerman', snowflakes: 'science', nutcracker: 'ballet', raffle: 'raffle', skirace: 'ski', inspection: 'inspect', morning: 'morning',
};

export const motif = (key, size = 120, extra = '') => {
  const draw = M[ART_FOR[key] || key] || M.tree;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" ${extra}>${draw()}</svg>`;
};
export const MOTIFS = Object.keys(M);
export { star, flake, holly };
