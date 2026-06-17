/**
 * ═══════════════════════════════════════════════════════════════════
 *   THE INTERACTIVE MUSEUM OF EQUATIONS
 *   Step 3 — Live Physics Simulations (THE CORE)
 * ═══════════════════════════════════════════════════════════════════
 *
 * NEW IN THIS STEP — 10 real-time Canvas simulations:
 *
 *   1. E=mc²          energyBurst    — Particle ring scales with energy output
 *   2. a²+b²=c²       rightTriangle  — Animated squares on each side, area-accurate
 *   3. eⁱᵖ+1=0        complexCircle  — Unit circle + live sine/cosine projections
 *   4. F=ma           forceDiagram   — Ball on track, live trajectory + KE meter
 *   5. Schrödinger    waveFunction   — ψ_n(x) eigenfunction + |ψ|² probability density
 *   6. Maxwell ∇·E    electricField  — Coulomb field lines, sign-aware, density=|ρ|
 *   7. ΔS≥0           entropyParticles — N particles in a box, Maxwell-Boltzmann speeds
 *   8. Gμν=8πGTμν     spacetimeWarp  — Warped Schwarzschild grid + orbital dot
 *   9. Fourier        waveDecompose  — Two waves + composite + frequency spectrum
 *  10. Black-Scholes  optionSurface  — C(S,K,σ,r,T) call price curve + Greeks
 *
 * ARCHITECTURE:
 *   • SimulationCanvas component owns its own RAF loop
 *   • Values ref (not state) prevents stale closures in RAF callbacks
 *   • Each simulation is a pure function: (ctx, t, w, h, vals) → void
 *   • Canvas resizes to fill its container via ResizeObserver
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* ══════════════════════════════════════════════════════════════════
   §1  DESIGN TOKENS
══════════════════════════════════════════════════════════════════ */
const T = {
  canvas:      "#FAFAF7",
  ink:         "#1A1A2E",
  inkMuted:    "#4A4A6A",
  inkLight:    "#8888AA",
  violet:      "#6C63FF",
  violetLight: "#A89CFF",
  coral:       "#FF6B6B",
  amber:       "#FFD166",
  mint:        "#06D6A0",
};

/* ══════════════════════════════════════════════════════════════════
   §2  EQUATION DATA
══════════════════════════════════════════════════════════════════ */
const EQUATIONS = [
  {
    id:"mass-energy", latex:"E = mc²",
    name:"Mass-Energy Equivalence", author:"Albert Einstein · 1905",
    domain:"Relativity", accent:"#6C63FF",
    tagBg:"rgba(108,99,255,0.10)", tagText:"#6C63FF",
    description:"Matter is frozen light. A grain of sand hides the energy of a city.",
    insight:"Adjust mass and light speed. Watch the energy output explode — the c² factor amplifies even the tiniest mass into astronomical energy.",
    canvasType:"energyBurst",
    variables:[
      {key:"m",label:"Mass",          unit:"kg",       min:0.001,max:100, step:0.001,def:1},
      {key:"c",label:"Speed of Light",unit:"×10⁸ m/s", min:1,   max:3,   step:0.01, def:3},
    ],
  },
  {
    id:"pythagorean", latex:"a² + b² = c²",
    name:"Pythagorean Theorem", author:"Pythagoras · ~570 BCE",
    domain:"Geometry", accent:"#FFD166",
    tagBg:"rgba(255,209,102,0.18)", tagText:"#B8860B",
    description:"The silent law that every triangle obeys — the cornerstone of space itself.",
    insight:"Each square's area is proportional to the side length squared. Watch how the two smaller squares always sum exactly to the large one.",
    canvasType:"rightTriangle",
    variables:[
      {key:"a",label:"Side A",unit:"units",min:1,max:16,step:0.5,def:3},
      {key:"b",label:"Side B",unit:"units",min:1,max:16,step:0.5,def:4},
    ],
  },
  {
    id:"euler-identity", latex:"eⁱᵖ + 1 = 0",
    name:"Euler's Identity", author:"Leonhard Euler · 1748",
    domain:"Complex Analysis", accent:"#06D6A0",
    tagBg:"rgba(6,214,160,0.12)", tagText:"#059669",
    description:"Five fundamental constants share one sentence. The most beautiful equation ever written.",
    insight:"Drag θ to trace the unit circle. The real part (cosine) and imaginary part (sine) are projected as live waveforms. At θ=π, e^(iπ)= −1.",
    canvasType:"complexCircle",
    variables:[
      {key:"theta",label:"Angle θ",unit:"rad",min:0,max:6.283,step:0.01,def:3.14159},
    ],
  },
  {
    id:"newtons-second", latex:"F = ma",
    name:"Newton's Second Law", author:"Isaac Newton · 1687",
    domain:"Classical Mechanics", accent:"#FF6B6B",
    tagBg:"rgba(255,107,107,0.10)", tagText:"#CC4444",
    description:"Push anything. The universe answers in perfect proportion — always, everywhere.",
    insight:"The ball's size reflects mass. Acceleration controls the arrow and speed. Watch kinetic energy (½mv²) climb as the object accelerates.",
    canvasType:"forceDiagram",
    variables:[
      {key:"m",label:"Mass",        unit:"kg",  min:0.5,max:50, step:0.5, def:5},
      {key:"a",label:"Acceleration",unit:"m/s²",min:0,  max:20, step:0.1, def:9.8},
    ],
  },
  {
    id:"schrodinger", latex:"iℏ ∂ψ/∂t = Ĥψ",
    name:"Schrödinger Equation", author:"Erwin Schrödinger · 1926",
    domain:"Quantum Mechanics", accent:"#A89CFF",
    tagBg:"rgba(168,156,255,0.12)", tagText:"#6C63FF",
    description:"Reality is a probability wave — it only collapses when you dare to look.",
    insight:"ψ_n has n−1 nodes (zero-crossings). |ψ|² shows where the particle is most likely found. Higher n means more nodes and higher energy.",
    canvasType:"waveFunction",
    variables:[
      {key:"n",    label:"Energy Level n",unit:"",min:1,max:6, step:1,  def:1},
      {key:"width",label:"Well Width L",  unit:"Å",min:1,max:10,step:0.1,def:5},
    ],
  },
  {
    id:"maxwell", latex:"∇ · E = ρ/ε₀",
    name:"Maxwell's First Equation", author:"James Clerk Maxwell · 1865",
    domain:"Electromagnetism", accent:"#FFB347",
    tagBg:"rgba(255,179,71,0.14)", tagText:"#B8730A",
    description:"Charge commands the electric field. Light itself is a consequence of this law.",
    insight:"Positive ρ = outward field lines (source). Negative ρ = inward field lines (sink). Field line density tracks charge magnitude.",
    canvasType:"electricField",
    variables:[
      {key:"rho",    label:"Charge Density ρ",unit:"C/m³",   min:-5,max:5, step:0.1,def:1},
      {key:"epsilon",label:"Permittivity ε₀", unit:"×10⁻¹²",min:1, max:10,step:0.1,def:8.85},
    ],
  },
  {
    id:"second-law-thermo", latex:"ΔS ≥ 0",
    name:"Second Law of Thermodynamics", author:"Rudolf Clausius · 1865",
    domain:"Thermodynamics", accent:"#FF6B6B",
    tagBg:"rgba(255,107,107,0.10)", tagText:"#CC4444",
    description:"The universe always becomes more chaotic. Order is the exception; entropy, the rule.",
    insight:"Particle speeds follow the Maxwell-Boltzmann distribution. High temperature = broader spread. Watch chaos grow as temperature rises.",
    canvasType:"entropyParticles",
    variables:[
      {key:"particles",label:"Particles N",  unit:"", min:5,  max:120, step:5, def:40},
      {key:"temp",     label:"Temperature T",unit:"K",min:50, max:1000,step:10,def:300},
    ],
  },
  {
    id:"general-relativity", latex:"Gμν = 8πG Tμν",
    name:"Einstein Field Equations", author:"Albert Einstein · 1915",
    domain:"General Relativity", accent:"#06D6A0",
    tagBg:"rgba(6,214,160,0.12)", tagText:"#059669",
    description:"Mass tells spacetime how to curve. Curved spacetime tells mass how to move.",
    insight:"Heavier mass warps the grid more severely. The orbital dot follows v=√(GM/r). Drag distance inward and watch orbital speed climb.",
    canvasType:"spacetimeWarp",
    variables:[
      {key:"mass",  label:"Central Mass",unit:"M☉",min:0.1,max:10,step:0.1,def:1},
      {key:"radius",label:"Orbit Radius",unit:"AU", min:0.5,max:5, step:0.1,def:1.5},
    ],
  },
  {
    id:"fourier-transform", latex:"F̂(ξ) = ∫f(x)e⁻²πⁱˣξdx",
    name:"Fourier Transform", author:"Joseph Fourier · 1822",
    domain:"Signal Analysis", accent:"#6C63FF",
    tagBg:"rgba(108,99,255,0.10)", tagText:"#6C63FF",
    description:"Any sound, any shape is just an infinite choir of sine waves in harmony.",
    insight:"Two sine waves combine into a complex composite. The spectrum bars below show exactly how much of each frequency is present.",
    canvasType:"waveDecompose",
    variables:[
      {key:"freq1",label:"Frequency f₁",unit:"Hz",min:0.5,max:8, step:0.5, def:1},
      {key:"freq2",label:"Frequency f₂",unit:"Hz",min:0.5,max:16,step:0.5, def:3},
      {key:"amp2", label:"Amplitude A₂", unit:"",  min:0,  max:1, step:0.05,def:0.5},
    ],
  },
  {
    id:"black-scholes", latex:"∂V/∂t + ½σ²S²∂²V/∂S² − rV = 0",
    name:"Black-Scholes Equation", author:"Black, Scholes & Merton · 1973",
    domain:"Financial Math", accent:"#FFD166",
    tagBg:"rgba(255,209,102,0.18)", tagText:"#B8860B",
    description:"A PDE tamed the chaos of markets — and accidentally reshaped the global economy.",
    insight:"The curve shows call option value vs stock price. The shaded area between curve and intrinsic value is pure time value. Watch it vanish as T→0.",
    canvasType:"optionSurface",
    variables:[
      {key:"S",    label:"Stock Price S",   unit:"$",  min:10, max:200,step:1,   def:100},
      {key:"K",    label:"Strike Price K",  unit:"$",  min:10, max:200,step:1,   def:100},
      {key:"sigma",label:"Volatility σ",    unit:"%",  min:1,  max:80, step:1,   def:20},
      {key:"r",    label:"Risk-Free Rate r",unit:"%",  min:0,  max:15, step:0.25,def:5},
      {key:"T",    label:"Time to Expiry",  unit:"yr", min:0.05,max:3, step:0.05,def:1},
    ],
  },
];

/* ══════════════════════════════════════════════════════════════════
   §3  UTILITIES
══════════════════════════════════════════════════════════════════ */
function hexToRgba(hex,a){
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}

/* Error function approximation (Abramowitz & Stegun) */
function erf(x){
  const t=1/(1+0.3275911*Math.abs(x));
  const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);
  return x>=0?y:-y;
}
function normCDF(x){ return 0.5*(1+erf(x/Math.SQRT2)); }

/* Draw rounded rectangle polyfill */
function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

/* Draw axis with tick marks */
function drawAxis(ctx,x0,y0,x1,y1,color,alpha=0.18){
  ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1);
  ctx.strokeStyle=hexToRgba(color,alpha); ctx.lineWidth=1; ctx.stroke();
}

/* Render text label with background pill */
function labelPill(ctx,text,x,y,color,fontSize=10){
  ctx.font=`600 ${fontSize}px 'JetBrains Mono', monospace`;
  const m=ctx.measureText(text), pw=m.width+10, ph=fontSize+7;
  roundRect(ctx,x-pw/2,y-ph/2,pw,ph,4);
  ctx.fillStyle=hexToRgba(color,0.12); ctx.fill();
  ctx.fillStyle=color; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(text,x,y);
}

/* ══════════════════════════════════════════════════════════════════
   §4  SIMULATION ENGINES  — 10 pure canvas renderers
   
   Signature: fn(ctx, t, w, h, vals, color)
     ctx   — CanvasRenderingContext2D, already cleared
     t     — elapsed seconds (float)
     w,h   — canvas pixel dimensions
     vals  — live slider values object (always fresh via ref)
     color — equation accent hex
══════════════════════════════════════════════════════════════════ */
const SIMS = {

  /* ── 1. E = mc²  ─────────────────────────────────────────────── */
  energyBurst(ctx,t,w,h,vals,color){
    const m=vals.m??1, cFactor=vals.c??3;
    const c=cFactor*1e8;
    const E=m*c*c; // joules
    const Enorm=Math.min(1,E/(100*(3e8)**2)); // normalize to [0,1] range

    const cx=w/2, cy=h/2;

    // Background glow: intensity ∝ energy
    const glowR=Math.min(w,h)*0.48;
    const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,glowR);
    bg.addColorStop(0,hexToRgba(color,0.06+Enorm*0.18));
    bg.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath(); ctx.arc(cx,cy,glowR,0,Math.PI*2);
    ctx.fillStyle=bg; ctx.fill();

    // Outer ring of particles: count and radius scale with E
    const particleCount=Math.round(6+Enorm*18); // 6→24
    const orbitR=30+Enorm*(Math.min(w,h)/2-50);
    const particleR=2+Enorm*4;
    const speed=0.4+Enorm*1.6; // rotation speed

    for(let i=0;i<particleCount;i++){
      const ang=(i/particleCount)*Math.PI*2+t*speed;
      const wobble=Math.sin(t*2.2+i*1.3)*6*Enorm;
      const pr=orbitR+wobble;
      const px=cx+Math.cos(ang)*pr, py=cy+Math.sin(ang)*pr;
      // trail
      for(let tr=1;tr<=4;tr++){
        const ta=ang-tr*0.08*speed;
        const tx=cx+Math.cos(ta)*pr, ty=cy+Math.sin(ta)*pr;
        ctx.beginPath(); ctx.arc(tx,ty,particleR*(1-tr*0.2),0,Math.PI*2);
        ctx.fillStyle=hexToRgba(color,(0.5-tr*0.1)*Enorm+0.05);
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(px,py,particleR,0,Math.PI*2);
      ctx.fillStyle=hexToRgba(color,0.9);ctx.fill();
    }

    // Core: pulsing nucleus, size ∝ mass
    const coreR=5+Math.sqrt(m)*2.5+Math.sin(t*3)*1.5;
    const coreGrd=ctx.createRadialGradient(cx,cy,0,cx,cy,coreR*2.2);
    coreGrd.addColorStop(0,"rgba(255,255,255,0.95)");
    coreGrd.addColorStop(0.4,hexToRgba(color,0.9));
    coreGrd.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath(); ctx.arc(cx,cy,coreR*2.2,0,Math.PI*2);
    ctx.fillStyle=coreGrd; ctx.fill();

    // Energy shockwave rings
    for(let r=0;r<3;r++){
      const rPhase=((t*0.8+r/3)%1);
      const rR=coreR*2+rPhase*(orbitR+20);
      ctx.beginPath(); ctx.arc(cx,cy,rR,0,Math.PI*2);
      ctx.strokeStyle=hexToRgba(color,(1-rPhase)*0.25*Enorm);
      ctx.lineWidth=1.5; ctx.stroke();
    }

    // HUD: energy readout
    const Eexp=E.toExponential(2);
    ctx.font=`700 ${Math.round(Math.min(w,h)*0.042)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.85);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`E = ${Eexp} J`, cx, h-16);

    ctx.font=`500 ${Math.round(Math.min(w,h)*0.028)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.45);
    ctx.fillText(`m=${m} kg · c=${cFactor}×10⁸ m/s`, cx, h-4);
  },

  /* ── 2. a²+b²=c²  ───────────────────────────────────────────── */
  rightTriangle(ctx,t,w,h,vals,color){
    const a=vals.a??3, b=vals.b??4;
    const c=Math.sqrt(a*a+b*b);
    const pulse=Math.sin(t*1.8)*0.015+1; // gentle breathe

    // Scale so triangle fits nicely
    const maxSide=Math.max(a,b,c);
    const margin=36;
    const scale=Math.min((w-margin*3)/( b+c*0.72 ), (h-margin*3)/(a+c*0.72) );
    const S=scale*pulse;

    // Origin at bottom-left
    const ox=margin+10, oy=h-margin-10;
    const Ax=ox,       Ay=oy;          // right-angle vertex
    const Bx=ox+b*S,   By=oy;          // far right
    const Cx=ox,       Cy=oy-a*S;      // top

    // ── filled squares ───────────────────────────────────────────
    // Square on side b (bottom, width=b, height=b, sits below AB)
    const fillA=hexToRgba(color,0.13), fillB=hexToRgba("#FF6B6B",0.11), fillC=hexToRgba("#06D6A0",0.13);
    const strokeA=hexToRgba(color,0.7), strokeB=hexToRgba("#FF6B6B",0.7), strokeC=hexToRgba("#06D6A0",0.7);

    // Square on a (left side, from A up to C) — horizontal square
    ctx.beginPath();
    ctx.moveTo(Ax,Ay); ctx.lineTo(Ax-a*S,Ay); ctx.lineTo(Ax-a*S,Cy); ctx.lineTo(Cx,Cy); ctx.closePath();
    ctx.fillStyle=fillA; ctx.fill(); ctx.strokeStyle=strokeA; ctx.lineWidth=1.5; ctx.stroke();

    // Square on b (bottom side, A to B) — downward square
    ctx.beginPath();
    ctx.moveTo(Ax,Ay); ctx.lineTo(Bx,By); ctx.lineTo(Bx,By+b*S); ctx.lineTo(Ax,Ay+b*S); ctx.closePath();
    ctx.fillStyle=fillB; ctx.fill(); ctx.strokeStyle=strokeB; ctx.lineWidth=1.5; ctx.stroke();

    // Square on hypotenuse c (from B to C) — tilted square
    const dx=Cx-Bx, dy=Cy-By; // vector B→C
    const nx=-dy, ny=dx; // perpendicular (outward)
    const Dx=Bx+nx, Dy=By+ny;
    const Ex=Cx+nx, Ey=Cy+ny;
    ctx.beginPath();
    ctx.moveTo(Bx,By); ctx.lineTo(Cx,Cy); ctx.lineTo(Ex,Ey); ctx.lineTo(Dx,Dy); ctx.closePath();
    const hyp=(Math.abs(Math.sin(t*1.2))*0.08+0.10);
    ctx.fillStyle=hexToRgba("#06D6A0",hyp); ctx.fill();
    ctx.strokeStyle=strokeC; ctx.lineWidth=1.5; ctx.stroke();

    // ── main triangle ────────────────────────────────────────────
    ctx.beginPath(); ctx.moveTo(Ax,Ay); ctx.lineTo(Bx,By); ctx.lineTo(Cx,Cy); ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.10); ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.90); ctx.lineWidth=2.5; ctx.stroke();

    // Right-angle marker
    const sq=10;
    ctx.beginPath();
    ctx.moveTo(Ax+sq,Ay); ctx.lineTo(Ax+sq,Ay-sq); ctx.lineTo(Ax,Ay-sq);
    ctx.strokeStyle=hexToRgba(color,0.65); ctx.lineWidth=1.5; ctx.stroke();

    // ── side labels ──────────────────────────────────────────────
    ctx.font=`700 ${Math.round(Math.min(w,h)*0.038)}px 'JetBrains Mono',monospace`;
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle=hexToRgba(color,0.85);
    ctx.fillText(`a=${a}`, Ax-a*S/2-14, (Ay+Cy)/2);
    ctx.fillStyle=hexToRgba("#FF6B6B",0.85);
    ctx.fillText(`b=${b}`, (Ax+Bx)/2, Ay+b*S/2+14);
    ctx.fillStyle=hexToRgba("#06D6A0",0.9);
    const mCx=(Bx+Cx)/2+(nx*0.5), mCy=(By+Cy)/2+(ny*0.5);
    ctx.fillText(`c=${c.toFixed(2)}`, mCx, mCy);

    // ── HUD formula ──────────────────────────────────────────────
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.034)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.6);
    ctx.textAlign="right"; ctx.textBaseline="bottom";
    ctx.fillText(`${a}² + ${b}² = ${(a*a+b*b).toFixed(0)} = ${c.toFixed(2)}²`, w-14, h-8);
  },

  /* ── 3. eⁱᵖ + 1 = 0  ────────────────────────────────────────── */
  complexCircle(ctx,t,w,h,vals,color){
    const theta=vals.theta??Math.PI;
    const autoAnimate=false; // user controls theta via slider

    // Layout: left 55% = unit circle, right 45% = wave projections
    const circleX=w*0.30, circleY=h/2;
    const R=Math.min(w*0.26, h*0.38);

    // ── coordinate axes ──────────────────────────────────────────
    drawAxis(ctx,circleX-R-18,circleY,circleX+R+18,circleY,color,0.22); // real axis
    drawAxis(ctx,circleX,circleY-R-18,circleX,circleY+R+18,color,0.22); // imag axis

    // Axis labels
    ctx.font=`500 10px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.45); ctx.textAlign="center";
    ctx.fillText("Re",circleX+R+14,circleY+4);
    ctx.fillStyle=hexToRgba(color,0.45); ctx.textAlign="left";
    ctx.fillText("Im",circleX+4,circleY-R-8);

    // ── unit circle ──────────────────────────────────────────────
    ctx.beginPath(); ctx.arc(circleX,circleY,R,0,Math.PI*2);
    ctx.strokeStyle=hexToRgba(color,0.28); ctx.lineWidth=1.2; ctx.stroke();

    // Filled sector (arc from 0 to theta)
    ctx.beginPath();
    ctx.moveTo(circleX,circleY);
    ctx.arc(circleX,circleY,R,0,-theta,true);
    ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.07); ctx.fill();

    // ── rotating point e^(iθ) ────────────────────────────────────
    const px=circleX+Math.cos(theta)*R;
    const py=circleY-Math.sin(theta)*R; // y-axis flipped

    // Radius vector
    ctx.beginPath(); ctx.moveTo(circleX,circleY); ctx.lineTo(px,py);
    ctx.strokeStyle=hexToRgba(color,0.9); ctx.lineWidth=2; ctx.stroke();

    // Dashed projections
    ctx.setLineDash([4,5]);
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(px,circleY); // real projection
    ctx.strokeStyle=hexToRgba("#FF6B6B",0.6); ctx.lineWidth=1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(circleX,py); // imag projection
    ctx.strokeStyle=hexToRgba("#06D6A0",0.6); ctx.stroke();
    ctx.setLineDash([]);

    // Point dot with glow
    const grd=ctx.createRadialGradient(px,py,0,px,py,9);
    grd.addColorStop(0,"rgba(255,255,255,0.95)");
    grd.addColorStop(0.4,hexToRgba(color,0.9));
    grd.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath(); ctx.arc(px,py,9,0,Math.PI*2); ctx.fillStyle=grd; ctx.fill();

    // ── wave projections (right panel) ───────────────────────────
    const waveX0=w*0.60, waveW=w*0.36, waveH=R*0.45;
    const cosY=circleY-R*0.55, sinY=circleY+R*0.55;

    // Cosine wave
    ctx.beginPath();
    for(let i=0;i<=100;i++){
      const ang=(i/100)*Math.PI*2;
      const x=waveX0+(i/100)*waveW;
      const y=cosY-Math.cos(ang)*waveH;
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.strokeStyle=hexToRgba("#FF6B6B",0.7); ctx.lineWidth=1.5; ctx.stroke();

    // Sine wave
    ctx.beginPath();
    for(let i=0;i<=100;i++){
      const ang=(i/100)*Math.PI*2;
      const x=waveX0+(i/100)*waveW;
      const y=sinY-Math.sin(ang)*waveH;
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.strokeStyle=hexToRgba("#06D6A0",0.7); ctx.lineWidth=1.5; ctx.stroke();

    // Markers at current theta
    const markerX=waveX0+(theta/(Math.PI*2))*waveW;
    const cosVal=Math.cos(theta), sinVal=Math.sin(theta);
    // Cosine marker
    ctx.beginPath(); ctx.arc(markerX,cosY-cosVal*waveH,5,0,Math.PI*2);
    ctx.fillStyle=hexToRgba("#FF6B6B",0.9); ctx.fill();
    // Sine marker
    ctx.beginPath(); ctx.arc(markerX,sinY-sinVal*waveH,5,0,Math.PI*2);
    ctx.fillStyle=hexToRgba("#06D6A0",0.9); ctx.fill();

    // Wave labels
    ctx.font=`600 10px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba("#FF6B6B",0.7); ctx.textAlign="left";
    ctx.fillText(`cos(θ) = ${cosVal.toFixed(3)}`,waveX0,cosY-waveH-8);
    ctx.fillStyle=hexToRgba("#06D6A0",0.7);
    ctx.fillText(`sin(θ) = ${sinVal.toFixed(3)}`,waveX0,sinY-waveH-8);

    // Main formula label at top of circle
    ctx.font=`700 ${Math.round(Math.min(w,h)*0.038)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.75);
    ctx.textAlign="center";
    ctx.fillText(`θ = ${theta.toFixed(3)} rad`, circleX, circleY-R-26);

    // Euler formula at bottom
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.032)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.55);
    ctx.textAlign="center";
    const re=cosVal.toFixed(3), im=(sinVal>=0?"+":"")+sinVal.toFixed(3);
    ctx.fillText(`e^(iθ) = ${re} ${im}i`, circleX, h-10);
  },

  /* ── 4. F = ma  ──────────────────────────────────────────────── */
  forceDiagram(ctx,t,w,h,vals,color){
    const m=vals.m??5, a=vals.a??9.8;
    const F=m*a;

    // Ball physics: position oscillates back and forth (bounced simulation)
    const period=a>0 ? Math.max(0.5, 6/Math.sqrt(a)) : 4;
    const phase=(t%period)/period;
    const xNorm=phase<0.5 ? phase*2 : 2-phase*2; // triangle wave 0→1→0
    const trackMargin=80;
    const ballR=Math.min(20, Math.max(8, 4+Math.sqrt(m)*2.5));
    const trackY=h*0.52;
    const ballX=trackMargin+xNorm*(w-trackMargin*2);
    const ballY=trackY-ballR;

    // Speed at this phase (v = a*t in first half)
    const halfT=period*0.5;
    const elapsed=phase<0.5 ? phase*period : (1-phase)*period;
    const speed=a*elapsed; // simplified, no friction
    const KE=0.5*m*speed*speed;

    // ── track ────────────────────────────────────────────────────
    const trackH=6;
    roundRect(ctx,trackMargin,trackY,w-trackMargin*2,trackH,3);
    ctx.fillStyle=hexToRgba(color,0.12); ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.35); ctx.lineWidth=1; ctx.stroke();

    // Track tick marks
    for(let i=0;i<=10;i++){
      const tx=trackMargin+(i/10)*(w-trackMargin*2);
      ctx.beginPath(); ctx.moveTo(tx,trackY+trackH); ctx.lineTo(tx,trackY+trackH+6);
      ctx.strokeStyle=hexToRgba(color,0.25); ctx.lineWidth=1; ctx.stroke();
    }

    // ── motion trail ─────────────────────────────────────────────
    const trailLength=18;
    const dir=phase<0.5?-1:1;
    for(let i=1;i<=trailLength;i++){
      const tp=Math.max(0,xNorm-dir*i*0.018);
      const tx=trackMargin+tp*(w-trackMargin*2);
      ctx.beginPath(); ctx.arc(tx,ballY,ballR*(1-i/trailLength)*0.7,0,Math.PI*2);
      ctx.fillStyle=hexToRgba(color,(1-i/trailLength)*0.18); ctx.fill();
    }

    // ── force arrow ──────────────────────────────────────────────
    const arrowDir=phase<0.5?1:-1;
    const arrowLen=Math.min(w*0.22, 20+F*1.5)*arrowDir;
    const arrowY=trackY-ballR;
    ctx.beginPath(); ctx.moveTo(ballX,arrowY); ctx.lineTo(ballX+arrowLen,arrowY);
    ctx.strokeStyle=hexToRgba(color,0.85); ctx.lineWidth=2.5; ctx.stroke();
    // Arrowhead
    const tip=ballX+arrowLen, ahDir=arrowLen>0?1:-1;
    ctx.beginPath();
    ctx.moveTo(tip,arrowY);
    ctx.lineTo(tip-ahDir*10,arrowY-5); ctx.lineTo(tip-ahDir*10,arrowY+5);
    ctx.closePath(); ctx.fillStyle=hexToRgba(color,0.85); ctx.fill();

    // F label above arrow
    ctx.font=`600 11px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.80); ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`F = ${F.toFixed(1)} N`, ballX+arrowLen/2, arrowY-6);

    // ── ball ─────────────────────────────────────────────────────
    const ballGrd=ctx.createRadialGradient(ballX-ballR*0.3,ballY-ballR*0.3,1,ballX,ballY,ballR);
    ballGrd.addColorStop(0,"rgba(255,255,255,0.9)");
    ballGrd.addColorStop(0.5,hexToRgba(color,0.85));
    ballGrd.addColorStop(1,hexToRgba(color,0.6));
    ctx.beginPath(); ctx.arc(ballX,ballY,ballR,0,Math.PI*2);
    ctx.fillStyle=ballGrd; ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.6); ctx.lineWidth=1.5; ctx.stroke();

    // ── KE meter (right side) ─────────────────────────────────────
    const meterX=w-52, meterY=h*0.18, meterH=h*0.55, meterW=14;
    const maxKE=0.5*m*(a*halfT)*(a*halfT);
    const keFrac=maxKE>0?Math.min(1,KE/maxKE):0;

    roundRect(ctx,meterX,meterY,meterW,meterH,5);
    ctx.fillStyle=hexToRgba(color,0.08); ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.3); ctx.lineWidth=1; ctx.stroke();

    // Fill level
    const fillH=meterH*keFrac;
    roundRect(ctx,meterX,meterY+meterH-fillH,meterW,fillH,5);
    const mGrd=ctx.createLinearGradient(0,meterY+meterH,0,meterY);
    mGrd.addColorStop(0,hexToRgba(color,0.7));
    mGrd.addColorStop(1,hexToRgba(color,0.95));
    ctx.fillStyle=mGrd; ctx.fill();

    ctx.font=`600 9px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.6); ctx.textAlign="center"; ctx.textBaseline="top";
    ctx.fillText("KE",meterX+meterW/2,meterY+meterH+5);
    ctx.fillText(`${(KE/1000).toFixed(1)}kJ`,meterX+meterW/2,meterY+meterH+16);

    // ── HUD ──────────────────────────────────────────────────────
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.036)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.7);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`m=${m} kg · a=${a} m/s²  →  F=${F.toFixed(1)} N`, w/2, h-8);
  },

  /* ── 5. Schrödinger ψ  ───────────────────────────────────────── */
  waveFunction(ctx,t,w,h,vals,color){
    const n=Math.round(vals.n??1), L=vals.width??5;
    const margin={l:44,r:24,t:24,b:28};
    const pW=w-margin.l-margin.r;
    const halfH=(h-margin.t-margin.b-20)/2;
    const psiY0=margin.t+halfH*0.5;
    const probY0=margin.t+halfH*1.5+20;

    // ── ψ_n(x) wavefunction ──────────────────────────────────────
    // ψ_n(x) = sqrt(2/L) * sin(n*π*x/L)  for x in [0,L]
    const psiAmp=halfH*0.82;
    ctx.beginPath();
    for(let i=0;i<=pW;i++){
      const x=(i/pW)*L;
      const psi=Math.sqrt(2/L)*Math.sin(n*Math.PI*x/L);
      const px=margin.l+i;
      const py=psiY0-psi*psiAmp*Math.sqrt(L/2); // scale to fill
      i===0?ctx.moveTo(px,py):ctx.lineTo(px,py);
    }
    ctx.strokeStyle=hexToRgba(color,0.90); ctx.lineWidth=2.2; ctx.stroke();

    // Fill area under ψ
    ctx.beginPath();
    ctx.moveTo(margin.l,psiY0);
    for(let i=0;i<=pW;i++){
      const x=(i/pW)*L;
      const psi=Math.sqrt(2/L)*Math.sin(n*Math.PI*x/L);
      const px=margin.l+i;
      const py=psiY0-psi*psiAmp*Math.sqrt(L/2);
      ctx.lineTo(px,py);
    }
    ctx.lineTo(margin.l+pW,psiY0); ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.07); ctx.fill();

    // Axis ψ
    drawAxis(ctx,margin.l-2,psiY0,margin.l+pW+2,psiY0,color,0.30);
    drawAxis(ctx,margin.l,psiY0-psiAmp-6,margin.l,psiY0+psiAmp+6,color,0.20);
    ctx.font=`500 10px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.55); ctx.textAlign="left"; ctx.textBaseline="middle";
    ctx.fillText("ψₙ(x)",margin.l-42,psiY0);

    // ── |ψ_n(x)|²  probability density ───────────────────────────
    const probAmp=halfH*0.80;
    ctx.beginPath();
    let first=true;
    for(let i=0;i<=pW;i++){
      const x=(i/pW)*L;
      const psi=Math.sqrt(2/L)*Math.sin(n*Math.PI*x/L);
      const prob=psi*psi;
      const px=margin.l+i;
      const py=probY0-prob*probAmp*(L);
      first?(ctx.moveTo(px,py),first=false):ctx.lineTo(px,py);
    }
    ctx.strokeStyle=hexToRgba("#06D6A0",0.85); ctx.lineWidth=2; ctx.stroke();

    // Fill |ψ|²
    ctx.beginPath(); ctx.moveTo(margin.l,probY0);
    for(let i=0;i<=pW;i++){
      const x=(i/pW)*L;
      const psi=Math.sqrt(2/L)*Math.sin(n*Math.PI*x/L);
      ctx.lineTo(margin.l+i,probY0-psi*psi*probAmp*(L));
    }
    ctx.lineTo(margin.l+pW,probY0); ctx.closePath();
    ctx.fillStyle=hexToRgba("#06D6A0",0.09); ctx.fill();

    drawAxis(ctx,margin.l-2,probY0,margin.l+pW+2,probY0,color,0.30);
    ctx.fillStyle=hexToRgba("#06D6A0",0.65); ctx.textAlign="left";
    ctx.fillText("|ψ|²(x)",margin.l-42,probY0);

    // Node markers
    for(let node=1;node<n;node++){
      const nx=margin.l+(node/n)*pW;
      ctx.beginPath(); ctx.moveTo(nx,psiY0-8); ctx.lineTo(nx,psiY0+8);
      ctx.strokeStyle=hexToRgba(color,0.40); ctx.lineWidth=1;
      ctx.setLineDash([2,3]); ctx.stroke(); ctx.setLineDash([]);
    }

    // HUD
    ctx.font=`700 ${Math.round(Math.min(w,h)*0.036)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.65); ctx.textAlign="right"; ctx.textBaseline="bottom";
    ctx.fillText(`n=${n}  ·  L=${L}Å  ·  nodes=${n-1}`, w-margin.r, h-4);
  },

  /* ── 6. ∇·E = ρ/ε₀  ─────────────────────────────────────────── */
  electricField(ctx,t,w,h,vals,color){
    const rho=vals.rho??1, eps=(vals.epsilon??8.85)*1e-12;
    const sign=rho>=0?1:-1;
    const mag=Math.abs(rho);
    const cx=w/2, cy=h/2;

    // Field line count ∝ |ρ|
    const lineCount=Math.round(4+mag*2.8);
    const maxR=Math.min(w,h)*0.46;

    for(let i=0;i<lineCount;i++){
      const angle=(i/lineCount)*Math.PI*2+t*0.06;
      // Draw field line radiating outward from charge
      ctx.beginPath();
      const steps=55;
      for(let s=1;s<=steps;s++){
        const frac=s/steps;
        // Slight curvature for visual interest
        const curve=Math.sin(frac*Math.PI)*0.18*sign;
        const a=angle+curve;
        const r=5+frac*maxR;
        const fx=cx+Math.cos(a)*r*sign;
        const fy=cy+Math.sin(a)*r;
        s===1?ctx.moveTo(fx,fy):ctx.lineTo(fx,fy);
      }
      const alpha=0.25+mag*0.06;
      ctx.strokeStyle=hexToRgba(color,Math.min(0.7,alpha));
      ctx.lineWidth=1.2; ctx.stroke();

      // Arrowheads at 60% and 90% of line length
      for(const frac of [0.6, 0.9]){
        const a=angle+Math.sin(frac*Math.PI)*0.18*sign;
        const r=5+frac*maxR;
        const fx=cx+Math.cos(a)*r*sign, fy=cy+Math.sin(a)*r;
        const a2=angle+Math.sin((frac+0.02)*Math.PI)*0.18*sign;
        const r2=5+(frac+0.02)*maxR;
        const fx2=cx+Math.cos(a2)*r2*sign, fy2=cy+Math.sin(a2)*r2;
        const da=Math.atan2(fy2-fy,fx2-fx);
        ctx.beginPath();
        ctx.moveTo(fx+Math.cos(da)*6,fy+Math.sin(da)*6);
        ctx.lineTo(fx+Math.cos(da-2.4)*5,fy+Math.sin(da-2.4)*5);
        ctx.lineTo(fx+Math.cos(da+2.4)*5,fy+Math.sin(da+2.4)*5);
        ctx.closePath();
        ctx.fillStyle=hexToRgba(color,Math.min(0.65,alpha+0.05)); ctx.fill();
      }
    }

    // Central charge
    const chargeR=7+mag*1.5;
    const chargeGrd=ctx.createRadialGradient(cx,cy,0,cx,cy,chargeR*2);
    chargeGrd.addColorStop(0,rho>=0?"rgba(255,255,255,0.95)":"rgba(255,100,100,0.95)");
    chargeGrd.addColorStop(0.5,hexToRgba(color,0.9));
    chargeGrd.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath(); ctx.arc(cx,cy,chargeR*2,0,Math.PI*2);
    ctx.fillStyle=chargeGrd; ctx.fill();

    // ± label on charge
    ctx.font=`800 ${Math.round(chargeR*1.8)}px 'Inter',sans-serif`;
    ctx.fillStyle="rgba(255,255,255,0.95)";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(rho>=0?"+":"−",cx,cy);

    // HUD
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.033)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.65);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`ρ = ${rho.toFixed(1)} C/m³  ·  ${sign>0?"outward (source)":"inward (sink)"}`, cx, h-8);
  },

  /* ── 7. ΔS ≥ 0  (entropy particles) ────────────────────────── */
  entropyParticles(ctx,t,w,h,vals,color){
    const N=Math.round(vals.particles??40), T_K=vals.temp??300;
    const k_B=1.381e-23, m_N2=4.652e-26; // nitrogen ~28 amu
    const v_rms=Math.sqrt(3*k_B*T_K/m_N2); // m/s
    const v_norm=v_rms/700; // normalized speed for display

    // Box dimensions
    const box={x:40,y:40,w:w-80,h:h-80};

    // Box walls
    ctx.strokeStyle=hexToRgba(color,0.35); ctx.lineWidth=2;
    roundRect(ctx,box.x,box.y,box.w,box.h,6);
    ctx.stroke();
    ctx.fillStyle=hexToRgba(color,0.03); ctx.fill();

    // Particle simulation: deterministic Lissajous-like paths
    // Each particle has a unique phase and frequency derived from its index
    for(let i=0;i<N;i++){
      const seed=(i*2654435761)>>>0; // bit-mix for variety
      const phi1=(seed%1000)/1000*Math.PI*2;
      const phi2=((seed>>10)%1000)/1000*Math.PI*2;
      const fx=0.5+((seed>>5)%7)*0.07; // x-frequency band
      const fy=0.5+((seed>>12)%7)*0.07;

      // Speed scale: v_norm drives oscillation frequency
      const spd=0.2+v_norm*(0.5+((seed>>20)%100)/200);
      const px=box.x+box.w*0.5+Math.sin(fx*t*spd*Math.PI+phi1)*box.w*0.44;
      const py=box.y+box.h*0.5+Math.cos(fy*t*spd*Math.PI+phi2)*box.h*0.44;

      // Color: hot particles are redder, cold are bluer
      const hue=rho => hexToRgba(color,rho); // simplified
      const heat=Math.min(1,(spd-0.2)/1.5);
      const pColor=heat>0.6 ? "#FF6B6B" : heat>0.3 ? color : "#A89CFF";

      // Particle
      const pr=2+heat*1.5;
      ctx.beginPath(); ctx.arc(px,py,pr,0,Math.PI*2);
      ctx.fillStyle=hexToRgba(pColor,0.75+heat*0.2); ctx.fill();
    }

    // ── Maxwell-Boltzmann speed histogram (right portion) ────────
    const histX=box.x+box.w*0.68, histY=box.y+10;
    const histW=box.w*0.28, histH=box.h*0.55;
    const bins=12;
    const vMax=v_rms*3;

    // Analytical M-B distribution: f(v)=4π*(m/2πkT)^(3/2)*v²*exp(-mv²/2kT)
    function mbDist(v){
      const A=4*Math.PI*Math.pow(m_N2/(2*Math.PI*k_B*T_K),1.5);
      return A*v*v*Math.exp(-m_N2*v*v/(2*k_B*T_K));
    }
    const binVals=[];
    let maxBin=0;
    for(let b=0;b<bins;b++){
      const v=(b+0.5)*vMax/bins;
      const f=mbDist(v);
      binVals.push(f);
      if(f>maxBin)maxBin=f;
    }

    // Draw histogram bars
    const bw=(histW-4)/bins;
    for(let b=0;b<bins;b++){
      const barH=(binVals[b]/maxBin)*histH;
      const bx=histX+b*bw;
      const by=histY+histH-barH;
      const heat=b/bins;
      const bColor=heat>0.6?"#FF6B6B":heat>0.3?color:"#A89CFF";
      roundRect(ctx,bx+1,by,bw-2,barH,2);
      ctx.fillStyle=hexToRgba(bColor,0.65); ctx.fill();
    }

    // Histogram axes
    drawAxis(ctx,histX,histY+histH,histX+histW,histY+histH,color,0.35);
    ctx.font=`500 9px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.5); ctx.textAlign="center";
    ctx.fillText("v (speed)",histX+histW/2,histY+histH+14);
    ctx.fillText("v_rms="+Math.round(v_rms)+"m/s",histX+histW/2,histY-6);

    // HUD
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.034)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.65);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`N=${N} particles  ·  T=${T_K}K  ·  v_rms=${Math.round(v_rms)} m/s`, w/2, h-4);
  },

  /* ── 8. Gμν = 8πG Tμν  ──────────────────────────────────────── */
  spacetimeWarp(ctx,t,w,h,vals,color){
    const M_sol=vals.mass??1, r_AU=vals.radius??1.5;
    const G=6.674e-11, M_sun=1.989e30, AU=1.496e11, c_light=3e8;
    const M=M_sol*M_sun, r=r_AU*AU;
    const rs=(2*G*M)/(c_light*c_light); // Schwarzschild radius (m)
    const v_orb=Math.sqrt(G*M/r)/1000; // orbital speed km/s

    const cx=w/2, cy=h/2;
    const gridSpacing=30;

    // ── warped spacetime grid ─────────────────────────────────────
    // Each grid point displaced toward center by a Schwarzschild-inspired warp
    const warpStrength=Math.min(60, M_sol*18);

    function warpPoint(gx,gy){
      const dx=gx-cx, dy=gy-cy;
      const d=Math.sqrt(dx*dx+dy*dy)||0.1;
      const w_factor=warpStrength/(d+warpStrength*0.5);
      return {x:gx-dx*w_factor*0.55, y:gy-dy*w_factor*0.55};
    }

    // Vertical lines
    ctx.lineWidth=0.8;
    for(let gx=cx%gridSpacing;gx<=w;gx+=gridSpacing){
      ctx.beginPath();
      let first=true;
      for(let gy=0;gy<=h;gy+=3){
        const {x,y}=warpPoint(gx,gy);
        first?(ctx.moveTo(x,y),first=false):ctx.lineTo(x,y);
      }
      const dist=Math.abs(gx-cx);
      ctx.strokeStyle=hexToRgba(color,0.12+Math.max(0,1-dist/120)*0.10);
      ctx.stroke();
    }
    // Horizontal lines
    for(let gy=cy%gridSpacing;gy<=h;gy+=gridSpacing){
      ctx.beginPath();
      let first=true;
      for(let gx=0;gx<=w;gx+=3){
        const {x,y}=warpPoint(gx,gy);
        first?(ctx.moveTo(x,y),first=false):ctx.lineTo(x,y);
      }
      const dist=Math.abs(gy-cy);
      ctx.strokeStyle=hexToRgba(color,0.12+Math.max(0,1-dist/120)*0.10);
      ctx.stroke();
    }

    // ── Orbital path (circle at user radius) ─────────────────────
    const maxR=Math.min(w,h)*0.48;
    const orbitR=Math.min(maxR, Math.max(28, (r_AU/5)*maxR));
    ctx.beginPath(); ctx.arc(cx,cy,orbitR,0,Math.PI*2);
    ctx.strokeStyle=hexToRgba(color,0.22); ctx.lineWidth=1;
    ctx.setLineDash([5,6]); ctx.stroke(); ctx.setLineDash([]);

    // ── Orbiting dot ─────────────────────────────────────────────
    const orbSpeed=(v_orb/30)*0.8; // visual speed
    const orbAngle=t*orbSpeed;
    const dotX=cx+Math.cos(orbAngle)*orbitR;
    const dotY=cy+Math.sin(orbAngle)*orbitR;

    // Trail
    for(let tr=1;tr<=12;tr++){
      const ta=orbAngle-tr*0.10*orbSpeed*Math.PI;
      const tx=cx+Math.cos(ta)*orbitR, ty=cy+Math.sin(ta)*orbitR;
      ctx.beginPath(); ctx.arc(tx,ty,3*(1-tr/12),0,Math.PI*2);
      ctx.fillStyle=hexToRgba(color,(1-tr/12)*0.55); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(dotX,dotY,5,0,Math.PI*2);
    ctx.fillStyle=hexToRgba(color,1); ctx.fill();

    // ── Central mass (Schwarzschild radius visualization) ─────────
    const rs_px=Math.max(6, Math.min(22, (rs/(AU*0.1))*maxR)); // visual scale
    const massGrd=ctx.createRadialGradient(cx,cy,0,cx,cy,rs_px*2.5);
    massGrd.addColorStop(0,"rgba(255,255,255,0.95)");
    massGrd.addColorStop(0.4,hexToRgba(color,0.9));
    massGrd.addColorStop(0.8,hexToRgba(color,0.3));
    massGrd.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath(); ctx.arc(cx,cy,rs_px*2.5,0,Math.PI*2);
    ctx.fillStyle=massGrd; ctx.fill();

    // ── HUD ──────────────────────────────────────────────────────
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.033)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.65);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`M=${M_sol}M☉  ·  r=${r_AU}AU  ·  v_orb=${v_orb.toFixed(1)} km/s  ·  rₛ=${(rs/1000).toFixed(1)} km`, cx, h-6);
  },

  /* ── 9. Fourier Transform  ───────────────────────────────────── */
  waveDecompose(ctx,t,w,h,vals,color){
    const f1=vals.freq1??1, f2=vals.freq2??3, A2=vals.amp2??0.5;
    const A1=1.0; // fixed amplitude for wave 1

    const margin={l:14,r:14,t:20,b:20};
    const bandH=(h-margin.t-margin.b-32)/3;
    const pW=w-margin.l-margin.r;

    // ── Three wave bands ─────────────────────────────────────────
    const bands=[
      {label:`f₁=${f1}Hz  A₁=1.0`,amp:A1,freq:f1,col:color,     yBase:margin.t+bandH*0.5},
      {label:`f₂=${f2}Hz  A₂=${A2.toFixed(2)}`,amp:A2,freq:f2,col:"#06D6A0",yBase:margin.t+bandH*1.5+12},
      {label:`composite`,amp:null,freq:null,   col:"#FF6B6B",    yBase:margin.t+bandH*2.5+24},
    ];

    for(const [bi,band] of bands.entries()){
      const bandAmp=bandH*0.40;

      // Draw zero line
      drawAxis(ctx,margin.l-2,band.yBase,margin.l+pW+2,band.yBase,band.col,0.18);

      // Draw wave
      ctx.beginPath();
      for(let i=0;i<=pW;i++){
        const xn=i/pW;
        let y;
        if(bi===2){
          // Composite
          y=band.yBase - (A1*Math.sin(2*Math.PI*f1*(xn+t*0.1)) + A2*Math.sin(2*Math.PI*f2*(xn+t*0.1)))*bandAmp/(A1+A2);
        } else {
          y=band.yBase - band.amp*Math.sin(2*Math.PI*band.freq*(xn+t*0.1))*bandAmp;
        }
        i===0?ctx.moveTo(margin.l+i,y):ctx.lineTo(margin.l+i,y);
      }
      ctx.strokeStyle=hexToRgba(band.col,0.90); ctx.lineWidth=bi===2?2.2:1.6; ctx.stroke();

      // Fill under wave for composite
      if(bi===2){
        ctx.lineTo(margin.l+pW,band.yBase); ctx.lineTo(margin.l,band.yBase); ctx.closePath();
        ctx.fillStyle=hexToRgba(band.col,0.06); ctx.fill();
      }

      // Label
      ctx.font=`600 10px 'JetBrains Mono',monospace`;
      ctx.fillStyle=hexToRgba(band.col,0.75); ctx.textAlign="left"; ctx.textBaseline="top";
      ctx.fillText(band.label, margin.l+4, band.yBase-bandAmp-14);

      // Separator line
      if(bi<2){
        const sepY=band.yBase+bandAmp+6;
        ctx.beginPath(); ctx.moveTo(margin.l,sepY); ctx.lineTo(margin.l+pW,sepY);
        ctx.strokeStyle=hexToRgba(color,0.08); ctx.lineWidth=1; ctx.stroke();
      }
    }

    // ── Frequency spectrum display (small bars, right side) ──────
    const specX=w-90, specY=h-55, specW=76, specH=38;
    const freqBins=[0.5,1,1.5,2,3,4,5,6,8,10,12,16];
    const specBW=(specW)/freqBins.length;

    ctx.font=`500 8px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.4); ctx.textAlign="center";
    ctx.fillText("Spectrum",specX+specW/2,specY-12);

    for(let b=0;b<freqBins.length;b++){
      const f=freqBins[b];
      // Power at this frequency: spike at f1 and f2
      const p1=Math.max(0,1-Math.abs(f-f1)*2)*A1;
      const p2=Math.max(0,1-Math.abs(f-f2)*2)*A2;
      const power=p1+p2;
      const bh=power*specH;
      const bx=specX+b*specBW;
      roundRect(ctx,bx+0.5,specY+specH-bh,specBW-1,bh,1.5);
      const isF1=Math.abs(f-f1)<0.4, isF2=Math.abs(f-f2)<0.4;
      ctx.fillStyle=hexToRgba(isF1?color:isF2?"#06D6A0":color,isF1||isF2?0.80:0.15);
      ctx.fill();
    }
    drawAxis(ctx,specX,specY+specH,specX+specW,specY+specH,color,0.30);
  },

  /* ── 10. Black-Scholes  ──────────────────────────────────────── */
  optionSurface(ctx,t,w,h,vals,color){
    const S_cur=vals.S??100, K=vals.K??100;
    const sigma=(vals.sigma??20)/100, r=(vals.r??5)/100, T_yr=vals.T??1;

    function bsCall(S){
      if(T_yr<=0||sigma<=0) return Math.max(0,S-K);
      const d1=(Math.log(S/K)+(r+sigma*sigma/2)*T_yr)/(sigma*Math.sqrt(T_yr));
      const d2=d1-sigma*Math.sqrt(T_yr);
      return S*normCDF(d1)-K*Math.exp(-r*T_yr)*normCDF(d2);
    }

    const margin={l:52,r:20,t:32,b:48};
    const pW=w-margin.l-margin.r, pH=h-margin.t-margin.b;
    const S_min=10, S_max=Math.max(K*2,S_cur*1.8,200);
    const maxCall=bsCall(S_max)*1.1;

    function toX(S){ return margin.l+(S-S_min)/(S_max-S_min)*pW; }
    function toY(V){ return margin.t+pH-(V/maxCall)*pH; }

    // ── Intrinsic value (payoff at expiry) ────────────────────────
    ctx.beginPath();
    ctx.moveTo(toX(S_min),toY(0));
    ctx.lineTo(toX(K),toY(0));
    ctx.lineTo(toX(S_max),toY(S_max-K));
    ctx.strokeStyle=hexToRgba(color,0.22); ctx.lineWidth=1.2;
    ctx.setLineDash([5,5]); ctx.stroke(); ctx.setLineDash([]);

    // ── Fill between BS price and intrinsic (time value) ─────────
    ctx.beginPath();
    for(let i=0;i<=pW;i++){
      const S=S_min+(i/pW)*(S_max-S_min);
      const V=bsCall(S);
      i===0?ctx.moveTo(toX(S),toY(V)):ctx.lineTo(toX(S),toY(V));
    }
    // Close to intrinsic
    for(let i=pW;i>=0;i--){
      const S=S_min+(i/pW)*(S_max-S_min);
      const intrinsic=Math.max(0,S-K);
      ctx.lineTo(toX(S),toY(intrinsic));
    }
    ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.08); ctx.fill();

    // ── BS call price curve ───────────────────────────────────────
    ctx.beginPath();
    for(let i=0;i<=pW;i++){
      const S=S_min+(i/pW)*(S_max-S_min);
      const V=bsCall(S);
      i===0?ctx.moveTo(toX(S),toY(V)):ctx.lineTo(toX(S),toY(V));
    }
    ctx.strokeStyle=hexToRgba(color,0.92); ctx.lineWidth=2.5; ctx.stroke();

    // ── Axes ──────────────────────────────────────────────────────
    drawAxis(ctx,margin.l,margin.t,margin.l,margin.t+pH,color,0.35);
    drawAxis(ctx,margin.l,margin.t+pH,margin.l+pW,margin.t+pH,color,0.35);

    // Y axis ticks
    ctx.font=`500 9px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.50); ctx.textAlign="right"; ctx.textBaseline="middle";
    for(let v=0;v<=maxCall;v+=Math.round(maxCall/4)){
      const y=toY(v);
      ctx.fillText(`$${v.toFixed(0)}`,margin.l-4,y);
      ctx.beginPath(); ctx.moveTo(margin.l-3,y); ctx.lineTo(margin.l,y);
      ctx.strokeStyle=hexToRgba(color,0.25); ctx.lineWidth=1; ctx.stroke();
    }

    // X axis ticks
    ctx.textAlign="center"; ctx.textBaseline="top";
    for(let S=Math.ceil(S_min/50)*50;S<=S_max;S+=50){
      const x=toX(S);
      ctx.fillText(`$${S}`,x,margin.t+pH+4);
      ctx.beginPath(); ctx.moveTo(x,margin.t+pH); ctx.lineTo(x,margin.t+pH+3);
      ctx.strokeStyle=hexToRgba(color,0.25); ctx.lineWidth=1; ctx.stroke();
    }
    ctx.fillText("Stock Price S",margin.l+pW/2,h-12);

    // Strike line
    const Kx=toX(K);
    ctx.beginPath(); ctx.moveTo(Kx,margin.t); ctx.lineTo(Kx,margin.t+pH);
    ctx.strokeStyle=hexToRgba("#FF6B6B",0.45); ctx.lineWidth=1;
    ctx.setLineDash([4,4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.font=`600 9px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba("#FF6B6B",0.70); ctx.textAlign="center";
    ctx.fillText(`K=$${K}`,Kx,margin.t+4);

    // ── Current stock price marker + live call value ──────────────
    const C_cur=bsCall(S_cur);
    const intrinsic_cur=Math.max(0,S_cur-K);
    const timeVal=C_cur-intrinsic_cur;
    const curX=toX(S_cur), curY=toY(C_cur);

    // Crosshair
    ctx.beginPath(); ctx.moveTo(curX,margin.t); ctx.lineTo(curX,margin.t+pH);
    ctx.moveTo(margin.l,curY); ctx.lineTo(margin.l+pW,curY);
    ctx.strokeStyle=hexToRgba(color,0.18); ctx.lineWidth=1; ctx.setLineDash([2,4]); ctx.stroke(); ctx.setLineDash([]);

    // Price dot
    ctx.beginPath(); ctx.arc(curX,curY,6,0,Math.PI*2);
    ctx.fillStyle=hexToRgba(color,1); ctx.fill();
    ctx.strokeStyle="#fff"; ctx.lineWidth=2; ctx.stroke();

    // Call value pill
    labelPill(ctx,`C = $${C_cur.toFixed(2)}`,curX,curY-20,color,11);

    // ── Delta indicator ───────────────────────────────────────────
    const delta_S=1;
    const delta_approx=(bsCall(S_cur+delta_S)-bsCall(S_cur-delta_S))/(2*delta_S);
    ctx.font=`600 ${Math.round(Math.min(w,h)*0.033)}px 'JetBrains Mono',monospace`;
    ctx.fillStyle=hexToRgba(color,0.65);
    ctx.textAlign="center"; ctx.textBaseline="bottom";
    ctx.fillText(`S=$${S_cur}  C=$${C_cur.toFixed(2)}  Δ=${delta_approx.toFixed(3)}  TV=$${timeVal.toFixed(2)}`, w/2, h-4);
  },
};

/* ══════════════════════════════════════════════════════════════════
   §5  SIMULATION CANVAS COMPONENT  ★ CORE STEP 3 ENGINE
   
   Manages a full-stage RAF loop. The `valuesRef` pattern is the key
   architectural trick: we store slider values in a ref (not just
   state) so the RAF callback always reads the LATEST values without
   needing to be recreated. This prevents the classic stale-closure
   bug where a RAF loop "sees" old slider values.
══════════════════════════════════════════════════════════════════ */
function SimulationCanvas({ eq, values }) {
  const canvasRef   = useRef(null);
  const rafRef      = useRef(null);
  const t0Ref       = useRef(null);
  const valuesRef   = useRef(values); // ← always-fresh ref
  const containerRef= useRef(null);

  // Keep valuesRef current on every render
  valuesRef.current = values;

  const renderer = SIMS[eq.canvasType] || SIMS.energyBurst;

  // ── ResizeObserver: canvas fills its container ──────────────────
  useEffect(()=>{
    const canvas=canvasRef.current, container=containerRef.current;
    if(!canvas||!container) return;

    const ro=new ResizeObserver(entries=>{
      for(const entry of entries){
        const {width,height}=entry.contentRect;
        canvas.width=Math.round(width);
        canvas.height=Math.round(height);
      }
    });
    ro.observe(container);
    // Initial size
    const {width,height}=container.getBoundingClientRect();
    canvas.width=Math.round(width)||600;
    canvas.height=Math.round(height)||400;
    return ()=>ro.disconnect();
  },[]);

  // ── RAF render loop ─────────────────────────────────────────────
  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas) return;

    function loop(ts){
      if(!t0Ref.current) t0Ref.current=ts;
      const t=(ts-t0Ref.current)/1000;
      const {width:w,height:h}=canvas;
      if(w===0||h===0){ rafRef.current=requestAnimationFrame(loop); return; }

      const ctx=canvas.getContext("2d");
      ctx.clearRect(0,0,w,h);
      renderer(ctx, t, w, h, valuesRef.current, eq.accent);
      rafRef.current=requestAnimationFrame(loop);
    }
    rafRef.current=requestAnimationFrame(loop);
    return ()=>{ cancelAnimationFrame(rafRef.current); t0Ref.current=null; };
  },[eq.id, renderer, eq.accent]);

  return(
    <div ref={containerRef} style={{position:"absolute",inset:0}}>
      <canvas
        ref={canvasRef}
        style={{display:"block",width:"100%",height:"100%"}}
        aria-label={`${eq.name} simulation`}
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §6  MINI CANVAS (hub card ambient previews — unchanged)
══════════════════════════════════════════════════════════════════ */
const MINI_RENDERERS = {
  energyBurst(ctx,t,w,h,color){
    const cx=w/2,cy=h/2,coreR=9+Math.sin(t*2.2)*3;
    const grd=ctx.createRadialGradient(cx,cy,0,cx,cy,coreR*2.5);
    grd.addColorStop(0,hexToRgba(color,0.9)); grd.addColorStop(1,hexToRgba(color,0));
    ctx.beginPath();ctx.arc(cx,cy,coreR*2.5,0,Math.PI*2);ctx.fillStyle=grd;ctx.fill();
    for(let i=0;i<7;i++){
      const angle=(i/7)*Math.PI*2+t*0.5,orbitR=24+Math.sin(t*1.1+i*0.9)*8;
      const px=cx+Math.cos(angle)*orbitR,py=cy+Math.sin(angle)*orbitR;
      ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);
      ctx.fillStyle=hexToRgba(color,0.7+Math.sin(t+i)*0.3);ctx.fill();
    }
  },
  rightTriangle(ctx,t,w,h,color){
    const m=18,pulse=Math.sin(t*1.4)*4;
    const ax=m,ay=h-m,bx=w-m+pulse,by=h-m,cx=m,cy=m+pulse;
    ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineTo(cx,cy);ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.10);ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.80);ctx.lineWidth=2;ctx.stroke();
  },
  complexCircle(ctx,t,w,h,color){
    const cx=w/2,cy=h/2,r=Math.min(w,h)/2-14;
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.strokeStyle=hexToRgba(color,0.30);ctx.lineWidth=1;ctx.stroke();
    const angle=t,px=cx+Math.cos(angle)*r,py=cy+Math.sin(angle)*r;
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(px,py);
    ctx.strokeStyle=hexToRgba(color,0.8);ctx.lineWidth=1.8;ctx.stroke();
    ctx.beginPath();ctx.arc(px,py,4.5,0,Math.PI*2);
    ctx.fillStyle=hexToRgba(color,1);ctx.fill();
  },
  forceDiagram(ctx,t,w,h,color){
    const cx=w/2,cy=h/2,arrowLen=28+Math.abs(Math.sin(t*1.3))*22;
    ctx.beginPath();ctx.roundRect&&ctx.roundRect(cx-20,cy-20,40,40,5);
    ctx.fillStyle=hexToRgba(color,0.14);ctx.fill();
    ctx.strokeStyle=hexToRgba(color,0.70);ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+arrowLen,cy);
    ctx.strokeStyle=hexToRgba(color,0.9);ctx.lineWidth=2.5;ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx+arrowLen,cy);
    ctx.lineTo(cx+arrowLen-9,cy-5);ctx.lineTo(cx+arrowLen-9,cy+5);ctx.closePath();
    ctx.fillStyle=hexToRgba(color,0.9);ctx.fill();
  },
  waveFunction(ctx,t,w,h,color){
    ctx.beginPath();
    for(let x=0;x<=w;x++){const xn=x/w,y=h/2+Math.sin(xn*Math.PI*3+t*2)*Math.sin(xn*Math.PI)*(h/2-14);x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}
    ctx.strokeStyle=hexToRgba(color,0.85);ctx.lineWidth=2;ctx.stroke();
  },
  electricField(ctx,t,w,h,color){
    const cx=w/2,cy=h/2;
    for(let i=0;i<8;i++){
      const base=(i/8)*Math.PI*2+t*0.12;ctx.beginPath();
      for(let s=1;s<=28;s++){const dist=(s/28)*(Math.min(w,h)/2-10),a=base+Math.sin(dist*0.06)*0.5;s===1?ctx.moveTo(cx+Math.cos(a)*dist,cy+Math.sin(a)*dist):ctx.lineTo(cx+Math.cos(a)*dist,cy+Math.sin(a)*dist);}
      ctx.strokeStyle=hexToRgba(color,0.45);ctx.lineWidth=1.2;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(cx,cy,6,0,Math.PI*2);ctx.fillStyle=hexToRgba(color,1);ctx.fill();
  },
  entropyParticles(ctx,t,w,h,color){
    for(let i=0;i<26;i++){
      const phase=(i*137.508*Math.PI)/180,r=(i/26)*(Math.min(w,h)/2-10);
      ctx.beginPath();ctx.arc(w/2+Math.cos(phase+t*0.25+i*0.38)*r,h/2+Math.sin(phase+t*0.18+i*0.29)*r,2.5,0,Math.PI*2);
      ctx.fillStyle=hexToRgba(color,0.45+Math.sin(t+i)*0.35);ctx.fill();
    }
  },
  spacetimeWarp(ctx,t,w,h,color){
    const cx=w/2,cy=h/2,gs=22;ctx.lineWidth=0.8;
    for(let gx=0;gx<=w;gx+=gs){ctx.beginPath();for(let gy=0;gy<=h;gy+=2){const dx=gx-cx,dy=gy-cy,d=Math.sqrt(dx*dx+dy*dy)||1,warp=30/(d+22);gy===0?ctx.moveTo(gx-(dx/d)*warp*5,gy-(dy/d)*warp*5):ctx.lineTo(gx-(dx/d)*warp*5,gy-(dy/d)*warp*5);}ctx.strokeStyle=hexToRgba(color,0.20);ctx.stroke();}
    ctx.beginPath();ctx.arc(cx,cy,7+Math.sin(t*1.5)*2,0,Math.PI*2);ctx.fillStyle=hexToRgba(color,1);ctx.fill();
  },
  waveDecompose(ctx,t,w,h,color){
    ctx.beginPath();for(let x=0;x<=w;x++){const xn=x/w,y=h/2+Math.sin(xn*Math.PI*4+t)*(h*0.18)+Math.sin(xn*Math.PI*12+t*3)*(h*0.09);x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}
    ctx.strokeStyle=hexToRgba(color,0.85);ctx.lineWidth=2;ctx.stroke();
  },
  optionSurface(ctx,t,w,h,color){
    ctx.beginPath();for(let x=10;x<w-10;x++){const s=(x/w)*200,payoff=Math.max(0,s-100),y=h-12-(payoff/110)*(h-24)+Math.sin(x*0.08+t)*3;x===10?ctx.moveTo(x,y):ctx.lineTo(x,y);}
    ctx.strokeStyle=hexToRgba(color,0.85);ctx.lineWidth=2;ctx.stroke();
  },
};

function MiniCanvas({ canvasType, accentColor }) {
  const ref=useRef(null), rafRef=useRef(null), t0=useRef(null);
  useEffect(()=>{
    const canvas=ref.current; if(!canvas) return;
    const ctx=canvas.getContext("2d");
    const render=MINI_RENDERERS[canvasType]||MINI_RENDERERS.energyBurst;
    function loop(ts){
      if(!t0.current) t0.current=ts;
      const t=(ts-t0.current)/1000,{width:cw,height:ch}=canvas;
      ctx.clearRect(0,0,cw,ch); render(ctx,t,cw,ch,accentColor);
      rafRef.current=requestAnimationFrame(loop);
    }
    rafRef.current=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(rafRef.current);
  },[canvasType,accentColor]);
  return(
    <canvas ref={ref} width={220} height={160} aria-hidden="true" style={{
      position:"absolute",inset:0,width:"100%",height:"100%",
      borderRadius:20,opacity:0.18,transition:"opacity 0.4s ease",zIndex:0,pointerEvents:"none",
    }} className="mini-canvas"/>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §7  EQUATION CARD (hub)
══════════════════════════════════════════════════════════════════ */
const CARD_HEIGHTS=[208,184,224,184,240,200,208,184,224,200];
function EquationCard({ eq, index, onSelect, isActive }) {
  const cardRef=useRef(null);
  const [hov,setHov]=useState(false);
  const fontSize=eq.latex.length>22?"0.72rem":eq.latex.length>14?"0.95rem":eq.latex.length>8?"1.2rem":"1.55rem";
  return(
    <article ref={cardRef} data-eq-id={eq.id}
      onClick={()=>!isActive&&onSelect(eq,cardRef.current)}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      tabIndex={0} role="button" aria-label={`Explore ${eq.name}`}
      onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(eq,cardRef.current);}}}
      style={{position:"relative",overflow:"hidden",cursor:isActive?"default":"pointer",
        height:CARD_HEIGHTS[index]??200,borderRadius:20,
        background:"rgba(255,255,255,0.62)",backdropFilter:"blur(16px) saturate(180%)",
        WebkitBackdropFilter:"blur(16px) saturate(180%)",
        border:`1.5px solid ${hov?hexToRgba(eq.accent,0.38):"rgba(255,255,255,0.75)"}`,
        boxShadow:hov?`0 20px 56px 0 ${hexToRgba(eq.accent,0.18)},0 4px 16px 0 ${hexToRgba(eq.accent,0.12)}`
          :"0 4px 24px rgba(26,26,46,0.07),0 1px 4px rgba(26,26,46,0.05)",
        transform:hov?"translateY(-5px) scale(1.013)":"translateY(0) scale(1)",
        transition:"all 0.35s cubic-bezier(.4,0,.2,1)",userSelect:"none",outline:"none",
        pointerEvents:isActive?"none":"auto"}}>
      <MiniCanvas canvasType={eq.canvasType} accentColor={eq.accent}/>
      <div style={{position:"absolute",inset:0,borderRadius:20,pointerEvents:"none",zIndex:1,
        background:`radial-gradient(circle at 50% 0%,${hexToRgba(eq.accent,hov?0.14:0)} 0%,transparent 70%)`,
        transition:"background 0.35s ease"}}/>
      <div style={{position:"relative",zIndex:2,display:"flex",flexDirection:"column",
        justifyContent:"space-between",height:"100%",padding:"18px 20px"}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:8}}>
          <span style={{display:"inline-flex",alignItems:"center",padding:"3px 10px",borderRadius:999,
            fontSize:"0.62rem",fontWeight:700,letterSpacing:"0.07em",textTransform:"uppercase",
            fontFamily:"'JetBrains Mono',monospace",background:eq.tagBg,color:eq.tagText}}>
            {eq.domain}
          </span>
          <span style={{fontSize:"0.62rem",fontFamily:"'JetBrains Mono',monospace",
            color:T.inkMuted,opacity:0.65,textAlign:"right",lineHeight:1.3}}>
            {eq.author}
          </span>
        </div>
        <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:"8px 0"}}>
          <span style={{fontFamily:"'JetBrains Mono','Fira Code',monospace",fontWeight:600,fontSize,
            color:T.ink,lineHeight:1,textAlign:"center",display:"block",
            textShadow:`0 0 28px ${hexToRgba(eq.accent,0.28)}`,letterSpacing:"-0.01em"}}>
            {eq.latex}
          </span>
        </div>
        <div>
          <h3 style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:700,fontSize:"0.88rem",
            color:T.ink,margin:"0 0 4px",lineHeight:1.25}}>
            {eq.name}
          </h3>
          <p style={{fontFamily:"'Inter',system-ui,sans-serif",fontSize:"0.68rem",color:T.inkMuted,
            lineHeight:1.45,margin:"0 0 8px",display:"-webkit-box",
            WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>
            {eq.description}
          </p>
          <div style={{display:"flex",alignItems:"center",gap:4,fontSize:"0.65rem",fontWeight:700,
            fontFamily:"'Inter',system-ui,sans-serif",color:eq.accent}}>
            <span>Explore</span>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path d="M2 5h6M6 3l2 2-2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
      </div>
    </article>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §8  HUB HEADER
══════════════════════════════════════════════════════════════════ */
function HubHeader() {
  const h1Ref=useRef(null),subRef=useRef(null),badgeRef=useRef(null);
  const tickerText=EQUATIONS.map(e=>e.latex).join("   ·   ");
  useEffect(()=>{
    if(window.gsap){
      const g=window.gsap;
      g.fromTo(badgeRef.current,{opacity:0,scale:0.82},{opacity:1,scale:1,duration:0.6,ease:"back.out(1.6)",delay:0.7});
      g.fromTo(h1Ref.current,{opacity:0,y:40},{opacity:1,y:0,duration:1.0,ease:"power3.out",delay:0.1});
      g.fromTo(subRef.current,{opacity:0,y:20},{opacity:1,y:0,duration:0.8,ease:"power2.out",delay:0.4});
    } else {[h1Ref,subRef,badgeRef].forEach(r=>{if(r.current)r.current.style.opacity="1";});}
  },[]);
  return(
    <header style={{position:"relative",zIndex:10,textAlign:"center",padding:"64px 24px 40px"}}>
      <div ref={badgeRef} style={{display:"inline-flex",alignItems:"center",gap:10,marginBottom:24,opacity:0}}>
        <div style={{height:1,width:48,background:"linear-gradient(90deg,transparent,#6C63FF)"}}/>
        <span style={{display:"inline-flex",alignItems:"center",padding:"4px 14px",borderRadius:999,
          fontSize:"0.62rem",fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",
          fontFamily:"'JetBrains Mono',monospace",background:"rgba(108,99,255,0.09)",color:"#6C63FF",
          border:"1px solid rgba(108,99,255,0.20)"}}>
          Interactive Museum of Equations
        </span>
        <div style={{height:1,width:48,background:"linear-gradient(90deg,#6C63FF,transparent)"}}/>
      </div>
      <h1 ref={h1Ref} style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:900,
        lineHeight:1.05,fontSize:"clamp(2.6rem,7vw,5.2rem)",color:T.ink,margin:"0 0 16px",opacity:0}}>
        The{" "}
        <em style={{fontStyle:"normal",background:"linear-gradient(135deg,#6C63FF 0%,#A89CFF 50%,#06D6A0 100%)",
          WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",backgroundClip:"text"}}>
          Language
        </em>
        <br/>of the Universe
      </h1>
      <p ref={subRef} style={{fontFamily:"'Inter',system-ui,sans-serif",fontWeight:300,color:T.inkMuted,
        fontSize:"clamp(0.92rem,2vw,1.05rem)",lineHeight:1.65,maxWidth:520,margin:"0 auto 32px",opacity:0}}>
        Ten equations that rewrote history. Explore the mathematics behind reality — then bend the variables yourself.
      </p>
      <div style={{overflow:"hidden",maskImage:"linear-gradient(90deg,transparent,black 12%,black 88%,transparent)",
        WebkitMaskImage:"linear-gradient(90deg,transparent,black 12%,black 88%,transparent)"}}>
        <div style={{whiteSpace:"nowrap",fontFamily:"'JetBrains Mono',monospace",fontSize:"0.72rem",
          color:"rgba(74,74,106,0.38)",display:"inline-block",animation:"tickerScroll 26s linear infinite"}}>
          {tickerText}&nbsp;&nbsp;&nbsp;&nbsp;{tickerText}
        </div>
      </div>
    </header>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §9  PREMIUM SLIDER
══════════════════════════════════════════════════════════════════ */
function PremiumSlider({ variable, value, onChange, accent, index }) {
  const id=`sl-${variable.key}-${index}`;
  const pct=((value-variable.min)/(variable.max-variable.min))*100;
  const trackFill=hexToRgba(accent,0.85), trackBg=hexToRgba(accent,0.12), thumbGlow=hexToRgba(accent,0.35);
  const decimals=variable.step<0.01?3:variable.step<0.1?2:variable.step<1?1:0;
  return(
    <div style={{display:"flex",flexDirection:"column",gap:6,minWidth:0}}>
      <style>{`
        #${id}{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:999px;
          background:linear-gradient(to right,${trackFill} 0%,${trackFill} ${pct}%,${trackBg} ${pct}%,${trackBg} 100%);
          outline:none;cursor:pointer;transition:background 0.05s;}
        #${id}::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;
          background:#fff;border:2.5px solid ${accent};
          box-shadow:0 0 0 4px ${thumbGlow},0 2px 8px rgba(0,0,0,0.12);cursor:pointer;
          transition:box-shadow 0.2s ease,transform 0.15s ease;}
        #${id}::-webkit-slider-thumb:hover{box-shadow:0 0 0 7px ${thumbGlow},0 4px 12px rgba(0,0,0,0.15);transform:scale(1.15);}
        #${id}::-webkit-slider-thumb:active{box-shadow:0 0 0 10px ${hexToRgba(accent,0.18)},0 4px 12px rgba(0,0,0,0.15);transform:scale(1.20);}
        #${id}::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:#fff;border:2.5px solid ${accent};box-shadow:0 0 0 4px ${thumbGlow};cursor:pointer;}
        #${id}::-moz-range-track{height:6px;border-radius:999px;background:${trackBg};}
        #${id}::-moz-range-progress{height:6px;border-radius:999px;background:${trackFill};}
        #${id}:focus-visible{outline:2px solid ${accent};outline-offset:4px;border-radius:999px;}
      `}</style>
      <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8}}>
        <label htmlFor={id} style={{fontFamily:"'Inter',system-ui,sans-serif",fontSize:"0.72rem",
          fontWeight:600,color:T.inkMuted,letterSpacing:"0.01em",whiteSpace:"nowrap"}}>
          {variable.label}
        </label>
        <div style={{display:"flex",alignItems:"baseline",gap:3}}>
          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.88rem",fontWeight:600,
            color:accent,lineHeight:1,minWidth:42,textAlign:"right"}}>
            {Number(value).toFixed(decimals)}
          </span>
          {variable.unit&&(
            <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.60rem",color:T.inkLight}}>
              {variable.unit}
            </span>
          )}
        </div>
      </div>
      <input id={id} type="range" min={variable.min} max={variable.max} step={variable.step} value={value}
        onChange={e=>onChange(variable.key,parseFloat(e.target.value))}/>
      <div style={{display:"flex",justifyContent:"space-between"}}>
        <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.58rem",color:T.inkLight}}>
          {variable.min}{variable.unit}
        </span>
        <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.58rem",color:T.inkLight}}>
          {variable.max}{variable.unit}
        </span>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §10  SANDBOX SHELL  (upgraded: real SimulationCanvas replaces placeholder)
══════════════════════════════════════════════════════════════════ */
function computeReadout(eq, values) {
  const v=values;
  switch(eq.id){
    case "mass-energy":   return `E = ${((v.m??1)*Math.pow((v.c??3)*1e8,2)).toExponential(3)} J`;
    case "pythagorean":   return `c = ${Math.sqrt(Math.pow(v.a??3,2)+Math.pow(v.b??4,2)).toFixed(3)} units`;
    case "newtons-second":return `F = ${((v.m??5)*(v.a??9.8)).toFixed(2)} N`;
    case "euler-identity":{ const th=v.theta??Math.PI; return `e^(iθ) = ${Math.cos(th).toFixed(3)} + ${Math.sin(th).toFixed(3)}i`; }
    case "schrodinger":   return `n=${v.n??1}  ·  λ = ${(2*(v.width??5)/(v.n??1)).toFixed(2)} Å`;
    case "maxwell":       return `E_div = ${((v.rho??1)/((v.epsilon??8.85)*1e-12)).toExponential(2)} V/m²`;
    case "second-law-thermo": return `v_rms = ${Math.round(Math.sqrt(3*1.381e-23*(v.temp??300)/4.652e-26))} m/s`;
    case "general-relativity":{ const vOrb=Math.sqrt(6.674e-11*(v.mass??1)*1.989e30/((v.radius??1.5)*1.496e11))/1000; return `v_orb = ${vOrb.toFixed(1)} km/s`; }
    case "fourier-transform": return `f₁=${v.freq1??1}Hz + A₂·f₂=${v.freq2??3}Hz`;
    case "black-scholes":{
      const S=v.S??100,K=v.K??100,sigma=(v.sigma??20)/100,r=(v.r??5)/100,T=v.T??1;
      if(T<=0||sigma<=0) return `C = $${Math.max(0,S-K).toFixed(2)}`;
      const d1=(Math.log(S/K)+(r+sigma*sigma/2)*T)/(sigma*Math.sqrt(T));
      const d2=d1-sigma*Math.sqrt(T);
      const C=S*normCDF(d1)-K*Math.exp(-r*T)*normCDF(d2);
      return `C = $${C.toFixed(2)}`;
    }
    default: return eq.latex;
  }
}

function SandboxShell({ eq, values, onValueChange, onBack, sandboxRef, headerRef, stageRef, panelRef }) {
  if(!eq) return null;
  const readout=computeReadout(eq,values);

  return(
    <div ref={sandboxRef} style={{position:"fixed",inset:0,zIndex:48,display:"flex",flexDirection:"column",
      background:T.canvas,opacity:0,fontFamily:"'Inter',system-ui,sans-serif",overflow:"hidden"}}>

      {/* ── HEADER ──────────────────────────────────────────────── */}
      <div ref={headerRef} style={{display:"flex",alignItems:"center",justifyContent:"space-between",
        padding:"12px 24px",borderBottom:`1px solid ${hexToRgba(eq.accent,0.15)}`,
        background:"linear-gradient(135deg,rgba(255,255,255,0.96) 0%,rgba(255,255,255,0.90) 100%)",
        backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",flexShrink:0,zIndex:2}}>

        <button onClick={onBack} style={{display:"flex",alignItems:"center",gap:6,padding:"7px 16px",
          borderRadius:999,border:"none",background:"rgba(26,26,46,0.06)",cursor:"pointer",
          fontFamily:"'Inter',system-ui,sans-serif",fontSize:"0.78rem",fontWeight:600,color:T.inkMuted,
          transition:"all 0.2s ease",flexShrink:0}}
          onMouseEnter={e=>{e.currentTarget.style.background="rgba(26,26,46,0.10)";e.currentTarget.style.color=T.ink;}}
          onMouseLeave={e=>{e.currentTarget.style.background="rgba(26,26,46,0.06)";e.currentTarget.style.color=T.inkMuted;}}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M9 11L5 7l4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Museum
        </button>

        <div style={{textAlign:"center",flex:1,padding:"0 16px"}}>
          <div style={{fontFamily:"'JetBrains Mono','Fira Code',monospace",fontWeight:600,
            fontSize:eq.latex.length>25?"0.82rem":eq.latex.length>16?"1.05rem":"1.4rem",
            color:eq.accent,lineHeight:1,marginBottom:3,
            textShadow:`0 0 20px ${hexToRgba(eq.accent,0.30)}`}}>
            {eq.latex}
          </div>
          <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontWeight:700,fontSize:"0.80rem",color:T.ink,opacity:0.75}}>
            {eq.name}
          </div>
        </div>

        <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0}}>
          <span style={{display:"inline-flex",alignItems:"center",padding:"3px 10px",borderRadius:999,
            fontSize:"0.60rem",fontWeight:700,letterSpacing:"0.07em",textTransform:"uppercase",
            fontFamily:"'JetBrains Mono',monospace",background:eq.tagBg,color:eq.tagText}}>
            {eq.domain}
          </span>
          {/* Live computed readout */}
          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.72rem",fontWeight:600,
            color:eq.accent,background:hexToRgba(eq.accent,0.08),
            padding:"2px 8px",borderRadius:5}}>
            {readout}
          </span>
        </div>
      </div>

      {/* ── LIVE SIMULATION STAGE ───────────────────────────────── */}
      <div ref={stageRef} style={{flex:1,position:"relative",overflow:"hidden",minHeight:0,
        background:`linear-gradient(160deg, ${hexToRgba(eq.accent,0.03)} 0%, ${T.canvas} 70%)`}}>
        {/* Subtle grid */}
        <div style={{position:"absolute",inset:0,pointerEvents:"none",
          backgroundImage:`linear-gradient(${hexToRgba(eq.accent,0.045)} 1px,transparent 1px),
                          linear-gradient(90deg,${hexToRgba(eq.accent,0.045)} 1px,transparent 1px)`,
          backgroundSize:"32px 32px",zIndex:0}}/>
        {/* The real simulation */}
        <SimulationCanvas eq={eq} values={values}/>
        {/* Insight tooltip top-right */}
        <div style={{position:"absolute",top:12,right:14,maxWidth:260,
          background:"rgba(255,255,255,0.82)",backdropFilter:"blur(8px)",
          border:`1px solid ${hexToRgba(eq.accent,0.20)}`,
          borderRadius:10,padding:"8px 12px",zIndex:10,
          boxShadow:`0 2px 16px ${hexToRgba(eq.accent,0.10)}`}}>
          <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.60rem",fontWeight:700,
            letterSpacing:"0.08em",textTransform:"uppercase",color:eq.accent,marginBottom:4}}>
            Physics insight
          </div>
          <p style={{fontFamily:"'Inter',system-ui,sans-serif",fontSize:"0.70rem",color:T.inkMuted,
            lineHeight:1.55,margin:0}}>
            {eq.insight}
          </p>
        </div>
      </div>

      {/* ── CONTROL PANEL ───────────────────────────────────────── */}
      <div ref={panelRef} style={{flexShrink:0,
        background:"linear-gradient(180deg,rgba(255,255,255,0.93) 0%,rgba(255,255,255,0.98) 100%)",
        backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",
        borderTop:`1px solid ${hexToRgba(eq.accent,0.15)}`,
        boxShadow:`0 -8px 32px ${hexToRgba(eq.accent,0.08)}`,
        padding:"18px 24px 22px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
          <div style={{width:3,height:16,borderRadius:2,
            background:`linear-gradient(180deg,${eq.accent},${hexToRgba(eq.accent,0.4)})`}}/>
          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.65rem",fontWeight:700,
            letterSpacing:"0.10em",textTransform:"uppercase",color:T.inkMuted}}>
            Variable Controls
          </span>
          <div style={{flex:1,height:1,background:`linear-gradient(90deg,${hexToRgba(eq.accent,0.20)},transparent)`}}/>
        </div>
        <div style={{display:"grid",
          gridTemplateColumns:`repeat(${Math.min(eq.variables.length,Math.max(2,eq.variables.length<=3?eq.variables.length:3))},1fr)`,
          gap:"18px 32px"}}>
          {eq.variables.map((v,i)=>(
            <PremiumSlider key={v.key} variable={v} value={values[v.key]??v.def}
              onChange={onValueChange} accent={eq.accent} index={i}/>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §11  TRANSITION OVERLAY
══════════════════════════════════════════════════════════════════ */
function TransitionOverlay({ overlayRef }) {
  return(
    <div ref={overlayRef} aria-hidden="true" style={{
      position:"fixed",zIndex:49,borderRadius:20,pointerEvents:"none",
      display:"none",transformOrigin:"top left",
      willChange:"transform, border-radius, background"}}/>
  );
}

/* ══════════════════════════════════════════════════════════════════
   §12  AMBIENT ORBS
══════════════════════════════════════════════════════════════════ */
function AmbientOrbs() {
  const orbs=[
    {w:500,h:500,top:"-100px",left:"-130px",color:"rgba(108,99,255,0.15)",dur:14},
    {w:380,h:380,top:"40%",right:"-80px",color:"rgba(6,214,160,0.12)",dur:18},
    {w:320,h:320,bottom:"8%",left:"22%",color:"rgba(255,209,102,0.13)",dur:22},
    {w:260,h:260,top:"58%",left:"58%",color:"rgba(255,107,107,0.09)",dur:16},
  ];
  return orbs.map((o,i)=>(
    <div key={i} style={{position:"fixed",borderRadius:"50%",filter:"blur(72px)",
      pointerEvents:"none",zIndex:0,width:o.w,height:o.h,top:o.top,left:o.left,
      right:o.right,bottom:o.bottom,
      background:`radial-gradient(circle,${o.color} 0%,transparent 70%)`,
      animation:`drift${i} ${o.dur}s ease-in-out infinite alternate`}}/>
  ));
}

/* ══════════════════════════════════════════════════════════════════
   §13  GSAP LOADER (singleton CDN injection)
══════════════════════════════════════════════════════════════════ */
let _gsapPromise=null;
function GSAPLoader() {
  const [,tick]=useState(0);
  useEffect(()=>{
    if(window.gsap) return;
    if(!_gsapPromise){
      _gsapPromise=new Promise(res=>{
        const s=document.createElement("script");
        s.src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js";
        s.async=true; s.onload=res;
        document.head.appendChild(s);
      });
    }
    _gsapPromise.then(()=>tick(n=>n+1));
  },[]);
  return null;
}

/* ══════════════════════════════════════════════════════════════════
   §14  ROOT APP  (transition orchestration)
   ─────────────────────────────────────────────────────────────────
   PATCH NOTE: every block that calls window.gsap.timeline(...) is now
   wrapped in an explicit `if (window.gsap) { ... } else { ... }` guard
   INSIDE its useEffect/callback, instead of relying on an early-return
   check before destructuring `gsap`. This removes the race condition
   where an effect could run (e.g. on initial mount) before the async
   GSAP <script> tag injected by GSAPLoader finishes loading, which
   previously caused "can't access property 'timeline', gsap is
   undefined" in the live preview.
══════════════════════════════════════════════════════════════════ */
export default function MuseumOfEquations() {
  const [selectedEq,  setSelectedEq]  = useState(null);
  const [view,        setView]        = useState("hub");
  const [values,      setValues]      = useState({});
  const [isAnimating, setIsAnimating] = useState(false);

  const gridRef       = useRef(null);
  const hubRef        = useRef(null);
  const overlayRef    = useRef(null);
  const sandboxRef    = useRef(null);
  const sandboxHdrRef = useRef(null);
  const sandboxStgRef = useRef(null);
  const sandboxPnlRef = useRef(null);
  const transitionData= useRef({rect:null,eq:null});

  // ── Hub card entrance stagger ───────────────────────────────────
  useEffect(()=>{
    if(!gridRef.current) return;
    const cards=gridRef.current.querySelectorAll("[data-eq-id]");
    if(window.gsap){
      const gsap=window.gsap;
      gsap.fromTo(cards,{opacity:0,y:30,scale:0.96},
        {opacity:1,y:0,scale:1,duration:0.65,ease:"power3.out",
         stagger:{amount:0.70,from:"start"},delay:0.55});
    } else {
      cards.forEach(c=>{c.style.opacity="1";});
    }
  },[]);

  const handleValueChange=useCallback((key,val)=>{
    setValues(prev=>({...prev,[key]:val}));
  },[]);

  // ── ENTER TRANSITION ──────────────────────────────────────────
  const handleSelectEq=useCallback((eq,cardNode)=>{
    if(isAnimating||!cardNode) return;

    if(!window.gsap){
      setSelectedEq(eq);
      setView("sandbox");
      return;
    }

    const gsap=window.gsap;
    setIsAnimating(true);
    const rect=cardNode.getBoundingClientRect();
    transitionData.current={rect,eq};
    const initVals={};
    eq.variables.forEach(v=>{initVals[v.key]=v.def;});
    setValues(initVals);
    const ov=overlayRef.current;
    gsap.set(ov,{display:"block",left:rect.left,top:rect.top,width:rect.width,height:rect.height,
      borderRadius:20,background:hexToRgba(eq.accent,0.18),backdropFilter:"blur(16px)",opacity:1});
    const vw=window.innerWidth,vh=window.innerHeight;
    const tl=gsap.timeline({onComplete:()=>{setSelectedEq(eq);setView("sandbox");}});
    tl.to(ov,{left:0,top:0,width:vw,height:vh,borderRadius:0,background:T.canvas,duration:0.42,ease:"expo.inOut"},0);
    tl.to(hubRef.current,{opacity:0,duration:0.22,ease:"power2.in"},0);
  },[isAnimating]);

  // ── POST-MOUNT SANDBOX REVEAL ─────────────────────────────────
  useEffect(()=>{
    if(view!=="sandbox"||!sandboxRef.current){
      if(view==="sandbox") setIsAnimating(false);
      return;
    }

    if(!window.gsap){
      sandboxRef.current.style.opacity="1";
      setIsAnimating(false);
      return;
    }

    const gsap=window.gsap, ov=overlayRef.current;
    gsap.set(sandboxRef.current,{opacity:1});
    const tl=gsap.timeline({onComplete:()=>{gsap.set(ov,{display:"none"});setIsAnimating(false);}});
    if(sandboxHdrRef.current) tl.fromTo(sandboxHdrRef.current,{opacity:0,y:-14},{opacity:1,y:0,duration:0.28,ease:"power3.out"},0);
    if(sandboxStgRef.current) tl.fromTo(sandboxStgRef.current,{opacity:0},{opacity:1,duration:0.32,ease:"power2.out"},0.06);
    if(sandboxPnlRef.current) tl.fromTo(sandboxPnlRef.current,{opacity:0,y:18},{opacity:1,y:0,duration:0.28,ease:"power3.out"},0.10);
    tl.to(ov,{opacity:0,duration:0.20,ease:"power1.in"},0.05);
  },[view]);

  // ── EXIT TRANSITION ───────────────────────────────────────────
  const handleBack=useCallback(()=>{
    if(isAnimating) return;

    if(!window.gsap){
      setView("hub");
      setTimeout(()=>setSelectedEq(null),350);
      return;
    }

    const gsap=window.gsap;
    setIsAnimating(true);
    const ov=overlayRef.current;
    const {rect,eq:exitEq}=transitionData.current;
    const vw=window.innerWidth,vh=window.innerHeight;
    gsap.set(ov,{display:"block",opacity:1,left:0,top:0,width:vw,height:vh,borderRadius:0,background:T.canvas});
    const tl=gsap.timeline({onComplete:()=>{setView("hub");setSelectedEq(null);}});
    tl.to(sandboxRef.current,{opacity:0,duration:0.18,ease:"power2.in"},0);
    tl.to(ov,{left:rect?rect.left:vw/2,top:rect?rect.top:vh/2,
      width:rect?rect.width:100,height:rect?rect.height:100,
      borderRadius:20,background:exitEq?hexToRgba(exitEq.accent,0.14):"rgba(108,99,255,0.14)",
      duration:0.38,ease:"expo.inOut"},0.12);
    tl.to(ov,{opacity:0,duration:0.18,ease:"power1.in"},0.34);
  },[isAnimating]);

  // ── HUB RE-ENTRY ──────────────────────────────────────────────
  // PATCHED: this effect runs on initial mount (view defaults to "hub"),
  // in the same render pass that GSAPLoader kicks off the async CDN
  // script. Previously this block called `gsap.timeline()` immediately
  // after `const gsap=window.gsap` with no guard, so on a cold load
  // there was a real race where window.gsap was still undefined here.
  // That was the actual crash site for "gsap is undefined".
  useEffect(()=>{
    if(view!=="hub"||!hubRef.current){
      if(view==="hub") setIsAnimating(false);
      return;
    }

    if(!window.gsap){
      hubRef.current.style.opacity="1";
      setIsAnimating(false);
      return;
    }

    const gsap=window.gsap;
    const tl=gsap.timeline({onComplete:()=>setIsAnimating(false)});
    tl.to(hubRef.current,{opacity:1,duration:0.28,ease:"power2.out"},0);
    const cards=gridRef.current?.querySelectorAll("[data-eq-id]");
    if(cards?.length) tl.fromTo(cards,{opacity:0.4,y:8},{opacity:1,y:0,duration:0.30,ease:"power2.out",stagger:{amount:0.35,from:"start"}},0);
    if(overlayRef.current) gsap.set(overlayRef.current,{display:"none"});
  },[view]);

  return(
    <div style={{minHeight:"100vh",backgroundColor:T.canvas,
      backgroundImage:"linear-gradient(rgba(108,99,255,0.027) 1px,transparent 1px),linear-gradient(90deg,rgba(108,99,255,0.027) 1px,transparent 1px)",
      backgroundSize:"48px 48px",fontFamily:"'Inter',system-ui,sans-serif",position:"relative"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        *{box-sizing:border-box;}::selection{background:rgba(108,99,255,0.16);}
        [data-eq-id]{opacity:0;}
        @keyframes tickerScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
        @keyframes drift0{from{transform:translate(0,0)}to{transform:translate(20px,-14px)}}
        @keyframes drift1{from{transform:translate(0,0)}to{transform:translate(-18px,12px)}}
        @keyframes drift2{from{transform:translate(0,0)}to{transform:translate(14px,18px)}}
        @keyframes drift3{from{transform:translate(0,0)}to{transform:translate(-12px,-16px)}}
      `}</style>
      <GSAPLoader/>
      <AmbientOrbs/>
      {/* HUB */}
      <div ref={hubRef} style={{position:"relative",opacity:view==="hub"?1:0,pointerEvents:view==="hub"?"auto":"none"}}>
        <HubHeader/>
        <main ref={gridRef} style={{position:"relative",zIndex:10,maxWidth:1100,margin:"0 auto",padding:"0 20px 96px"}}>
          <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:28}}>
            <div style={{height:1,flex:1,background:"linear-gradient(90deg,rgba(108,99,255,0.28),transparent)"}}/>
            <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:"0.6rem",fontWeight:600,
              letterSpacing:"0.12em",textTransform:"uppercase",color:`${T.inkMuted}80`}}>
              Select an equation to begin
            </span>
            <div style={{height:1,flex:1,background:"linear-gradient(90deg,transparent,rgba(108,99,255,0.28))"}}/>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))",gap:16,gridAutoRows:"min-content"}}>
            {EQUATIONS.map((eq,i)=>(
              <EquationCard key={eq.id} eq={eq} index={i} onSelect={handleSelectEq} isActive={selectedEq?.id===eq.id}/>
            ))}
          </div>
        </main>
      </div>
      {/* MORPH OVERLAY */}
      <TransitionOverlay overlayRef={overlayRef}/>
      {/* SANDBOX */}
      {selectedEq&&(
        <SandboxShell eq={selectedEq} values={values} onValueChange={handleValueChange}
          onBack={handleBack} sandboxRef={sandboxRef}
          headerRef={sandboxHdrRef} stageRef={sandboxStgRef} panelRef={sandboxPnlRef}/>
      )}
    </div>
  );
}