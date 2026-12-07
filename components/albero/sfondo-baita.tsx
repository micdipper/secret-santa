// Lo sfondo dell'albero: una baita di legno con il camino e la finestra con la neve, in due versioni che si sfumano una
// nell'altra quando si passa dal giorno alla notte.
//  · GIORNO: il camino è spento e dalla finestra entra il sole (un fascio di luce chiara arriva sul pavimento);
//  · NOTTE: il camino è acceso e fa una luce calda che balla piano; dalla finestra la luna manda un filo di luce fredda.
// È tenue per non distrarre dall'albero. Ancorato in basso: il pavimento sta sempre sotto l'albero, qualunque sia l'altezza
// dello schermo. (Il tappeto sotto l'albero non è qui: lo disegna l'albero stesso.)
const FINESTRA = "translate(262 118)";

function Scena({ notte }: { notte: boolean }) {
  const id = notte ? "n" : "g";
  const c = notte
    ? { muro1: "#22303d", muro2: "#16222c", assi: "#0f1a22", assiChiare: "#2c3d4b", pav1: "#4a3526", pav2: "#33241a", pavLinee: "#241810", zoc: "#1a120c", zocL: "#3a2a1d", pietra: "#4b4a52", pietraL: "#3a3942", mantello: "#3f2a18", mantelloL: "#5a3d24", cielo: "#0f1a33", neve: "#c9d6ea", telaio: "#4a3220", albero: "#2a4a3a" }
    : { muro1: "#efd8b0", muro2: "#e3c595", assi: "#c9a574", assiChiare: "#d3b283", pav1: "#c99660", pav2: "#a97443", pavLinee: "#8f6137", zoc: "#8a5a2f", zocL: "#b98250", pietra: "#b9a68b", pietraL: "#9b8868", mantello: "#7a4b26", mantelloL: "#a06c3b", cielo: "#cfe3ef", neve: "#f7fbfd", telaio: "#8a5a2f", albero: "#587a64" };
  return (
    <svg viewBox="0 0 390 664" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-muro`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.muro1} /><stop offset="1" stopColor={c.muro2} /></linearGradient>
        <linearGradient id={`${id}-pav`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.pav1} /><stop offset="1" stopColor={c.pav2} /></linearGradient>
        <pattern id={`${id}-assi`} width="390" height="44" patternUnits="userSpaceOnUse">
          <path d="M0 43h390" stroke={c.assi} strokeWidth="2.2" />
          <path d="M70 0v43M230 0v43" stroke={c.assiChiare} strokeWidth="1.2" opacity=".7" />
          <ellipse cx="140" cy="22" rx="5" ry="3" fill={c.assi} opacity=".5" /><ellipse cx="318" cy="14" rx="4" ry="2.6" fill={c.assi} opacity=".5" />
        </pattern>
        <radialGradient id={`${id}-fuoco`} cx="75" cy="450" r="230" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffb347" stopOpacity=".7" /><stop offset=".5" stopColor="#ffa43a" stopOpacity=".24" /><stop offset="1" stopColor="#ffa43a" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}-sole`} cx="330" cy="160" r="90" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff3b0" stopOpacity=".95" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}-luna`} cx="318" cy="150" r="80" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#dbe6ff" stopOpacity=".55" /><stop offset="1" stopColor="#dbe6ff" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-fascio`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={notte ? "#c6d8ff" : "#fff1b0"} stopOpacity={notte ? ".16" : ".34"} /><stop offset="1" stopColor={notte ? "#c6d8ff" : "#fff1b0"} stopOpacity="0" /></linearGradient>
        <clipPath id={`${id}-bocca`}><path d="M34 520V404q42-46 84 0V520z" /></clipPath>
      </defs>
      <rect width="390" height="664" fill={`url(#${id}-muro)`} />
      <rect width="390" height="526" fill={`url(#${id}-assi)`} />
      {/* pavimento */}
      <rect y="522" width="390" height="142" fill={`url(#${id}-pav)`} />
      <rect y="516" width="390" height="10" fill={c.zoc} /><rect y="516" width="390" height="2" fill={c.zocL} />
      <g stroke={c.pavLinee} strokeOpacity=".55" strokeWidth="1.6"><path d="M0 560H390M0 606H390M0 654H390" /><path d="M60 522l-34 142M170 522l-14 142M280 522l10 142M370 522l40 142" /></g>

      {/* il fascio che entra dalla finestra e arriva sul pavimento (sole di giorno, luna di notte) */}
      <path d="M262 232L362 232L300 560L170 600Z" fill={`url(#${id}-fascio)`} />
      <path d="M180 548L296 536L318 590L150 604Z" fill={notte ? "#c6d8ff" : "#fff1b0"} opacity={notte ? 0.07 : 0.22} />

      {/* finestra */}
      <g transform={FINESTRA}>
        <rect x="-8" y="-8" width="116" height="136" rx="6" fill={c.telaio} />
        <rect width="100" height="120" rx="3" fill={c.cielo} />
        {notte ? (
          <g>
            <g fill="#fff">{[[14, 16, 1.4], [40, 30, 1.2], [26, 56, 1.1], [86, 22, 1.2], [70, 66, 1], [54, 10, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity=".85" />)}</g>
            <circle cx="56" cy="40" r="15" fill="#eef3ff" /><circle cx="63" cy="35" r="13" fill={c.cielo} />
          </g>
        ) : (
          <g>
            <circle cx="68" cy="34" r="12" fill="#fff6c0" />
            <g stroke="#fff3b0" strokeWidth="2" strokeLinecap="round" opacity=".8">{[0, 45, 90, 135, 180, 225, 270, 315].map((g) => <path key={g} d={`M${68 + Math.cos((g * Math.PI) / 180) * 17} ${34 + Math.sin((g * Math.PI) / 180) * 17}L${68 + Math.cos((g * Math.PI) / 180) * 24} ${34 + Math.sin((g * Math.PI) / 180) * 24}`} />)}</g>
          </g>
        )}
        <path d="M0 120l24-30 18 14 26-34 32 26v24z" fill={c.neve} />
        <path d="M30 70l9-26 9 26zM60 76l7-20 7 20z" fill={c.albero} />
        <path d="M50 0V120M0 60H100" stroke={c.telaio} strokeWidth="6" />
        <rect x="-12" y="118" width="124" height="9" rx="3" fill={c.mantelloL} />
      </g>
      {notte && <circle cx="318" cy="150" r="80" fill={`url(#${id}-luna)`} />}
      {!notte && <circle cx="330" cy="160" r="90" fill={`url(#${id}-sole)`} opacity=".5" />}

      {/* camino: di giorno spento, di notte acceso (la luce calda balla piano) */}
      <g>
        <rect x="4" y="308" width="146" height="214" rx="6" fill={c.pietra} />
        <g stroke={c.pietraL} strokeWidth="1.6" fill="none" opacity=".8"><path d="M4 350h146M4 392h146M4 434h146M4 476h146" /><path d="M40 308v42M100 350v42M60 392v42M120 434v42M32 476v46" /></g>
        <path d="M34 520V404q42-46 84 0V520z" fill="#2a1a12" />
        <g clipPath={`url(#${id}-bocca)`}>
          {notte ? (
            <g>
              <rect x="34" y="380" width="84" height="140" fill="#ff9a2e" opacity=".3" />
              <path d="M52 520q-8-34 6-52q4 14 12 8q-6-26 10-48q14 26 6 46q8-4 10-14q14 28 2 60z" fill="#ff7a1a" />
              <path d="M62 520q-4-24 6-38q4 10 10 6q0-16 8-26q12 20 4 34q6-2 8-10q8 20 0 34z" fill="#ffc83a" />
              <path d="M72 520q-2-14 4-22q4 6 8 2q8 10 2 20z" fill="#fff2a8" />
            </g>
          ) : (
            <g>
              <path d="M44 520q10-10 22-4t24-2 22 6v8H44z" fill="#4a4a4a" opacity=".55" />
              <path d="M52 516l8-6 6 6M82 514l6-5 7 6" stroke="#6a6a6a" strokeWidth="2" fill="none" />
            </g>
          )}
          <rect x="40" y="506" width="72" height="12" rx="6" fill={notte ? "#5a3818" : "#3f2c1c"} /><rect x="48" y="498" width="60" height="10" rx="5" fill={notte ? "#74491f" : "#52381f"} />
        </g>
        <rect x="-6" y="288" width="168" height="22" rx="4" fill={c.mantello} /><rect x="-6" y="288" width="168" height="5" rx="2" fill={c.mantelloL} />
        {/* calze */}
        <path d="M26 310h20v34q0 14-14 14q-8 0-8-10z" fill="#d9381e" /><rect x="24" y="308" width="24" height="9" rx="3" fill="#f6ecd5" />
        <path d="M70 310h20v28q0 16-16 16q-6 0-6-10z" fill="#2f7a46" /><rect x="68" y="308" width="24" height="9" rx="3" fill="#f6ecd5" />
        <path d="M112 310h20v34q0 14-14 14q-8 0-8-10z" fill="#e9a81c" /><rect x="110" y="308" width="24" height="9" rx="3" fill="#f6ecd5" />
        {/* ghirlanda sul mantello */}
        <path d="M0 290q40 14 80 0t84 4" stroke="#2f6b3d" strokeWidth="7" fill="none" strokeLinecap="round" />
        <g fill="#e5481e"><circle cx="30" cy="298" r="3.2" /><circle cx="82" cy="294" r="3.2" /><circle cx="130" cy="296" r="3.2" /></g>
      </g>
      {/* il bagliore del camino (solo di notte): sul muro e sul pavimento, balla piano */}
      {notte && (
        <circle cx="75" cy="450" r="230" fill={`url(#${id}-fuoco)`}>
          <animate attributeName="opacity" values=".85;1;.8;.95;.85" dur="3.4s" repeatCount="indefinite" />
        </circle>
      )}
      {/* velatura crema per non distrarre (solo di giorno) */}
      {!notte && <rect width="390" height="664" fill="#f5e9cf" opacity=".22" />}
    </svg>
  );
}

export function SfondoBaita({ notte }: { notte: boolean }) {
  return (
    <div data-resta className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <Scena notte={false} />
      <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: notte ? 1 : 0 }}><Scena notte /></div>
    </div>
  );
}
