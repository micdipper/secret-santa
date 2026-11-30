"use client";

// L'albero del gruppo in 3D (BOZZA in sala prove). Solo `three`, caricata qui e solo qui (import dinamico).
// Piani di feltro con orlo a festoni e cuciture; posti per le palline su tutti i lati (angolo d'oro);
// luci e tinsel in spirale lungo tutto l'albero (le luci girano in un verso, i tinsel nell'altro: si incrociano).
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { COLORI_LUCI, COLORI_PALLINE, COLORI_TINSEL, type ColoreLuce, type ColoreTinsel, type Pallina, type Taglia } from "@/lib/albero";

type T = typeof THREE;
type Pendolo = { pivot: THREE.Group; ax: number; az: number; vx: number; vz: number; olo: boolean; fase: number; mat: THREE.MeshStandardMaterial };
type Motore = { pend: Pendolo[] };

export type Comandi3D = { dondola: () => void; gira: (rad: number) => void };
export type Props3D = {
  taglia: Taglia;
  palline: (Pallina | null)[]; // una per posto (null = posto libero)
  luci: (ColoreLuce | null)[];
  tinsel: (ColoreTinsel | null)[];
  notte?: boolean;
  mostraPosti?: boolean;
  stella?: boolean;
  giraDaSolo?: boolean;
  registraComandi?: (c: Comandi3D) => void; // riceve i comandi (dondola, gira) appena la scena è pronta
  className?: string;
};

const U = 1 / 60; // le misure del disegno 2D (in px) diventano unità 3D
const PASSO = 38 * U;
const ALTEZZA_PIANO = 58 * U;
const BASE = 14 * U; // altezza del piano più basso sopra il vaso
const SCALA_PALLINE = 1.7; // le palline sono più grandi del vero per vedersi dal telefono
const L_FILO = 0.17 * SCALA_PALLINE; // quanto pende una pallina sotto il punto d'attacco

type Piano = { t: number; r: number; yb: number; h: number };
function piani(n: number): Piano[] {
  return Array.from({ length: n }, (_, t) => ({ t, r: (28 + t * 13) * U, yb: BASE + (n - 1 - t) * PASSO, h: ALTEZZA_PIANO }));
}

// raggio "di appoggio" a quota y: la retta che passa per gli orli dei piani (le ghirlande si appoggiano lì)
function raggioOrli(ps: Piano[], y: number) {
  const punti = [{ y: ps[0].yb + ps[0].h, r: 0 }, ...ps.map((p) => ({ y: p.yb, r: p.r }))];
  if (y >= punti[0].y) return 0;
  for (let i = 0; i < punti.length - 1; i++) {
    const a = punti[i];
    const b = punti[i + 1];
    if (y <= a.y && y >= b.y) return b.r + ((a.r - b.r) * (y - b.y)) / (a.y - b.y);
  }
  return punti[punti.length - 1].r;
}

// numeri a caso sempre uguali (così l'albero non cambia a ogni ricarica)
function casuale(seme: number) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Filo = { y0: number; y1: number; fase: number; verso: 1 | -1; passo: number }; // y0, y1 in frazioni dell'altezza
// Le luci girano in un verso, i tinsel nell'altro e si fermano a metà per lasciare posto a un altro filo.
function fili(quanti: number, verso: 1 | -1, passo: number, fase0: number): Filo[] {
  if (quanti <= 2) {
    return [
      { y0: 0.03, y1: 0.6, fase: fase0, verso, passo },
      { y0: 0.46, y1: 0.97, fase: fase0 + 2.2, verso, passo },
    ].slice(0, quanti);
  }
  return [
    { y0: 0.03, y1: 0.52, fase: fase0, verso, passo },
    { y0: 0.5, y1: 0.97, fase: fase0 + 1.9, verso, passo },
    { y0: 0.18, y1: 0.7, fase: fase0 + 3.3, verso, passo },
    { y0: 0.36, y1: 0.88, fase: fase0 + 5.0, verso, passo },
  ].slice(0, quanti);
}

export default function Albero3D({ taglia, palline, luci, tinsel, notte = false, mostraPosti = true, stella = false, giraDaSolo = false, registraComandi, className }: Props3D) {
  const contenitore = useRef<HTMLDivElement>(null);
  const S = useRef<{
    THREE: T;
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    radice: THREE.Group;
    contenuto: THREE.Group | null;
    luceH: THREE.HemisphereLight;
    luceD: THREE.DirectionalLight;
    pend: Pendolo[];
    vel: number;
    auto: boolean;
    pronto: boolean;
  } | null>(null);
  const giraRef = useRef(giraDaSolo);
  useEffect(() => {
    giraRef.current = giraDaSolo;
  }, [giraDaSolo]);

  // 1) il motore: renderer, luci, rotazione col dito (si crea una volta sola)
  useEffect(() => {
    let vivo = true;
    let pulizia = () => {};
    (async () => {
      const THREE = await import("three");
      const el = contenitore.current;
      if (!vivo || !el) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const radice = new THREE.Group();
      scene.add(radice);
      const luceH = new THREE.HemisphereLight(0xfff6e4, 0x3a5a40, 1.5);
      const luceD = new THREE.DirectionalLight(0xfff0d6, 2.1);
      luceD.position.set(3, 7, 6);
      scene.add(luceH, luceD);
      const s = { THREE, renderer, scene, camera, radice, contenuto: null, luceH, luceD, pend: [] as Pendolo[], vel: 0, auto: true, pronto: false };
      S.current = s as unknown as NonNullable<typeof S.current>;

      const misura = () => {
        const w = el.clientWidth || 300;
        const h = el.clientHeight || 400;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // inquadra sempre un albero alto 6 unità (così le taglie si confrontano alla stessa scala)
        const t = Math.tan((camera.fov * Math.PI) / 360) * 2;
        const dist = Math.max(7.3 / t, 4.9 / (camera.aspect * t)); // sta tutto: altezza e larghezza
        camera.position.set(0, 3.9, dist);
        camera.lookAt(0, 2.7, 0);
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(misura);
      ro.observe(el);
      misura();

      // rotazione col dito (con un po' di inerzia); mentre si trascina niente rotazione automatica
      let giu = false;
      let ultimoX = 0;
      const giuF = (e: PointerEvent) => {
        giu = true;
        s.auto = false;
        ultimoX = e.clientX;
        renderer.domElement.setPointerCapture(e.pointerId);
        renderer.domElement.style.cursor = "grabbing";
      };
      const muoviF = (e: PointerEvent) => {
        if (!giu) return;
        const dx = e.clientX - ultimoX;
        ultimoX = e.clientX;
        radice.rotation.y += dx * 0.009;
        s.vel = dx * 0.009;
      };
      const suF = () => {
        giu = false;
        renderer.domElement.style.cursor = "grab";
      };
      renderer.domElement.addEventListener("pointerdown", giuF);
      renderer.domElement.addEventListener("pointermove", muoviF);
      renderer.domElement.addEventListener("pointerup", suF);
      renderer.domElement.addEventListener("pointercancel", suF);

      // scuotere il telefono: le palline dondolano
      const scuoti = (e: DeviceMotionEvent) => {
        const a = e.acceleration ?? e.accelerationIncludingGravity;
        if (!a) return;
        const fx = (a.x ?? 0) * 0.02;
        const fz = (a.y ?? 0) * 0.02;
        for (const o of s.pend) {
          o.vx += fx * (0.6 + Math.random() * 0.8);
          o.vz += fz * (0.6 + Math.random() * 0.8);
        }
      };
      window.addEventListener("devicemotion", scuoti);

      if (registraComandi) {
        registraComandi({
          dondola: () => {
            for (const o of s.pend) {
              o.vx += (Math.random() - 0.5) * 0.5;
              o.vz += (Math.random() - 0.5) * 0.5;
            }
          },
          gira: (rad) => {
            s.auto = false;
            radice.rotation.y = rad;
          },
        });
      }

      let ultimo = performance.now();
      let giro = 0;
      const ciclo = (ora: number) => {
        giro = requestAnimationFrame(ciclo);
        const dt = Math.min(0.05, (ora - ultimo) / 1000);
        ultimo = ora;
        if (!giu) {
          if (giraRef.current && s.auto) radice.rotation.y += dt * 0.35;
          else {
            radice.rotation.y += s.vel;
            s.vel *= 0.94;
          }
        }
        // pendolo delle palline: molla con un po' di attrito
        for (const o of s.pend) {
          o.vx += -o.ax * 22 * dt;
          o.vz += -o.az * 22 * dt;
          o.vx *= 0.985;
          o.vz *= 0.985;
          o.ax += o.vx * dt * 6;
          o.az += o.vz * dt * 6;
          o.pivot.rotation.x = o.ax;
          o.pivot.rotation.z = o.az;
          if (o.olo) o.mat.color.setHSL((ora / 4000 + o.fase) % 1, 0.75, 0.68);
        }
        renderer.render(scene, camera);
        s.pronto = true;
      };
      giro = requestAnimationFrame(ciclo);

      pulizia = () => {
        cancelAnimationFrame(giro);
        ro.disconnect();
        window.removeEventListener("devicemotion", scuoti);
        if (s.contenuto) buttaVia(s.contenuto);
        renderer.dispose();
        renderer.domElement.remove();
        S.current = null;
      };
      // dice agli effetti successivi che il motore c'è
      el.dispatchEvent(new Event("albero-pronto"));
    })();
    return () => {
      vivo = false;
      pulizia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) il contenuto: si ricostruisce quando cambia qualcosa (taglia, decorazioni, notte)
  useEffect(() => {
    const el = contenitore.current;
    if (!el) return;
    const costruisci = () => {
      const s = S.current;
      if (!s) return false;
      if (s.contenuto) {
        s.radice.remove(s.contenuto);
        buttaVia(s.contenuto);
      }
      s.pend = [];
      s.contenuto = creaAlbero(s.THREE, s, { taglia, palline, luci, tinsel, notte, mostraPosti, stella });
      s.radice.add(s.contenuto);
      s.luceH.intensity = notte ? 0.22 : 1.5;
      s.luceD.intensity = notte ? 0.25 : 2.1;
      return true;
    };
    if (costruisci()) return;
    const aspetta = () => costruisci();
    el.addEventListener("albero-pronto", aspetta, { once: true });
    return () => el.removeEventListener("albero-pronto", aspetta);
  }, [taglia, palline, luci, tinsel, notte, mostraPosti, stella]);

  return <div ref={contenitore} className={className} role="img" aria-label="Albero del gruppo in 3D: trascina per girarlo" />;
}

function buttaVia(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose?.();
  });
}

// ------------------------------------------------------------------ costruzione
type Opz = Pick<Props3D, "taglia" | "palline" | "luci" | "tinsel"> & { notte: boolean; mostraPosti: boolean; stella: boolean };

function creaAlbero(THREE: T, s: Motore, o: Opz): THREE.Group {
  const g = new THREE.Group();
  const ps = piani(o.taglia.piani);
  const cima = ps[0].yb + ps[0].h;
  const notte = o.notte;
  const verdi = notte ? [0x16301d, 0x122818] : [0x3f7d4a, 0x356e41];
  const crema = notte ? 0x7d9a85 : 0xf3e8cf;

  // ---- vaso, tronco, neve
  const vermiglio = new THREE.MeshStandardMaterial({ color: 0xe5481e, roughness: 0.9 });
  const vermiglioScuro = new THREE.MeshStandardMaterial({ color: 0xc93b14, roughness: 0.9 });
  const neve = new THREE.MeshStandardMaterial({ color: notte ? 0xc9c3ae : 0xfffdf6, roughness: 1 });
  const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.62, 0.62, 40), vermiglio);
  vaso.position.y = -0.4;
  const bordo = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.82, 0.2, 40), vermiglioScuro);
  bordo.position.y = -0.1;
  const neveVaso = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.04, 40), neve);
  neveVaso.position.y = 0.0;
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x8a6b3f, roughness: 1 }));
  tronco.position.y = 0.2;
  const suolo = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshStandardMaterial({ color: notte ? 0x1b3324 : 0xfbf6ea, roughness: 1, transparent: true, opacity: notte ? 0.9 : 0.85 }));
  suolo.rotation.x = -Math.PI / 2;
  suolo.position.y = -0.71;
  g.add(vaso, bordo, neveVaso, tronco, suolo);
  g.add(punti(THREE, { r: 0.72, y: -0.33, passo: 0.14, lungo: 0.08, tilt: 0, colore: 0xf3e8cf }));
  g.add(punti(THREE, { r: 0.62, y: -0.5, passo: 0.14, lungo: 0.08, tilt: 0, colore: 0xf3e8cf }));

  // ---- i piani di feltro
  ps.forEach((p) => {
    const geo = new THREE.ConeGeometry(p.r, p.h, 40, 3, false);
    geo.translate(0, p.h / 2, 0);
    const pos = geo.attributes.position;
    const festoni = Math.max(7, Math.round(p.r * 7));
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 1e-4 && Math.hypot(pos.getX(i), pos.getZ(i)) > 1e-3) {
        const a = Math.atan2(pos.getZ(i), pos.getX(i));
        pos.setY(i, -0.1 * Math.pow(Math.abs(Math.sin((festoni * a) / 2)), 0.7));
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: verdi[p.t % 2], roughness: 1, flatShading: true }));
    m.position.y = p.yb;
    g.add(m);
    // cucitura: una fila di punti sull'orlo del piano
    const f = 0.15;
    g.add(
      punti(THREE, {
        r: p.r * (1 - f) + 0.012,
        y: p.yb + f * p.h,
        passo: 0.15,
        lungo: 0.085,
        tilt: Math.atan2(p.r, p.h),
        colore: crema,
        opacita: notte ? 0.5 : 0.9,
      }),
    );
  });

  // ---- palline: posti su tutti i lati (angolo d'oro), appese agli orli e ai fianchi dei piani
  const somma = ps.reduce((a, p) => a + p.r, 0);
  const conti = ps.map((p) => Math.floor((o.taglia.palline * p.r) / somma));
  let resto = o.taglia.palline - conti.reduce((a, c) => a + c, 0);
  for (let t = ps.length - 1; resto > 0; t = t === 0 ? ps.length - 1 : t - 1, resto--) conti[t]++;
  const righe = [0, 0.3, 0.6];
  let indice = 0;
  ps.forEach((p, ti) => {
    for (let k = 0; k < conti[ti]; k++, indice++) {
      const th = k * 2.39996 + ti * 1.3;
      const f = righe[k % 3];
      const sl = p.r / p.h; // quanto si allarga il piano scendendo
      const y = p.yb + p.h * f; // altezza del punto d'attacco sul fianco (f = 0 → sull'orlo)
      const raggio = p.r * (1 - f) + 0.12 + 0.5 * sl * L_FILO;
      const x = Math.cos(th) * raggio;
      const z = Math.sin(th) * raggio;
      const b = o.palline[indice];
      if (b) {
        const grp = creaPallina(THREE, b);
        const pivot = new THREE.Group();
        pivot.position.set(x, y + 0.02, z);
        pivot.rotation.order = "YXZ";
        pivot.rotation.y = Math.PI / 2 - th;
        grp.gruppo.scale.setScalar(SCALA_PALLINE);
        pivot.add(grp.gruppo);
        g.add(pivot);
        s.pend.push({ pivot, ax: 0, az: 0, vx: 0, vz: 0, olo: b.colore === "olo", fase: Math.random(), mat: grp.materiale });
      } else if (o.mostraPosti) {
        const anello = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.17, 28), new THREE.MeshBasicMaterial({ color: crema, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        anello.position.set(x, y + 0.02 - L_FILO, z);
        anello.rotation.y = Math.PI / 2 - th; // guarda verso fuori
        g.add(anello);
      }
    }
  });

  // ---- luci (un verso) e tinsel (l'altro): spirali lungo tutto l'albero
  const yBasso = BASE + 0.1;
  const yAlto = cima - 0.55;
  const percorso = (fl: Filo, off: number, campioni: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= campioni; i++) {
      const u = i / campioni;
      const y = yBasso + (yAlto - yBasso) * (fl.y0 + (fl.y1 - fl.y0) * u);
      const a = fl.fase + fl.verso * fl.passo * (y - yBasso) * Math.PI * 2;
      const r = raggioOrli(ps, y) + off;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return pts;
  };
  const sprite = bagliore(THREE);
  const FL = fili(o.taglia.luci, 1, 0.55, 0.4);
  FL.forEach((fl, i) => {
    const c = o.luci[i];
    const pts = percorso(fl, 0.07, 120);
    if (!c) {
      if (o.mostraPosti) g.add(trattini(THREE, pts, crema));
      return;
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 160, 0.011, 4, false), new THREE.MeshBasicMaterial({ color: 0x1c241d })));
    const colore = new THREE.Color(COLORI_LUCI[c]);
    const n = Math.round(curva.getLength() / 0.26);
    for (let k = 0; k < n; k++) {
      const q = curva.getPointAt((k + 0.5) / n);
      const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: colore }));
      bulbo.position.copy(q).add(new THREE.Vector3(0, -0.04, 0));
      const alone = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: colore, transparent: true, opacity: notte ? 0.95 : 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
      alone.scale.setScalar(notte ? 0.55 : 0.24);
      alone.position.copy(bulbo.position);
      g.add(bulbo, alone);
    }
    if (notte) {
      const luce = new THREE.PointLight(colore, 3.2, 3.4, 1.6);
      const m = curva.getPointAt(0.5);
      luce.position.set(m.x * 1.2, m.y, m.z * 1.2);
      g.add(luce);
    }
  });
  const FT = fili(o.taglia.tinsel, -1, 0.42, 1.1);
  FT.forEach((fl, i) => {
    const c = o.tinsel[i];
    const pts = percorso(fl, 0.09, 110);
    if (!c) {
      if (o.mostraPosti) g.add(trattini(THREE, pts, crema));
      return;
    }
    g.add(creaTinsel(THREE, pts, COLORI_TINSEL[c], notte, 977 + i * 31));
  });

  // ---- stella in cima
  if (o.stella) {
    const forma = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
      const r = i % 2 === 0 ? 0.36 : 0.15;
      if (i === 0) forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    geo.translate(0, 0, -0.05);
    const st = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd45a, emissive: 0xffb81c, emissiveIntensity: notte ? 1.6 : 0.7, roughness: 0.4 }));
    st.position.y = cima + 0.28;
    const alone = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: 0xffd45a, transparent: true, opacity: notte ? 1 : 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    alone.scale.setScalar(notte ? 3.4 : 1.6);
    alone.position.copy(st.position);
    g.add(st, alone);
    if (notte) {
      const pl = new THREE.PointLight(0xffd45a, 4, 4.5, 1.6);
      pl.position.set(0, cima + 0.2, 0.6);
      g.add(pl);
    }
  } else if (o.mostraPosti) {
    const forma = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
      const r = i % 2 === 0 ? 0.3 : 0.13;
      if (i === 0) forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const pts = forma.getPoints().map((q) => new THREE.Vector3(q.x, q.y + cima + 0.25, 0));
    g.add(trattini(THREE, [...pts, pts[0]], crema));
  }
  return g;
}

// una fila di piccoli punti di cucitura lungo un cerchio
function punti(THREE: T, { r, y, passo, lungo, tilt, colore, opacita = 0.9 }: { r: number; y: number; passo: number; lungo: number; tilt: number; colore: number; opacita?: number }) {
  const n = Math.max(8, Math.floor((2 * Math.PI * r) / passo));
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(lungo, 0.02, 0.014), new THREE.MeshBasicMaterial({ color: colore, transparent: opacita < 1, opacity: opacita }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const t = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const nor = new THREE.Vector3(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt)).normalize();
    const b = nor.clone().cross(t).normalize();
    m.makeBasis(t, b, nor);
    m.setPosition(Math.cos(a) * r, y, Math.sin(a) * r);
    im.setMatrixAt(i, m);
  }
  return im;
}

// trattini lungo un percorso (il posto libero di una luce o di un tinsel)
function trattini(THREE: T, pts: THREE.Vector3[], colore: number) {
  const curva = new THREE.CatmullRomCurve3(pts);
  const n = Math.floor(curva.getLength() / 0.2);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.028, 0.028), new THREE.MeshBasicMaterial({ color: colore, transparent: true, opacity: 0.95 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const q = curva.getPointAt(u);
    const t = curva.getTangentAt(u).normalize();
    const su = Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const z = t.clone().cross(su).normalize();
    const y = z.clone().cross(t).normalize();
    m.makeBasis(t, y, z);
    m.setPosition(q);
    im.setMatrixAt(i, m);
  }
  return im;
}

// Tinsel come quello vero: un'anima sottile e tante setole che escono da tutte le parti, con riflessi chiari.
function creaTinsel(THREE: T, pts: THREE.Vector3[], colore: string, notte: boolean, seme: number) {
  const g = new THREE.Group();
  const curva = new THREE.CatmullRomCurve3(pts);
  const c = new THREE.Color(colore);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 140, 0.05, 6, false), new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.55), roughness: 0.6 })));
  const rnd = casuale(seme);
  const passi = Math.round(curva.getLength() / 0.032);
  const pos: number[] = [];
  const col: number[] = [];
  const chiaro = c.clone().lerp(new THREE.Color(0xffffff), 0.55);
  const scuro = c.clone().multiplyScalar(0.75);
  const dim = notte ? 0.45 : 1;
  for (let i = 0; i < passi; i++) {
    const u = (i + rnd()) / passi;
    const q = curva.getPointAt(u);
    const t = curva.getTangentAt(u).normalize();
    for (let k = 0; k < 5; k++) {
      // direzione quasi perpendicolare al filo, un po' inclinata in avanti
      const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      d.addScaledVector(t, -d.dot(t) * 0.85).add(t.clone().multiplyScalar(0.25)).normalize();
      const lung = 0.08 + rnd() * 0.075;
      pos.push(q.x, q.y, q.z, q.x + d.x * lung, q.y + d.y * lung, q.z + d.z * lung);
      const cc = rnd() < 0.3 ? chiaro : scuro;
      col.push(cc.r * dim, cc.g * dim, cc.b * dim, cc.r * dim * 1.15, cc.g * dim * 1.15, cc.b * dim * 1.15);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true })));
  return g;
}

// alone morbido per le luci e la stella
let _bagliore: THREE.Texture | null = null;
function bagliore(THREE: T) {
  if (_bagliore) return _bagliore;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.25, "rgba(255,255,255,.55)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  _bagliore = new THREE.CanvasTexture(c);
  return _bagliore;
}

// Una pallina appesa: origine = punto d'attacco, il corpo pende sotto.
function creaPallina(THREE: T, p: Pallina) {
  const gruppo = new THREE.Group();
  const olo = p.colore === "olo";
  const lum = p.colore === "luminosa";
  const colore = p.colore === "olo" ? 0xff9ad1 : p.colore === "luminosa" ? 0xffe27a : COLORI_PALLINE[p.colore];
  const materiale = new THREE.MeshStandardMaterial({ color: colore, roughness: olo ? 0.12 : 0.3, metalness: olo ? 0.5 : 0.12, emissive: lum ? 0xffc83a : 0x000000, emissiveIntensity: lum ? 1.1 : 0 });
  let geo: THREE.BufferGeometry;
  switch (p.forma) {
    case "goccia": {
      const pf: THREE.Vector2[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pf.push(new THREE.Vector2(0.115 * Math.sin(Math.PI * Math.pow(t, 0.62)) + (i === 0 || i === 20 ? 0 : 0.002), -0.12 + t * 0.3));
      }
      geo = new THREE.LatheGeometry(pf, 22);
      break;
    }
    case "campana": {
      const pf = [[0, 0.14], [0.03, 0.13], [0.06, 0.1], [0.085, 0.02], [0.11, -0.06], [0.145, -0.115], [0.15, -0.14], [0.13, -0.15], [0, -0.14]].map(([x, y]) => new THREE.Vector2(x, y));
      geo = new THREE.LatheGeometry(pf, 22);
      break;
    }
    case "stella": {
      const f = new THREE.Shape();
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
        const r = i % 2 === 0 ? 0.15 : 0.065;
        if (i === 0) f.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else f.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      geo = new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
      geo.translate(0, 0, -0.025);
      break;
    }
    case "cuore": {
      const f = new THREE.Shape();
      f.moveTo(0, -0.12);
      f.bezierCurveTo(-0.2, 0.0, -0.13, 0.15, 0, 0.07);
      f.bezierCurveTo(0.13, 0.15, 0.2, 0.0, 0, -0.12);
      geo = new THREE.ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
      geo.translate(0, 0, -0.035);
      break;
    }
    default:
      geo = new THREE.SphereGeometry(0.11, 22, 16);
  }
  geo.computeBoundingBox();
  const alto = geo.boundingBox!.max.y;
  const corpo = new THREE.Mesh(geo, materiale);
  corpo.position.y = -(0.075 + alto);
  const cappuccio = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0xc9a24f, metalness: 0.6, roughness: 0.35 }));
  cappuccio.position.y = -0.062;
  const filo = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 5), new THREE.MeshBasicMaterial({ color: 0xf3e8cf }));
  filo.position.y = -0.0225;
  gruppo.add(corpo, cappuccio, filo);
  if (lum) {
    const al = new THREE.Sprite(new THREE.SpriteMaterial({ map: bagliore(THREE), color: 0xffd45a, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    al.scale.setScalar(0.75);
    al.position.y = corpo.position.y;
    gruppo.add(al);
  }
  return { gruppo, materiale };
}
