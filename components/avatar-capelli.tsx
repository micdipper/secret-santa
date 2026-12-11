// I tagli di capelli del personaggio (disegnati da noi in SVG, viewBox 0 0 100 100).
// Ogni taglio ha due parti: "dietro" (sta dietro la testa) e "davanti". Il numero è quello salvato nei personaggi:
// i tagli nuovi vanno sempre IN CODA e non si riordina mai (elenco dei nomi: NOMI_CAPELLI in avatar.tsx).

export function Capelli({ stile, c, dietro }: { stile: number; c: string; dietro: boolean }) {
  // "dietro" = la parte che sta dietro la testa
  switch (stile) {
    case 0: // corti
      return dietro ? null : <path d="M30 40c0-14 9-22 20-22s20 8 20 22c-4-6-9-9-14-9-3 3-9 5-16 4-4 0-7 2-10 5z" fill={c} />;
    case 1: // caschetto
      return dietro ? (
        <path d="M27 42c0-16 10-24 23-24s23 8 23 24v16c0 3-3 5-6 5H33c-3 0-6-2-6-5z" fill={c} />
      ) : (
        <path d="M29 42c0-14 9-22 21-22s21 8 21 22c-8-1-15-4-19-9-4 5-12 8-23 9z" fill={c} />
      );
    case 2: // lunghi
      return dietro ? (
        <path d="M26 42c0-16 11-24 24-24s24 8 24 24v30c0 3-3 4-6 4H32c-3 0-6-1-6-4z" fill={c} />
      ) : (
        <path d="M29 44c0-15 9-24 21-24s21 9 21 24c-3-9-10-14-21-14S32 35 29 44z" fill={c} />
      );
    case 3: // chignon
      return dietro ? (
        <circle cx="50" cy="16" r="9" fill={c} />
      ) : (
        <path d="M30 41c0-13 9-21 20-21s20 8 20 21c-5-7-12-10-20-10s-15 3-20 10z" fill={c} />
      );
    case 4: // ricci
      return (
        <g fill={c}>
          {(dietro
            ? [[30, 46], [70, 46], [28, 56], [72, 56]]
            : [[34, 30], [42, 24], [50, 22], [58, 24], [66, 30], [30, 38], [70, 38]]
          ).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={dietro ? 7 : 8} />
          ))}
        </g>
      );
    case 5: // pelato (era "rasati"): niente capelli, solo un riflesso di luce sulla testa
      return dietro ? null : <ellipse cx="42" cy="27" rx="6" ry="3" transform="rotate(-25 42 27)" fill="#fff" opacity=".35" />;
    case 6: // cresta
      return dietro ? null : (
        <g fill={c}>
          <path d="M31 40c1-12 9-19 19-19s18 7 19 19c-6-4-12-6-19-6s-13 2-19 6z" opacity=".45" />
          <path d="M43 32l-1-14 5 7 2-15 4 13 4-11 1 14 4-6-2 14c-5-3-12-4-17-2z" />
        </g>
      );
    case 7: // afro
      return dietro ? (
        <circle cx="50" cy="36" r="29" fill={c} />
      ) : (
        <path d="M30 43c0-14 9-22 20-22s20 8 20 22c-5-6-12-9-20-9s-15 3-20 9z" fill={c} />
      );
    case 8: // ciuffo
      return dietro ? null : (
        <path d="M30 43c-2-14 5-25 18-27 9-2 16 1 21-5 4 7 2 15-4 19 3 3 5 7 5 13-6-7-13-10-21-10-8 0-14 3-19 10z" fill={c} />
      );
    case 9: // codini
      return dietro ? (
        <g fill={c}>
          <ellipse cx="22" cy="54" rx="7" ry="12" transform="rotate(18 22 54)" />
          <ellipse cx="78" cy="54" rx="7" ry="12" transform="rotate(-18 78 54)" />
          <circle cx="27" cy="43" r="3" fill="#e5481e" />
          <circle cx="73" cy="43" r="3" fill="#e5481e" />
        </g>
      ) : (
        <path d="M30 41c0-13 9-21 20-21s20 8 20 21c-4-5-9-8-14-8l-6 4-6-4c-5 0-10 3-14 8z" fill={c} />
      );
    case 10: // treccia
      return dietro ? (
        <g fill={c}>
          <path d="M27 44c0-16 10-25 23-25s23 9 23 25v6H27z" />
          {[52, 60, 68, 76, 84].map((y, i) => (
            <ellipse key={y} cx={68 - i * 0.5} cy={y} rx="6" ry="5" />
          ))}
        </g>
      ) : (
        <path d="M29 44c0-15 9-24 21-24s21 9 21 24c-6-8-16-12-30-10-5 2-9 5-12 10z" fill={c} />
      );
    case 11: // spettinati
      return dietro ? null : (
        <path d="M30 42l-3-12 8 2-1-11 8 5 4-10 5 9 6-8 2 10 8-5-2 10 8-1-3 11c-5-8-12-11-20-11s-15 3-20 11z" fill={c} />
      );
    case 13: // Esplosione (premio del gioco 2): mullet spettinato, frangetta corta e dritta, punte in alto, ciocche lisce lunghe ai lati
      return dietro ? (
        <g>
          {/* punte spettinate che spuntano dietro la testa (ondeggiano appena) */}
          <path className="esplosione" d="M29 36L20 27l10 1-4-12 10 7 1-14 7 11 5-14 4 14 7-12 1 14 9-8-3 12 10-2-8 10z" fill={c} />
          {/* massa dietro le spalle */}
          <path d="M28 42c0-14 10-22 22-22s22 8 22 22v20H28z" fill={c} />
        </g>
      ) : (
        <g fill={c}>
          {/* calotta con la frangetta corta, dritta e sfilata */}
          <path d="M29 41c0-14 9-22 21-22s21 8 21 22l-2-4-3 1.4-2.6-1.8-2.6 1.6-2.8-1.7-2.8 1.6-2.8-1.6-2.8 1.6-2.8-1.6-2.8 1.7-2.6-1.6-2.6 1.8L31 37z" />
          {/* radici più scure */}
          <path d="M33 30c4-6 10-9 17-9s13 3 17 9c-5-3-11-4-17-4s-12 1-17 4z" fill="#000" opacity=".18" />
          {/* ciocche lunghe e lisce ai lati del viso, punte sfilate */}
          <path d="M29 38c-3 6-4 16-4 28l-1 30 3-4 2 5 2-6 2 4 1-28c0-10 1-19 2-26z" />
          <path d="M71 38c3 6 4 16 4 28l1 30-3-4-2 5-2-6-2 4-1-28c0-10-1-19-2-26z" />
        </g>
      );
    case 14: // Riga in mezzo (dalla foto di riferimento): onde scompigliate, riga al centro, due tende a "S" che scendono dalla riga, si aprono verso le tempie e finiscono in una punta sulle sopracciglia; ciocche che escono ai lati
      return dietro ? (
        <path d="M25 46c-1-15 9-26 25-26s26 11 25 26l1.5 4-3 1 1 4-4-1-2 3-3-3H39l-3 3-2-3-4 1 1-4-3-1z" fill={c} />
      ) : (
        <g>
          <path d="M50 16C34 14 23 24 24 39C24.5 46 26 52 28.5 57L31 50 29.5 46C31 44.6 33 43.6 35.2 43C37.4 40.4 35.4 37.4 37.4 34C39.6 29.6 44.6 26.4 50 26Z" fill={c} />
          <path d="M50 16C66 14 77 24 76 39C75.5 46 74 52 71.5 57L69 50 70.5 46C69 44.6 67 43.6 64.8 43C62.6 40.4 64.6 37.4 62.6 34C60.4 29.6 55.4 26.4 50 26Z" fill={c} />
          {/* ciocche che escono sui lati */}
          <path d="M24 40l-3.6 3.6 4.6.4zM76 40l3.6 3.6-4.6.4zM25.4 49l-3 4.4 4.2-.8zM74.6 49l3 4.4-4.2-.8z" fill={c} />
          {/* la riga e le onde (filo più scuro), che seguono la curva a S */}
          <path d="M50 16v10M43 18c-7 2-11 8-12 15M57 18c7 2 11 8 12 15M44 24c-4 2-7 5-8.5 9.5M56 24c4 2 7 5 8.5 9.5" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      );
    case 16: // Mullet riccio (maschile): riccioli sopra con la frangia, ai lati corti, dietro la nuca più lunga
      return dietro ? (
        <g fill={c}>
          <path d="M28 44c0-14 10-24 22-24s22 10 22 24v14H28z" />
          {[[29, 56, 6], [71, 56, 6], [32, 64, 5.5], [68, 64, 5.5], [40, 67, 5], [50, 68, 5], [60, 67, 5]].map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      ) : (
        <g fill={c}>
          <path d="M29 43c0-13 9-21 21-21s21 8 21 21c-3-5-7-8-12-9-6 4-14 4-18 0-5 1-9 4-12 9z" />
          {[[33, 33, 5.5], [40, 26, 6.5], [49, 23, 6.5], [58, 25, 6.5], [66, 32, 5.5], [30, 40, 4.5], [70, 40, 4.5], [38, 36, 4], [47, 34.5, 4], [56, 35, 4], [63, 37, 4]].map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case 17: // Pompadour (maschile): alto e sollevato sulla fronte con l'onda, ai lati corto
      return dietro ? null : (
        <g>
          <path d="M30 41C28 28 36 18 49 15C60 12 70 17 71 29C71.5 33 71 37 70 41C67 35 62 31 56 29C50 28 44 30 40 33C36 35 32 38 30 41Z" fill={c} />
          <path d="M39 22c4-4 11-6 17-5M44 26c4-2 9-3 14-2" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 18: // Man bun (maschile): capelli raccolti in cima in uno chignon con l'elastico
      return dietro ? (
        <g fill={c}>
          <circle cx="50" cy="15" r="8.5" />
          <circle cx="47.6" cy="13" r="2.4" fill="#000" opacity=".15" />
        </g>
      ) : (
        <g>
          <path d="M29.5 42c0-13 8-21 20.5-21s20.5 8 20.5 21c-3-6-7-10-12-12-5-1-9-1-16 0-6 2-10 6-13 12z" fill={c} />
          <path d="M42 22.4c5.4 1.6 10.6 1.6 16 0" fill="none" stroke="#e5481e" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 19: // Frangia dritta (maschile): frangia a scodella, dritta sulla fronte, copre le tempie
      return dietro ? (
        <path d="M27 46c0-15 10-26 23-26s23 11 23 26v6H27z" fill={c} />
      ) : (
        <path d="M29 47C26 31 36 20 50 20S74 31 71 47L68.5 47c0-4-.5-7-1.5-8.5C60 40 40 40 33 38.5 32 40 31.5 43 31.5 47z" fill={c} />
      );
    case 20: // Sfumato (maschile): ai lati cortissimo che sfuma, sopra corto e voluminoso
      return dietro ? null : (
        <g fill={c}>
          <path d="M32 37C30 25 38 17 50 17s20 8 18 20c-2-3-5-6-9-7-6-2-12-2-18 0-4 1-7 4-9 7z" />
          <path d="M30 45c-.6-4 0-8 2-12l1.2 2.4c-1 3-1.2 6-.6 9.6zM70 45c.6-4 0-8-2-12l-1.2 2.4c1 3 1.2 6 .6 9.6z" opacity=".45" />
          <path d="M40 20c3-2 8-3 12-2.4" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 21: // Pixie riccio (femminile): riccioli corti, frangetta mossa di lato e ciocche davanti alle orecchie
      return dietro ? (
        <g fill={c}>
          {[[31, 54, 4.2], [69, 54, 4.2], [36, 58, 3.5], [64, 58, 3.5]].map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      ) : (
        <g fill={c}>
          <path d="M30 44c-1-13 8-22 20-22s21 9 20 22c-3-4-6-7-9-8-5 3-10 4-16 3-4 1-8 3-10 5z" />
          {[[34, 30, 5], [41, 24, 5.5], [50, 22, 5.5], [59, 24, 5.5], [67, 30, 5], [30, 40, 4.5], [70, 39, 4.5], [38, 36, 4], [46, 35, 4], [54, 34, 4], [62, 35, 4], [30.5, 51, 3], [69.5, 51, 3]].map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      );
    case 22: // Shag a tendina (femminile): sfilato lungo fino alle spalle, frangia a tendina con la riga in mezzo
      return dietro ? (
        <path d="M25 44c0-16 11-26 25-26s25 10 25 26c0 12 2 22 5 32l-5-3-2 5-3-5-3 4-3-4H40l-3 4-3-4-3 5-2-5-5 3c3-10 5-20 5-32z" fill={c} />
      ) : (
        <g>
          <path d="M50 20C40 19 30 25 28.5 38C27.5 44 28 50 29.5 56C32 52 34 47 36.5 42C40 36 45 32 50 31Z" fill={c} />
          <path d="M50 20C60 19 70 25 71.5 38C72.5 44 72 50 70.5 56C68 52 66 47 63.5 42C60 36 55 32 50 31Z" fill={c} />
          <path d="M45 22c-6 2-10 7-11 14M55 22c6 2 10 7 11 14M31 44c-1 4-1 7-1 10M69 44c1 4 1 7 1 10" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="1" strokeLinecap="round" />
        </g>
      );
    case 23: // Lob a onde (femminile): lungo fino alle spalle, ondulato, riga di lato
      return dietro ? (
        <path d="M26 44c0-16 10-26 24-26s24 10 24 26c0 8 1 16 4 22 1 3 0 6-4 6l-3-2-2 4-3-3-3 3-2-3H40l-2 3-3-3-3 3-2-4-3 2c-4 0-5-3-4-6 3-6 4-14 4-22z" fill={c} />
      ) : (
        <g>
          <path d="M29 48C26 31 35 19 50 19C64 19 73 29 71 48C69 40 66 35 60 31C52 36 40 36 33 40C31 43 30 45 29 48Z" fill={c} />
          <path d="M60 31c-2 4-3 8-3 12M36 26c-3 3-4 6-4 10" fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="1" strokeLinecap="round" />
        </g>
      );
    case 24: // Coda alta (femminile): capelli tirati indietro e raccolti in alto con l'elastico, la coda cade di lato
      return dietro ? (
        <g>
          <path d="M54 23c11-7 22-4 23 7 1 10-4 20-8 30 0 3-3 5-5 3-2-2 2-8 2-14 0-8-6-10-12-8z" fill={c} />
          <circle cx="55" cy="22.5" r="3.6" fill="#e5481e" />
        </g>
      ) : (
        <path d="M29.5 42c0-13 8-21 20.5-21 12 0 20 7 20.5 20-3-5-7-8-12-9-8 4-18 4-23 1-3 1-5 4-6 9z" fill={c} />
      );
    case 25: // Due chignon (femminile): due ciambelle sopra le tempie e la riga in mezzo
      return dietro ? (
        <g fill={c}>
          <circle cx="31" cy="22" r="8.5" />
          <circle cx="69" cy="22" r="8.5" />
          <circle cx="29" cy="20" r="2.2" fill="#000" opacity=".15" />
          <circle cx="67" cy="20" r="2.2" fill="#000" opacity=".15" />
        </g>
      ) : (
        <g>
          <path d="M30 42c0-13 9-21 20-21s20 8 20 21c-4-5-9-9-14-10-3 1-4 2-6 2-2 0-3-1-6-2-5 1-10 5-14 10z" fill={c} />
          <path d="M50 22v10" stroke="#000" strokeOpacity=".2" strokeWidth="1" strokeLinecap="round" />
          <circle cx="36.5" cy="27.5" r="2" fill="#e5481e" />
          <circle cx="63.5" cy="27.5" r="2" fill="#e5481e" />
        </g>
      );
    case 26: // Hijab (femminile): velo aderente al viso che copre un po' la fronte; il drappeggio parte da sopra le spalle (punte in alto ai lati) e scende a U sul busto, con un lembo che passa in diagonale sul petto. Il colore è quello del velo (COLORI_VELO), non dei capelli
      return dietro ? null : (
        <g>
          {/* testa e spalle: un'unica sagoma, con l'apertura sul viso */}
          <path
            fillRule="evenodd"
            fill={c}
            d="M50 19C36 19 26 28 26 43c0 9 3 17 9 23C30 68 24 72 20 79c-2 3-1 6 2 7C25 93 37 98 50 98s25-5 28-12c3-1 4-4 2-7C76 72 70 69 65 66c4-6 9-14 9-23 0-14-10-24-24-24zM50 30c-10 0-17 6-17 16 0 11 7 18 17 18s17-7 17-18c0-10-7-16-17-16z"
          />
          {/* lembo in diagonale sul petto, con la sua ombra */}
          <path d="M34 67C44 76 58 75 66 69c6 2 10 5 12 9-2 9-14 20-28 20-12 0-22-6-27-14 4-4 7-12 11-17z" fill="#000" opacity=".2" transform="translate(0 1.6)" />
          <path d="M34 67C44 76 58 75 66 69c6 2 10 5 12 9-2 9-14 20-28 20-12 0-22-6-27-14 4-4 7-12 11-17z" fill={c} />
          {/* bordo del viso, ombra sotto il mento, luce sulla fronte */}
          <path d="M50 30c-10 0-17 6-17 16 0 11 7 18 17 18s17-7 17-18c0-10-7-16-17-16z" fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="1.2" />
          <path d="M36 62c4 8 24 8 28 0v3c-6 5-22 5-28 0z" fill="#000" opacity=".3" />
          {/* pieghe a U e luci sulle spalle */}
          <g fill="none" strokeLinecap="round">
            <path d="M36 70C46 79 60 79 72 74M27 83c5 8 14 12 23 12s18-4 23-12M42 77c-3 6-8 11-13 14M58 79c3 5 8 9 14 11" stroke="#000" strokeOpacity=".22" strokeWidth="1.1" />
            <path d="M40 72c6 4 14 5 22 3M23 77c3-4 8-6 13-6M77 77c-3-4-8-6-13-6M36 27c4-5 9-7 14-7" stroke="#fff" strokeOpacity=".3" strokeWidth="1" />
          </g>
        </g>
      );
    case 15: // Bigodini (premio: CAPELLI_BIGODINI in avatar.tsx)
      return dietro ? null : <Bigodini c={c} />;
    default: // super (premio): punte enormi a ventaglio
      return dietro ? (
        <g>
          <path d="M31 52L6 48l20-8L3 28l25 1-12-19 22 11 3-19 12 16 12-15 2 19 20-10-10 18 24 2-21 11 18 9-24 4z" fill={c} />
          {/* riflessi grigi su un lato delle punte */}
          <path d="M32 26L18 13l17 9zM42 21l-1-14 5 13zM8 30l20 1-17 2zM65 25l8-9-4 11z" fill="#fff" opacity=".22" />
        </g>
      ) : (
        <g>
          <path d="M29 44c-1-13 8-22 21-22s22 9 21 22l-6-6 1 9-7-9-2 7-5-9-3 8-4-9-3 8-3-7-3 8-1-8z" fill={c} />
          <path d="M36 35l-2 8 3-6zM48 31l-2 8 3-6z" fill="#fff" opacity=".22" />
        </g>
      );
  }
}

// Bigodini (premio del gioco La tombola): chioma piena con i rulli colorati; il colore è quello dei capelli
function Bigodini({ c }: { c: string }) {
  const rulli: [number, number, number, string][] = [[33, 31, -52, "#f4a9c4"], [37.5, 22, -30, "#7fd3ff"], [46, 17.5, -8, "#f6c94a"], [56, 17.5, 10, "#9dff8a"], [64, 22, 32, "#f4a9c4"], [68, 31, 52, "#7fd3ff"], [50, 25, 0, "#f6c94a"]];
  return (
    <g>
      <path d="M26 50c-4-22 7-34 24-34s28 12 24 34c-1-6-4-11-8-14-4 3-9 4-16 4s-12-1-16-4c-4 3-7 8-8 14z" fill={c} />
      <circle cx="28.5" cy="55" r="3.6" fill={c} />
      <circle cx="71.5" cy="55" r="3.6" fill={c} />
      {rulli.map(([x, y, a, col], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <rect x="-6.4" y="-4.1" width="12.8" height="8.2" rx="4.1" fill={col} stroke="#7a5a3a" strokeWidth=".6" />
          <path d="M-3.6 -4.1v8.2M0 -4.1v8.2M3.6 -4.1v8.2" stroke="#fff" strokeOpacity=".65" strokeWidth=".8" />
        </g>
      ))}
    </g>
  );
}
