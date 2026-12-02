// Lo sfondo dell'albero: una baita di legno con il camino acceso (calze sul mantello) e la finestra con la neve. È tenue
// (una velatura crema sopra) per non distrarre dall'albero; di notte si scurisce e restano solo le luci dell'albero.
// Ancorato in basso: il pavimento sta sempre sotto l'albero, qualunque sia l'altezza dello schermo.
export function SfondoBaita({ notte }: { notte: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 390 664" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <linearGradient id="bt-muro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#efd8b0"/><stop offset="1" stopColor="#e3c595"/></linearGradient>
          <linearGradient id="bt-pav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c99660"/><stop offset="1" stopColor="#a97443"/></linearGradient>
          <radialGradient id="bt-luce" cx="75" cy="440" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffb347" stopOpacity=".55"/><stop offset=".55" stopColor="#ffc46b" stopOpacity=".18"/><stop offset="1" stopColor="#ffc46b" stopOpacity="0"/></radialGradient>
          <pattern id="bt-assi" width="390" height="44" patternUnits="userSpaceOnUse">
            <path d="M0 43h390" stroke="#c9a574" strokeWidth="2.2"/><path d="M0 44h390" stroke="#fff" strokeOpacity=".25" strokeWidth="1"/>
            <path d="M70 0v43M230 0v43" stroke="#d3b283" strokeWidth="1.2" opacity=".7"/>
            <ellipse cx="140" cy="22" rx="5" ry="3" fill="#cfa979" opacity=".7"/><ellipse cx="318" cy="14" rx="4" ry="2.6" fill="#cfa979" opacity=".7"/>
          </pattern>
          <clipPath id="bt-fuoco"><path d="M34 520V404q42-46 84 0V520z"/></clipPath>
        </defs>
        <rect width="390" height="664" fill="url(#bt-muro)"/>
        <rect width="390" height="526" fill="url(#bt-assi)"/>
        {/* pavimento */}
        <rect y="522" width="390" height="142" fill="url(#bt-pav)"/>
        <rect y="516" width="390" height="10" fill="#8a5a2f"/><rect y="516" width="390" height="2" fill="#b98250"/>
        <g stroke="#8f6137" strokeOpacity=".55" strokeWidth="1.6"><path d="M0 560H390M0 606H390M0 654H390"/><path d="M60 522l-34 142M170 522l-14 142M280 522l10 142M370 522l40 142"/></g>
        {/* finestra con la neve */}
        <g transform="translate(262 118)">
          <rect x="-8" y="-8" width="116" height="136" rx="6" fill="#8a5a2f"/>
          <rect width="100" height="120" rx="3" fill="#cfe3ef"/>
          <path d="M0 120l24-30 18 14 26-34 32 26v24z" fill="#f7fbfd"/>
          <path d="M30 70l9-26 9 26zM60 76l7-20 7 20z" fill="#587a64"/>
          <g fill="#fff" opacity=".9"><circle cx="14" cy="18" r="2"/><circle cx="48" cy="30" r="2.2"/><circle cx="80" cy="14" r="2"/><circle cx="66" cy="52" r="1.8"/><circle cx="22" cy="58" r="1.8"/><circle cx="90" cy="64" r="2"/></g>
          <path d="M50 0V120M0 60H100" stroke="#8a5a2f" strokeWidth="6"/>
          <rect x="-12" y="118" width="124" height="9" rx="3" fill="#a06c3b"/>
        </g>
        {/* camino */}
        <rect width="390" height="664" fill="url(#bt-luce)"/>
        <g>
          <rect x="4" y="308" width="146" height="214" rx="6" fill="#b9a68b"/>
          <g stroke="#9b8868" strokeWidth="1.6" fill="none" opacity=".8"><path d="M4 350h146M4 392h146M4 434h146M4 476h146"/><path d="M40 308v42M100 350v42M60 392v42M120 434v42M32 476v46"/></g>
          <path d="M34 520V404q42-46 84 0V520z" fill="#2a1a12"/>
          <g clipPath="url(#bt-fuoco)">
            <rect x="34" y="380" width="84" height="140" fill="#ff9a2e" opacity=".25"/>
            <path d="M52 520q-8-34 6-52q4 14 12 8q-6-26 10-48q14 26 6 46q8-4 10-14q14 28 2 60z" fill="#ff7a1a"/>
            <path d="M62 520q-4-24 6-38q4 10 10 6q0-16 8-26q12 20 4 34q6-2 8-10q8 20 0 34z" fill="#ffc83a"/>
            <path d="M72 520q-2-14 4-22q4 6 8 2q8 10 2 20z" fill="#fff2a8"/>
            <rect x="40" y="506" width="72" height="12" rx="6" fill="#5a3818"/><rect x="48" y="498" width="60" height="10" rx="5" fill="#74491f"/>
          </g>
          <rect x="-6" y="288" width="168" height="22" rx="4" fill="#7a4b26"/><rect x="-6" y="288" width="168" height="5" rx="2" fill="#a06c3b"/>
          {/* calze */}
          <g>
            <path d="M26 310h20v34q0 14-14 14q-8 0-8-10z" fill="#d9381e"/><rect x="24" y="308" width="24" height="9" rx="3" fill="#f6ecd5"/>
            <path d="M70 310h20v28q0 16-16 16q-6 0-6-10z" fill="#2f7a46"/><rect x="68" y="308" width="24" height="9" rx="3" fill="#f6ecd5"/>
            <path d="M112 310h20v34q0 14-14 14q-8 0-8-10z" fill="#e9a81c"/><rect x="110" y="308" width="24" height="9" rx="3" fill="#f6ecd5"/>
          </g>
          {/* ghirlanda sul mantello */}
          <path d="M0 290q40 14 80 0t84 4" stroke="#2f6b3d" strokeWidth="7" fill="none" strokeLinecap="round"/>
          <g fill="#e5481e"><circle cx="30" cy="298" r="3.2"/><circle cx="82" cy="294" r="3.2"/><circle cx="130" cy="296" r="3.2"/></g>
        </g>
        {/* tappeto */}
        <ellipse cx="195" cy="600" rx="170" ry="26" fill="#9e3a24" opacity=".8"/><ellipse cx="195" cy="600" rx="150" ry="20" fill="none" stroke="#f3e8cf" strokeWidth="2" strokeDasharray="7 6" opacity=".8"/>
        {/* velatura per non distrarre */}
        <rect width="390" height="664" fill="#f5e9cf" opacity=".22"/>
      </svg>
      
      <div className="absolute inset-0 bg-[#0d1a11] transition-opacity duration-500" style={{ opacity: notte ? 0.93 : 0 }} />
    </div>
  );
}
