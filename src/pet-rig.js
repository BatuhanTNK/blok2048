'use strict';
// Painterly 2.5D Articulated Companion Rig Engine (Dragon City / Chibi Illustrated Style).
// Pure Canvas 2D — 2-bone analytical IK legs with true fox anatomy & sculpted 3-toe paws,
// flexible curved 2-bone spine, 3-bone spring plume tail, live cursor-tracking glossy almond eyes,
// and cozy plush quilted pillow sleeping pose.
(function (global) {
  const PI = Math.PI;
  const DEG = PI / 180;
  const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  const lerp = (a, b, t) => a + (b - a) * t;

  function solveIK2(rx, ry, tx, ty, L1, L2, bendSign) {
    const dx = tx - rx, dy = ty - ry;
    const rawD = Math.hypot(dx, dy) || 0.0001;
    const maxD = (L1 + L2) * 0.994;
    const minD = Math.abs(L1 - L2) + 0.5;
    const d = clamp(rawD, minD, maxD);
    const ex = rx + (dx / rawD) * d;
    const ey = ry + (dy / rawD) * d;
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const a = Math.acos(cosA);
    const base = Math.atan2(ey - ry, ex - rx);
    const ang = base + bendSign * a;
    return {
      jx: rx + Math.cos(ang) * L1,
      jy: ry + Math.sin(ang) * L1,
      ex,
      ey
    };
  }

  function stepSpring(pos, vel, target, stiffness, damping, dt) {
    const nv = (vel + (target - pos) * stiffness * dt) * Math.exp(-damping * dt);
    return [pos + nv * dt, nv];
  }

  function createFoxRigState() {
    return {
      rootX: 0, lift: 0, squash: 0,
      chestX: -16, chestY: -66, chestRot: 0,
      pelvisX: 28, pelvisY: -56, pelvisRot: 0,
      headX: -25, headY: -125, headRot: 0,
      // Cleanly spaced, sturdy 3/4 quadruped fox stance (zero bunched paws!)
      flX: -36, flY: -2, flWave: 0,
      frX: -10, frY: 4,
      blX: 20, blY: -3,
      brX: 46, brY: 4,
      earL: 0, earR: 0,
      tail1: 0, tail2: 0, tail3: 0,
      scarf1: 0, scarf2: 0,
      blink: 0, happyEyes: 0, sleepEyes: 0, mouthOpen: 0, browTilt: 0, browLift: 0,
      prevLift: 0, prevChestX: -16, prevHeadRot: 0,
      spEarL: 0, spEarLV: 0, spEarR: 0, spEarRV: 0,
      spTail1: 0, spTail1V: 0, spTail2: 0, spTail2V: 0,
      spScarf1: 0, spScarf1V: 0, spScarf2: 0, spScarf2V: 0,
      gazeX: 0, gazeY: 0, targetGazeX: 0, targetGazeY: 0,
      lastBurstMark: -1
    };
  }

  function evalFoxPose(pose, now, seed) {
    const u = clamp(pose.local / Math.max(1, pose.phaseMs), 0, 1);
    const br = Math.sin(now / 380 + seed);
    const br2 = Math.sin(now / 760 + seed * 1.3);
    const twitchCycle = ((now / 1000 + seed * 3.1) % 4.2);
    const earTwitch = twitchCycle < 0.22 ? Math.sin(PI * twitchCycle / 0.22) * 14 : 0;

    const t = {
      rootX: 0, lift: 0, squash: 0.011 * br,
      chestX: -16 + 1.0 * br2, chestY: -66 - 2.0 * br, chestRot: 1.0 * br,
      pelvisX: 28, pelvisY: -56 - 1.1 * br, pelvisRot: -0.6 * br,
      headX: -25 + 1.2 * br2, headY: -125 - 2.4 * br, headRot: -1.6 * br,
      flX: -36, flY: -2, flWave: 0,
      frX: -10, frY: 4,
      blX: 20, blY: -3,
      brX: 46, brY: 4,
      earL: -2.0 * br, earR: 2.2 * br + earTwitch,
      tail1: 7 * Math.sin(now / 420 + seed),
      tail2: 11 * Math.sin(now / 420 + seed - 0.7),
      tail3: 14 * Math.sin(now / 420 + seed - 1.4),
      scarf1: 4 * Math.sin(now / 460 + seed),
      scarf2: 6 * Math.sin(now / 430 + seed - 0.6),
      blink: 0, happyEyes: 0, sleepEyes: 0, mouthOpen: 0, browTilt: 0, browLift: 0,
      burstMark: -1, burstSparkle: false
    };

    const blinkPulse = (center, halfW = 0.042) => {
      const d = Math.abs(u - center);
      return d < halfW ? Math.cos((d / halfW) * (PI / 2)) : 0;
    };

    if (pose.phase === 'idle') {
      const w = 2 * PI * u;
      t.chestY = -66 - 2.6 * Math.sin(w);
      t.pelvisY = -56 - 1.3 * Math.sin(w - 0.3);
      t.headY = -125 - 3.2 * Math.sin(w - 0.15);
      t.headRot = -3.4 * Math.sin(w - 0.25);
      t.earL = -4 * Math.sin(w - 0.4);
      t.earR = 4.5 * Math.sin(w - 0.2) + earTwitch;
      t.tail1 = 10 * Math.sin(w - 0.2);
      t.tail2 = 15 * Math.sin(w - 0.9);
      t.tail3 = 18 * Math.sin(w - 1.5);
      t.blink = Math.max(blinkPulse(0.42, 0.055), blinkPulse(0.84, 0.045));
    } else if (pose.phase === 'curious') {
      if (u < 0.44) {
        const p = Math.sin(PI * (u / 0.44));
        t.chestX = -18 - 2.5 * p;
        t.chestY = -66 - 2.5 * p;
        t.headX = -28 - 3.5 * p;
        t.headY = -127 - 3.5 * p;
        t.headRot = 12 * p;
        t.earL = -13 * p;
        t.earR = 8 * p;
        t.browTilt = 1.0 * p;
        t.browLift = 3.0 * p;
        t.tail1 = 15 * p;
        t.tail2 = 20 * p;
        t.tail3 = 16 * p;
        t.blink = blinkPulse(0.22, 0.04);
      } else {
        // Weight shifts onto 3 grounded paws; front-left paw raises cleanly to wave with rosy paw pads!
        const v = (u - 0.44) / 0.56;
        const env = Math.sin(PI * v);
        const wave = Math.sin(4 * PI * v);
        t.chestX = -13 + 4 * env;
        t.chestY = -70 - 4 * env;
        t.chestRot = 6 * env;
        t.pelvisX = 29;
        t.pelvisY = -54 + 2 * env;
        t.headX = -21 + 3 * env;
        t.headY = -130 - 4 * env;
        t.headRot = -9 * env + 3.0 * wave * env;
        t.flX = lerp(-36, -62 + 9 * wave, env);
        t.flY = lerp(-2, -62 - 6 * Math.cos(4 * PI * v), env);
        t.flWave = env;
        t.frX = -9; t.frY = 4;
        t.blX = 20; t.blY = -3;
        t.brX = 46; t.brY = 4;
        t.earL = -10 * env + 4 * wave * env;
        t.earR = 11 * env - 3 * wave * env;
        t.tail1 = 16 * Math.sin(2 * PI * v) * env;
        t.tail2 = 22 * Math.sin(2 * PI * v - 0.7) * env;
        t.tail3 = 24 * Math.sin(2 * PI * v - 1.3) * env;
        t.scarf1 = -11 * env;
        t.scarf2 = -17 * env;
        t.mouthOpen = 0.72 * env;
        t.browLift = 4.0 * env;
        t.happyEyes = env > 0.35 ? clamp((env - 0.35) / 0.35, 0, 0.78) : 0;
        t.blink = blinkPulse(0.84, 0.04);
      }
    } else if (pose.phase === 'run') {
      const strides = 4;
      const w = strides * 2 * PI * u;
      const hop = Math.max(0, Math.sin(w));
      const dip = Math.max(0, -Math.sin(w));
      const pA = Math.sin(w);
      const liftA = Math.max(0, Math.cos(w));
      const pB = Math.sin(w + PI);
      const liftB = Math.max(0, Math.cos(w + PI));

      t.rootX = -4.5 * Math.sin(w);
      t.lift = 18 * hop;
      t.squash = -0.06 * dip + 0.05 * hop;
      t.chestX = -19 - 3.5 * pA;
      t.chestY = -66 - 6 * hop + 4.5 * dip;
      t.chestRot = -6 + 5 * Math.cos(w);
      t.pelvisX = 29 + 3 * pA;
      t.pelvisY = -57 - 4.5 * Math.max(0, Math.sin(w - 0.45)) + 3.5 * dip;
      t.pelvisRot = -3.5 - 5 * Math.cos(w - 0.3);
      t.headX = -29 - 3 * pA;
      t.headY = -123 - 5 * hop + 3.5 * dip;
      t.headRot = 6 - 4.5 * Math.cos(w - 0.25);

      t.flX = -34 - 16 * pA;
      t.flY = -2 - 15 * liftA;
      t.brX = 46 + 15 * pA;
      t.brY = 3 - 14 * liftA;
      t.frX = -10 - 16 * pB;
      t.frY = 3 - 14 * liftB;
      t.blX = 20 + 14 * pB;
      t.blY = -3 - 13 * liftB;

      t.earL = 11 + 6 * Math.sin(w - 0.5);
      t.earR = 13 + 7 * Math.sin(w - 0.4);
      t.tail1 = -14 + 13 * Math.sin(w - 0.5);
      t.tail2 = -10 + 16 * Math.sin(w - 1.1);
      t.tail3 = -6 + 18 * Math.sin(w - 1.7);
      t.scarf1 = -24 - 8 * Math.sin(w - 0.4);
      t.scarf2 = -34 - 11 * Math.sin(w - 0.7);
      t.mouthOpen = 0.52;
      t.browLift = 2.5;
      t.blink = blinkPulse(0.68, 0.035);
      const stepIdx = Math.floor(u * strides);
      if ((u * strides - stepIdx) > 0.50 && (u * strides - stepIdx) < 0.64) t.burstMark = 10 + stepIdx;
    } else if (pose.phase === 'jump') {
      if (u < 0.20) {
        const p = Math.sin(PI * (u / 0.40));
        t.squash = -0.09 * p;
        t.chestX = -16 - 3 * p;
        t.chestY = -66 + 16 * p;
        t.chestRot = -7 * p;
        t.pelvisX = 28 + 3 * p;
        t.pelvisY = -56 + 13 * p;
        t.headX = -25 - 4 * p;
        t.headY = -125 + 19 * p;
        t.headRot = -7 * p;
        t.earL = 15 * p;
        t.earR = -11 * p;
        t.tail1 = -16 * p;
        t.tail2 = -12 * p;
        t.blink = u > 0.13 ? 0.55 : 0;
      } else if (u < 0.70) {
        const v = (u - 0.20) / 0.50;
        const arc = Math.sin(PI * v);
        const vel = Math.cos(PI * v);
        t.lift = 48 * arc;
        t.squash = 0.07 * Math.abs(vel) + 0.02 * arc;
        t.chestX = -17;
        t.chestY = -70 - 3 * arc;
        t.chestRot = -9 * vel;
        t.pelvisX = 29;
        t.pelvisY = -56 + 5 * vel;
        t.headX = -26;
        t.headY = -130 - 4 * arc;
        t.headRot = -6 * arc + 4 * vel;
        t.flX = -36 - 14 * arc; t.flY = -2 - 20 * arc;
        t.frX = -10 - 10 * arc; t.frY = 3 - 18 * arc;
        t.blX = 22 + 16 * arc;  t.blY = -3 - 8 * arc;
        t.brX = 48 + 18 * arc;  t.brY = 3 - 10 * arc;
        t.earL = -15 * arc + 9 * vel;
        t.earR = 15 * arc - 9 * vel;
        t.tail1 = 20 * arc - 9 * vel;
        t.tail2 = 22 * arc - 12 * vel;
        t.tail3 = 18 * arc - 14 * vel;
        t.scarf1 = 22 * vel;
        t.scarf2 = 30 * vel;
        t.happyEyes = (v > 0.14 && v < 0.84) ? Math.sin(PI * clamp((v - 0.14) / 0.70, 0, 1)) : 0;
        t.mouthOpen = 0.88 * arc;
        t.browLift = 5 * arc;
        if (v < 0.12) { t.burstMark = 1; t.burstSparkle = true; }
      } else if (u < 0.88) {
        const p = Math.sin(PI * (u - 0.70) / 0.18);
        t.squash = -0.10 * p;
        t.chestY = -66 + 14 * p;
        t.pelvisY = -56 + 11 * p;
        t.chestRot = 4.5 * p;
        t.headY = -125 + 16 * p;
        t.headRot = 6 * p;
        t.earL = -16 * p;
        t.earR = 16 * p;
        t.tail1 = -13 * p;
        t.tail2 = -16 * p;
        t.scarf1 = -16 * p;
        t.scarf2 = -24 * p;
        t.blink = 0.55 * p;
        t.burstMark = 2;
      } else {
        const v = (u - 0.88) / 0.12;
        const p = Math.sin(PI * v);
        t.squash = 0.025 * p;
        t.headRot = -2.5 * p;
        t.tail1 = 8 * p;
        t.tail2 = 11 * p;
      }
    } else if (pose.phase === 'stretch') {
      const env = Math.pow(Math.sin(PI * u), 1.1);
      const wag = Math.sin(6 * PI * u) * env;
      t.chestX = -22 - 6 * env;
      t.chestY = -66 + 24 * env;
      t.chestRot = -16 * env;
      t.pelvisX = 30 + 3 * env;
      t.pelvisY = -56 - 11 * env;
      t.pelvisRot = -12 * env;
      t.headX = -30 - 6 * env;
      t.headY = -125 + 25 * env;
      t.headRot = 14 * env;
      t.flX = -36 - 17 * env; t.flY = -2;
      t.frX = -10 - 14 * env; t.frY = 4;
      t.blX = 20 + 3 * env;   t.blY = -3;
      t.brX = 46 + 3 * env;   t.brY = 4;
      t.earL = -10 * env;
      t.earR = 11 * env;
      t.tail1 = 22 * env + 13 * wag;
      t.tail2 = 20 * env + 18 * wag;
      t.tail3 = 16 * env + 22 * wag;
      t.scarf1 = -9 * env;
      t.scarf2 = -15 * env;
      t.happyEyes = env > 0.25 ? clamp((env - 0.25) / 0.35, 0, 1) : 0;
      t.mouthOpen = 0.36 * env;
      t.browLift = 3.0 * env;
    }
    return t;
  }

  // ---- Painterly 2.5D Primitives ----

  // Draw sculpted cute 3-toed fox paw (integrated rounded toe domes — NOT a flat oval slipper!)
  function drawFoxPaw(ctx, x, y, rot, isBack, isFar, waveAmt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    if (waveAmt > 0.35) {
      // Friendly raised waving paw facing viewer with cute rosy pink toe beans!
      ctx.beginPath();
      ctx.ellipse(0, 0, 10.5, 10.0, 0, 0, PI * 2);
      const wg = ctx.createRadialGradient(-2, -3, 1.5, 0, 0, 11);
      wg.addColorStop(0, '#6B3E2B');
      wg.addColorStop(0.65, '#3E2117');
      wg.addColorStop(1, '#28130C');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 15, 9, 0.50)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.globalAlpha = clamp((waveAmt - 0.35) / 0.40, 0, 1);
      ctx.fillStyle = '#F29F92';
      ctx.beginPath();
      ctx.ellipse(0.4, 2.2, 4.4, 3.4, 0, 0, PI * 2);
      ctx.fill();
      for (const [bx, by] of [[-4.8, -2.0], [-0.4, -4.0], [4.2, -2.0]]) {
        ctx.beginPath();
        ctx.ellipse(bx, by, 2.1, 1.85, 0, 0, PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }

    // Grounded/running sculpted 3-toe chibi fox paw (flows directly down from ankle!)
    const sc = isBack ? 1.03 : 0.98;
    ctx.scale(sc, sc);

    const paw = new Path2D();
    // Back heel -> sleek bridge -> 3 cute sculpted rounded toes along front & bottom!
    paw.moveTo(6.8, -6.0);
    paw.quadraticCurveTo(9.4, -1.2, 7.6, 2.8);
    // Flat-cushioned ground sole with 3 subtle rounded toe scallops
    paw.quadraticCurveTo(5.0, 4.4, 2.0, 3.8);
    paw.quadraticCurveTo(-1.0, 5.2, -4.4, 4.2);
    paw.quadraticCurveTo(-8.8, 4.8, -11.6, 2.2);
    // Front rounded toe tip curving smoothly back up into wrist/ankle!
    paw.bezierCurveTo(-13.4, -0.8, -10.8, -5.0, -6.2, -5.8);
    paw.quadraticCurveTo(-1.0, -7.8, 6.8, -6.0);
    paw.closePath();

    const pGrad = ctx.createRadialGradient(-3.5, -3.5, 1.2, -1.5, 0, 14);
    if (isFar) {
      pGrad.addColorStop(0.0, '#553022');
      pGrad.addColorStop(0.65, '#341B12');
      pGrad.addColorStop(1.0, '#22100A');
    } else {
      pGrad.addColorStop(0.0, '#724330');
      pGrad.addColorStop(0.60, '#412318');
      pGrad.addColorStop(1.0, '#27120C');
    }
    ctx.fillStyle = pGrad;
    ctx.fill(paw);

    // Subtle glossy warm sheen across toe knuckles
    ctx.save();
    ctx.clip(paw);
    ctx.beginPath();
    ctx.ellipse(-4.5, -2.5, 5.5, 2.2, -0.18, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 218, 186, 0.18)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(32, 14, 8, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.stroke(paw);

    // Crisp, delicate toe separation curves between the 3 rounded fox toes
    ctx.strokeStyle = 'rgba(24, 10, 6, 0.56)';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6.2, -1.4);
    ctx.quadraticCurveTo(-7.2, 1.4, -6.6, 3.6);
    ctx.moveTo(-1.4, -1.2);
    ctx.quadraticCurveTo(-2.0, 1.6, -1.6, 4.0);
    ctx.stroke();

    ctx.restore();
  }

  // Draw anatomical 2-bone tapered plush fox leg (straight athletic forelegs; plush fox-hock hind legs!)
  function drawArticulatedLeg(ctx, rx, ry, tx, ty, opts) {
    const { L1, L2, bendSign, rHip, rKnee, rAnkle, isBack, isFar, waveAmt = 0 } = opts;
    // Target ankle sits right above the paw center so paw integrates smoothly into ankle
    const ankleY = waveAmt > 0.25 ? ty : ty - 3.0;
    const ik = solveIK2(rx, ry, tx, ankleY, L1, L2, bendSign);
    const { jx, jy, ex, ey } = ik;

    const a1 = Math.atan2(jy - ry, jx - rx);
    const a2 = Math.atan2(ey - jy, ex - jx);
    const am = Math.atan2(Math.sin(a1) + Math.sin(a2), Math.cos(a1) + Math.cos(a2));
    const n1x = -Math.sin(a1), n1y = Math.cos(a1);
    const nmx = -Math.sin(am), nmy = Math.cos(am);
    const n2x = -Math.sin(a2), n2y = Math.cos(a2);

    const p0L = [rx + n1x * rHip, ry + n1y * rHip];
    const p1L = [jx + nmx * rKnee, jy + nmy * rKnee];
    const p1R = [jx - nmx * rKnee, jy - nmy * rKnee];
    const p2L = [ex + n2x * rAnkle, ey + n2y * rAnkle];
    const p2R = [ex - n2x * rAnkle, ey - n2y * rAnkle];

    const limb = new Path2D();
    limb.arc(rx, ry, rHip, a1 + PI * 0.5, a1 + PI * 1.5, false);
    limb.quadraticCurveTo(p1R[0], p1R[1], p2R[0], p2R[1]);
    limb.arc(ex, ey, rAnkle, a2 - PI * 0.5, a2 + PI * 0.5, false);
    limb.quadraticCurveTo(p1L[0], p1L[1], p0L[0], p0L[1]);
    limb.closePath();

    // Rich fox orange fur cleanly transitioning into crisp dark-chocolate lower sock!
    const grad = ctx.createLinearGradient(rx, ry, ex, ey);
    if (isFar) {
      grad.addColorStop(0.0, '#D45418');
      grad.addColorStop(0.50, '#BF4513');
      grad.addColorStop(0.66, '#5A3121');
      grad.addColorStop(1.0, '#311911');
    } else {
      grad.addColorStop(0.0, '#F17126');
      grad.addColorStop(0.48, '#E45D1B');
      grad.addColorStop(0.65, '#6A3B28');
      grad.addColorStop(1.0, '#381D13');
    }

    ctx.save();
    ctx.fillStyle = grad;
    ctx.fill(limb);

    // Subtle 3D cylindrical rim-light clipped cleanly inside the limb capsule
    if (!isFar) {
      ctx.save();
      ctx.clip(limb);
      const hiGrad = ctx.createLinearGradient(jx - rHip, jy, jx + rHip, jy);
      hiGrad.addColorStop(0, 'rgba(255, 224, 170, 0.34)');
      hiGrad.addColorStop(0.48, 'rgba(255, 196, 130, 0)');
      hiGrad.addColorStop(1, 'rgba(72, 22, 8, 0.22)');
      ctx.fillStyle = hiGrad;
      ctx.fillRect(Math.min(rx, jx, ex) - 36, Math.min(ry, jy, ey) - 36, 150, 150);
      ctx.restore();
    }

    // Integrated sculpted 3-toe paw seamlessly continuing out of ankle (ex, ey)!
    const pawLift = clamp(-ty / 20, 0, 1);
    const pawRot = waveAmt > 0.05
      ? lerp(0, -0.52, waveAmt)
      : (isBack ? 0.16 * pawLift : -0.20 * pawLift);
    drawFoxPaw(ctx, ex - 1.5, ey + 1.8, pawRot, isBack, isFar, waveAmt);
    ctx.restore();
  }

  function drawFluffyTail(ctx, bx, by, ang1, ang2, ang3) {
    const L1 = 36, L2 = 42, L3 = 34;
    const a1 = (-12 + ang1) * DEG;
    const a2 = a1 + (-34 + ang2 * 0.68) * DEG;
    const a3 = a2 + (-62 + ang3 * 0.58) * DEG;

    const p0x = bx, p0y = by;
    const p1x = p0x + Math.cos(a1) * L1, p1y = p0y + Math.sin(a1) * L1;
    const p2x = p1x + Math.cos(a2) * L2, p2y = p1y + Math.sin(a2) * L2;
    const p3x = p2x + Math.cos(a3) * L3, p3y = p2y + Math.sin(a3) * L3;

    const perp = (ax, ay, bx2, by2) => {
      const l = Math.hypot(bx2 - ax, by2 - ay) || 1;
      return [-(by2 - ay) / l, (bx2 - ax) / l];
    };
    const [n0x, n0y] = perp(p0x, p0y, p1x, p1y);
    const [n1x, n1y] = perp(p0x, p0y, p2x, p2y);
    const [n2x, n2y] = perp(p1x, p1y, p3x, p3y);

    const w0 = 15, w1 = 34, w2 = 36;
    const u0 = [p0x + n0x * w0, p0y + n0y * w0];
    const u1 = [p1x + n1x * w1, p1y + n1y * w1];
    const u2 = [p2x + n2x * w2, p2y + n2y * w2];
    const d0 = [p0x - n0x * w0, p0y - n0y * w0];
    const d1 = [p1x - n1x * (w1 * 0.88), p1y - n1y * (w1 * 0.88)];
    const d2 = [p2x - n2x * (w2 * 0.85), p2y - n2y * (w2 * 0.85)];

    const tipX = p3x + Math.cos(a3 - 0.72) * 14;
    const tipY = p3y + Math.sin(a3 - 0.72) * 14;
    const curlCtrl1 = [u2[0] + Math.cos(a2) * 26, u2[1] + Math.sin(a2) * 26];
    const curlCtrl2 = [d2[0] + Math.cos(a3) * 14, d2[1] + Math.sin(a3) * 14];

    const tailPath = new Path2D();
    tailPath.moveTo(u0[0], u0[1]);
    tailPath.bezierCurveTo(u1[0], u1[1], curlCtrl1[0], curlCtrl1[1], tipX, tipY);
    tailPath.bezierCurveTo(curlCtrl2[0], curlCtrl2[1], d1[0], d1[1], d0[0], d0[1]);
    tailPath.closePath();

    ctx.save();
    const tGrad = ctx.createRadialGradient(p1x - 4, p1y - 18, 6, p1x + 14, p1y + 12, 84);
    tGrad.addColorStop(0.0, '#FFA752');
    tGrad.addColorStop(0.45, '#ED6820');
    tGrad.addColorStop(0.82, '#C94614');
    tGrad.addColorStop(1.0, '#962E0D');
    ctx.fillStyle = tGrad;
    ctx.fill(tailPath);

    ctx.save();
    ctx.clip(tailPath);

    const midX = lerp(p1x, p2x, 0.56), midY = lerp(p1y, p2y, 0.56);
    const [tx, ty] = [Math.cos(a2), Math.sin(a2)];
    const [px, py] = [-ty, tx];
    ctx.beginPath();
    ctx.moveTo(tipX + px * 58 + tx * 34, tipY + py * 58 + ty * 34);
    ctx.lineTo(midX + px * 48, midY + py * 48);
    ctx.quadraticCurveTo(midX + px * 28 - tx * 16, midY + py * 28 - ty * 16, midX + px * 17 + tx * 8, midY + py * 17 + ty * 8);
    ctx.quadraticCurveTo(midX + px * 4 - tx * 20, midY + py * 4 - ty * 20, midX - px * 8 + tx * 10, midY - py * 8 + ty * 10);
    ctx.quadraticCurveTo(midX - px * 22 - tx * 16, midY - py * 22 - ty * 16, midX - px * 46 + tx * 4, midY - py * 46 + ty * 4);
    ctx.lineTo(tipX - px * 58 + tx * 34, tipY - py * 58 + ty * 34);
    ctx.closePath();

    const cGrad = ctx.createRadialGradient(p2x - 8, p2y - 12, 5, p2x + 10, p2y + 10, 62);
    cGrad.addColorStop(0.0, '#FFFDF7');
    cGrad.addColorStop(0.58, '#F9E9D0');
    cGrad.addColorStop(1.0, '#DFBE9B');
    ctx.fillStyle = cGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(u0[0], u0[1]);
    ctx.bezierCurveTo(u1[0], u1[1], curlCtrl1[0], curlCtrl1[1], tipX, tipY);
    ctx.strokeStyle = 'rgba(116, 36, 12, 0.24)';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(d0[0], d0[1]);
    ctx.bezierCurveTo(d1[0], d1[1], curlCtrl2[0], curlCtrl2[1], tipX, tipY);
    ctx.strokeStyle = 'rgba(255, 238, 200, 0.48)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(110, 38, 15, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke(tailPath);
    ctx.restore();
  }

  function drawTorso(ctx, cx, cy, px, py) {
    const dx = px - cx, dy = py - cy;
    const ang = Math.atan2(dy, dx);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const rC = 31, rP = 28;

    const topC = [cx - nx * (rC * 0.88), cy - ny * (rC * 0.88)];
    const topP = [px - nx * (rP * 0.90), py - ny * (rP * 0.90)];
    const botC = [cx + nx * (rC * 0.94), cy + ny * (rC * 0.94)];
    const botP = [px + nx * (rP * 0.86), py + ny * (rP * 0.86)];
    const frontX = cx - Math.cos(ang) * (rC * 0.92);
    const frontY = cy - Math.sin(ang) * (rC * 0.92);
    const rearX = px + Math.cos(ang) * (rP * 0.95);
    const rearY = py + Math.sin(ang) * (rP * 0.95);

    const torsoPath = new Path2D();
    torsoPath.moveTo(topC[0], topC[1]);
    torsoPath.bezierCurveTo(
      lerp(topC[0], topP[0], 0.36) + nx * 3, lerp(topC[1], topP[1], 0.36) + ny * 3,
      lerp(topC[0], topP[0], 0.72) - nx * 4, lerp(topC[1], topP[1], 0.72) - ny * 4,
      topP[0], topP[1]
    );
    torsoPath.bezierCurveTo(rearX + 2, topP[1] + 2, rearX + 6, rearY - 4, rearX, rearY + 4);
    torsoPath.bezierCurveTo(rearX - 2, rearY + 18, botP[0] + 10, botP[1] + 2, botP[0], botP[1]);
    torsoPath.bezierCurveTo(
      lerp(botP[0], botC[0], 0.35) + nx * 5, lerp(botP[1], botC[1], 0.35) + ny * 5,
      lerp(botP[0], botC[0], 0.70) + nx * 6, lerp(botP[1], botC[1], 0.70) + ny * 6,
      botC[0], botC[1]
    );
    torsoPath.quadraticCurveTo(frontX - 4, frontY + 12, frontX, frontY);
    torsoPath.quadraticCurveTo(frontX + 2, frontY - 17, topC[0], topC[1]);
    torsoPath.closePath();

    ctx.save();
    const bGrad = ctx.createRadialGradient(cx - 8, cy - 16, 6, (cx + px) * 0.5, (cy + py) * 0.5 + 6, 66);
    bGrad.addColorStop(0.0, '#FFA652');
    bGrad.addColorStop(0.45, '#ED6A22');
    bGrad.addColorStop(0.84, '#CC4815');
    bGrad.addColorStop(1.0, '#9B300E');
    ctx.fillStyle = bGrad;
    ctx.fill(torsoPath);

    ctx.save();
    ctx.clip(torsoPath);

    ctx.beginPath();
    ctx.moveTo(frontX - 6, frontY - 4);
    ctx.quadraticCurveTo(cx + 10, cy + 8, px + 4, py + 11);
    ctx.quadraticCurveTo(botP[0] - 4, botP[1] + 10, botC[0] - 12, botC[1] + 10);
    ctx.closePath();
    const belGrad = ctx.createLinearGradient(cx, cy - 10, cx + 10, botC[1] + 8);
    belGrad.addColorStop(0, '#FFF8EC');
    belGrad.addColorStop(0.55, '#F5DEC0');
    belGrad.addColorStop(1, '#D6B18D');
    ctx.fillStyle = belGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(topC[0], topC[1]);
    ctx.quadraticCurveTo((topC[0] + topP[0]) * 0.5, (topC[1] + topP[1]) * 0.5 - 3, topP[0], topP[1]);
    ctx.strokeStyle = 'rgba(255, 226, 170, 0.44)';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx - 4, cy - 17, 27, 15, -0.15, 0, PI * 2);
    ctx.fillStyle = 'rgba(110, 38, 14, 0.22)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(104, 36, 14, 0.32)';
    ctx.lineWidth = 1.45;
    ctx.stroke(torsoPath);

    // Plush multi-tuft fluffy cream chest ruff
    ctx.save();
    ctx.translate(cx - 9, cy - 9);
    ctx.rotate(ang * 0.30);
    const ruff = new Path2D();
    ruff.moveTo(-22, -16);
    ruff.quadraticCurveTo(2, -20, 21, -10);
    ruff.quadraticCurveTo(25, 6, 15, 21);
    ruff.quadraticCurveTo(9, 13, 5, 27);
    ruff.quadraticCurveTo(-1, 17, -6, 28);
    ruff.quadraticCurveTo(-12, 15, -18, 21);
    ruff.quadraticCurveTo(-27, 4, -22, -16);
    ruff.closePath();

    const rfGrad = ctx.createRadialGradient(-4, -4, 3, 0, 8, 33);
    rfGrad.addColorStop(0, '#FFFCF6');
    rfGrad.addColorStop(0.6, '#F7E5CA');
    rfGrad.addColorStop(1, '#DFBE9B');
    ctx.fillStyle = rfGrad;
    ctx.fill(ruff);
    ctx.save();
    ctx.clip(ruff);
    ctx.beginPath();
    ctx.ellipse(0, -14, 24, 11, 0, 0, PI * 2);
    ctx.fillStyle = 'rgba(148, 92, 54, 0.16)';
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(166, 114, 76, 0.24)';
    ctx.lineWidth = 1.15;
    ctx.stroke(ruff);
    ctx.restore();
    ctx.restore();
  }

  function drawScarf(ctx, nx, ny, rot, s1, s2) {
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(rot * DEG);

    ctx.save();
    ctx.translate(22, 4);
    ctx.rotate((-24 + s2) * DEG);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.bezierCurveTo(6, 10, 14 + s2 * 0.22, 22, 11 + s2 * 0.35, 34);
    ctx.quadraticCurveTo(2 + s2 * 0.25, 32, -5 + s2 * 0.15, 24);
    ctx.bezierCurveTo(-7, 14, -6, 6, -4, 0);
    ctx.closePath();
    const r1g = ctx.createLinearGradient(-4, 0, 14, 34);
    r1g.addColorStop(0, '#5E997B');
    r1g.addColorStop(0.5, '#7BB998');
    r1g.addColorStop(1, '#4C7F65');
    ctx.fillStyle = r1g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 76, 58, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(18, 7);
    ctx.rotate((6 + s1) * DEG);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.bezierCurveTo(5, 12, 10 + s1 * 0.22, 28, 3 + s1 * 0.35, 42);
    ctx.quadraticCurveTo(-5 + s1 * 0.22, 37, -10 + s1 * 0.14, 26);
    ctx.bezierCurveTo(-11, 14, -8, 6, -5, 0);
    ctx.closePath();
    const r2g = ctx.createLinearGradient(-8, 0, 8, 42);
    r2g.addColorStop(0, '#96CEAE');
    r2g.addColorStop(0.55, '#76B493');
    r2g.addColorStop(1, '#4C8267');
    ctx.fillStyle = r2g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 76, 58, 0.44)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, 4);
    ctx.quadraticCurveTo(0 + s1 * 0.12, 20, -1 + s1 * 0.24, 32);
    ctx.strokeStyle = 'rgba(48, 86, 66, 0.26)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-29, -5);
    ctx.bezierCurveTo(-18, 12, 14, 14, 29, -2);
    ctx.quadraticCurveTo(33, 8, 22, 16);
    ctx.bezierCurveTo(6, 24, -18, 22, -32, 8);
    ctx.quadraticCurveTo(-35, 1, -29, -5);
    ctx.closePath();
    const cGrad = ctx.createLinearGradient(-29, -4, 29, 20);
    cGrad.addColorStop(0.0, '#AEE0C2');
    cGrad.addColorStop(0.45, '#7BB998');
    cGrad.addColorStop(0.85, '#599275');
    cGrad.addColorStop(1.0, '#46765D');
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 74, 56, 0.46)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-22, 5);
    ctx.quadraticCurveTo(0, 16, 18, 8);
    ctx.strokeStyle = 'rgba(44, 82, 62, 0.26)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(22, 5, 9.5, 8.2, 0.25, 0, PI * 2);
    const kGrad = ctx.createRadialGradient(19, 2, 1.5, 22, 5, 10);
    kGrad.addColorStop(0, '#B5E5C8');
    kGrad.addColorStop(0.65, '#78B594');
    kGrad.addColorStop(1, '#4C8166');
    ctx.fillStyle = kGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 74, 56, 0.48)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  function drawFoxEar(ctx, x, y, rotDeg, scaleX, scaleY) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotDeg * DEG);
    ctx.scale(scaleX, scaleY);

    ctx.beginPath();
    ctx.moveTo(-25, 8);
    ctx.bezierCurveTo(-29, -18, -17, -50, -3, -67);
    ctx.quadraticCurveTo(1, -72, 6, -65);
    ctx.bezierCurveTo(22, -46, 29, -15, 24, 10);
    ctx.quadraticCurveTo(0, 16, -25, 8);
    ctx.closePath();

    const eGrad = ctx.createLinearGradient(-8, -70, 12, 12);
    eGrad.addColorStop(0.0, '#321810');
    eGrad.addColorStop(0.20, '#5E2B18');
    eGrad.addColorStop(0.38, '#E0591A');
    eGrad.addColorStop(0.74, '#F88232');
    eGrad.addColorStop(1.0, '#E35B1A');
    ctx.fillStyle = eGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 30, 14, 0.38)';
    ctx.lineWidth = 1.45;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.bezierCurveTo(-18, -16, -10, -40, 0, -54);
    ctx.bezierCurveTo(13, -38, 18, -14, 14, 5);
    ctx.quadraticCurveTo(0, 10, -14, 4);
    ctx.closePath();
    const inGrad = ctx.createLinearGradient(0, -52, 0, 8);
    inGrad.addColorStop(0.0, '#FCECD9');
    inGrad.addColorStop(0.52, '#F4C6AC');
    inGrad.addColorStop(1.0, '#DC9984');
    ctx.fillStyle = inGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(-7, -14, -1, -2);
    ctx.quadraticCurveTo(-3, -19, 6, -9);
    ctx.quadraticCurveTo(3, -1, 13, 5);
    ctx.quadraticCurveTo(0, 12, -16, 4);
    ctx.closePath();
    ctx.fillStyle = '#FFF6E8';
    ctx.fill();
    ctx.restore();
  }

  function drawLivingEye(ctx, cx, cy, rx, ry, gazeX, gazeY, blink, happyEyes, sleepEyes, isLeft) {
    ctx.save();
    ctx.translate(cx, cy);

    if (sleepEyes > 0.5) {
      // Relaxed downward-curved peaceful slumber eyelid (matching Bilge/Fındık sleep cards!)
      const side = isLeft ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.92, -ry * 0.10);
      ctx.quadraticCurveTo(0, ry * 0.62, rx * 0.94, -ry * 0.08);
      ctx.strokeStyle = '#33170D';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.stroke();
      // Delicate tiny sleeping lashes at outer corner
      ctx.beginPath();
      ctx.moveTo(side * rx * 0.78, ry * 0.06);
      ctx.lineTo(side * (rx * 1.06), ry * 0.22);
      ctx.moveTo(side * rx * 0.52, ry * 0.22);
      ctx.lineTo(side * (rx * 0.72), ry * 0.42);
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (happyEyes > 0.55) {
      const h = clamp((happyEyes - 0.55) / 0.45, 0, 1);
      ctx.beginPath();
      ctx.moveTo(-rx * 0.94, ry * 0.14);
      ctx.quadraticCurveTo(0, -ry * (0.76 + 0.24 * h), rx * 0.96, ry * 0.12);
      ctx.strokeStyle = '#33170D';
      ctx.lineWidth = 4.4;
      ctx.lineCap = 'round';
      ctx.stroke();
      const side = isLeft ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(side * rx * 0.84, ry * 0.04);
      ctx.lineTo(side * (rx * 1.15), -ry * 0.12);
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
      return;
    }

    const openFrac = clamp(1 - blink * 0.96, 0.04, 1);
    const topY = -ry * openFrac;
    const botY = ry * (0.76 * openFrac + 0.08);
    const tilt = isLeft ? -0.07 : 0.07;

    ctx.save();
    ctx.rotate(tilt);
    const almond = new Path2D();
    almond.moveTo(-rx, 1.2 * openFrac);
    almond.bezierCurveTo(-rx * 0.92, topY * 1.16, rx * 0.92, topY * 1.16, rx, 1.2 * openFrac);
    almond.bezierCurveTo(rx * 0.72, botY * 1.06, -rx * 0.72, botY * 1.06, -rx, 1.2 * openFrac);
    almond.closePath();

    const scGrad = ctx.createLinearGradient(0, topY, 0, botY);
    scGrad.addColorStop(0.0, '#E3D3C3');
    scGrad.addColorStop(0.30, '#FFFDF9');
    scGrad.addColorStop(1.0, '#FAF2E8');
    ctx.fillStyle = scGrad;
    ctx.fill(almond);

    ctx.save();
    ctx.clip(almond);
    const gx = clamp(gazeX, -1, 1) * (rx * 0.25);
    const gy = clamp(gazeY, -1, 1) * (ry * 0.20);
    const irR = Math.min(rx, ry) * 0.84;
    const ix = gx + (isLeft ? -0.4 : -1.0);
    const iy = gy + 0.2;

    const iGrad = ctx.createRadialGradient(ix, iy + irR * 0.24, irR * 0.14, ix, iy, irR);
    iGrad.addColorStop(0.0, '#D46E20');
    iGrad.addColorStop(0.56, '#7E3310');
    iGrad.addColorStop(0.86, '#3D1708');
    iGrad.addColorStop(1.0, '#230C04');
    ctx.beginPath();
    ctx.ellipse(ix, iy, irR * 0.94, irR * 1.04, 0, 0, PI * 2);
    ctx.fillStyle = iGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(ix + 0.5, iy + irR * 0.34, irR * 0.64, irR * 0.38, 0, 0, PI * 2);
    const bGrad = ctx.createRadialGradient(ix, iy + irR * 0.35, 0.5, ix, iy + irR * 0.35, irR * 0.66);
    bGrad.addColorStop(0, 'rgba(255, 198, 86, 0.92)');
    bGrad.addColorStop(1, 'rgba(255, 140, 42, 0)');
    ctx.fillStyle = bGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(ix, iy - 0.5, irR * 0.48, irR * 0.54, 0, 0, PI * 2);
    ctx.fillStyle = '#180904';
    ctx.fill();

    const lidSh = ctx.createLinearGradient(0, topY, 0, topY + ry * 0.55);
    lidSh.addColorStop(0, 'rgba(42, 16, 8, 0.36)');
    lidSh.addColorStop(1, 'rgba(42, 16, 8, 0)');
    ctx.fillStyle = lidSh;
    ctx.fillRect(-rx - 2, topY - 2, rx * 2 + 4, ry * 0.65);

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ix - irR * 0.34, iy - irR * 0.32, irR * 0.29, irR * 0.24, -0.35, 0, PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + irR * 0.30, iy + irR * 0.30, irR * 0.12, 0, PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(56, 22, 11, 0.30)';
    ctx.lineWidth = 1.1;
    ctx.stroke(almond);

    const side = isLeft ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.02, 1.0 * openFrac);
    ctx.bezierCurveTo(-rx * 0.92, topY * 1.20, rx * 0.92, topY * 1.20, rx * 1.02, 1.0 * openFrac);
    ctx.strokeStyle = '#2E130A';
    ctx.lineWidth = 3.9;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(side * rx * 0.92, -1.2 * openFrac);
    ctx.lineTo(side * (rx * 1.14), -3.8 * openFrac);
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawFoxHead(ctx, rg, gazeX, gazeY) {
    ctx.save();
    ctx.translate(rg.headX + gazeX * 3.8, rg.headY + gazeY * 2.6);
    ctx.rotate((rg.headRot + gazeX * 7.5) * DEG);
    ctx.scale(1.10, 1.08);

    drawFoxEar(ctx, -35, -30, -25 + rg.earL + rg.spEarL - gazeX * 4, 0.92, 0.96);
    drawFoxEar(ctx, 31, -30, 23 + rg.earR + rg.spEarR + gazeX * 4, 0.96, 1.0);

    const headPath = new Path2D();
    headPath.moveTo(-10, -45);
    headPath.quadraticCurveTo(-4, -55, 2, -46);
    headPath.quadraticCurveTo(8, -53, 13, -44);
    headPath.bezierCurveTo(34, -41, 51, -22, 54, -4);
    headPath.quadraticCurveTo(68, 2, 58, 12);
    headPath.quadraticCurveTo(66, 20, 51, 26);
    headPath.bezierCurveTo(36, 40, 11, 45, -9, 43);
    headPath.bezierCurveTo(-32, 41, -51, 29, -56, 17);
    headPath.quadraticCurveTo(-67, 10, -56, 3);
    headPath.quadraticCurveTo(-64, -6, -50, -12);
    headPath.bezierCurveTo(-47, -30, -30, -44, -10, -45);
    headPath.closePath();

    const hGrad = ctx.createRadialGradient(-14, -22, 8, 2, 4, 68);
    hGrad.addColorStop(0.0, '#FFB45E');
    hGrad.addColorStop(0.42, '#F16F24');
    hGrad.addColorStop(0.84, '#CE4A16');
    hGrad.addColorStop(1.0, '#9E320E');
    ctx.fillStyle = hGrad;
    ctx.fill(headPath);

    ctx.save();
    ctx.clip(headPath);

    ctx.beginPath();
    ctx.moveTo(-72, 2);
    ctx.bezierCurveTo(-54, -1, -40, 4, -29, 12);
    ctx.quadraticCurveTo(-19, 7, -11, 4);
    ctx.quadraticCurveTo(-2, 7, 5, 13);
    ctx.bezierCurveTo(18, 4, 40, -2, 72, 4);
    ctx.lineTo(68, 56);
    ctx.lineTo(-68, 56);
    ctx.closePath();
    const mGrad = ctx.createRadialGradient(-11, 17, 5, 0, 26, 62);
    mGrad.addColorStop(0.0, '#FFFDF9');
    mGrad.addColorStop(0.58, '#F9EAD2');
    mGrad.addColorStop(1.0, '#E0C09E');
    ctx.fillStyle = mGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-12, -33, 30, 12, -0.2, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 228, 174, 0.34)';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-4, 42, 34, 9, 0, 0, PI * 2);
    ctx.fillStyle = 'rgba(176, 122, 86, 0.24)';
    ctx.fill();

    for (const [bx, by, brx, bry] of [[-41, 18, 13, 7.2], [26, 19, 14, 7.8]]) {
      const bl = ctx.createRadialGradient(bx, by, 1, bx, by, brx);
      bl.addColorStop(0, `rgba(255, 118, 92, ${(0.30 + 0.16 * rg.happyEyes).toFixed(2)})`);
      bl.addColorStop(1, 'rgba(255, 118, 92, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, by, brx, bry, 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(104, 36, 14, 0.36)';
    ctx.lineWidth = 1.45;
    ctx.lineJoin = 'round';
    ctx.stroke(headPath);

    ctx.save();
    ctx.translate(-11 + gazeX * 1.4, 15 + gazeY * 0.8);

    const mo = clamp(rg.mouthOpen, 0, 1);
    if (mo > 0.12) {
      const mh = 3.2 + 9.5 * mo;
      const mouthPath = new Path2D();
      mouthPath.moveTo(-10.5, 4.2);
      mouthPath.quadraticCurveTo(0, 6.4, 11.5, 3.8);
      mouthPath.bezierCurveTo(10.5, 4.4 + mh * 1.12, -9.5, 4.6 + mh * 1.12, -10.5, 4.2);
      mouthPath.closePath();
      ctx.fillStyle = '#6D2224';
      ctx.fill(mouthPath);
      ctx.save();
      ctx.clip(mouthPath);
      ctx.beginPath();
      ctx.ellipse(0.5, 4.8 + mh * 0.84, 7.2, 5.0, 0, 0, PI * 2);
      ctx.fillStyle = '#F68086';
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#3C180E';
      ctx.lineWidth = 1.85;
      ctx.lineCap = 'round';
      ctx.stroke(mouthPath);
    } else {
      ctx.beginPath();
      ctx.moveTo(-11.5, 4.0);
      ctx.quadraticCurveTo(-5.2, 9.8, 0, 4.8);
      ctx.quadraticCurveTo(6.2, 10.2, 13.0, 3.6);
      ctx.strokeStyle = '#3F1B10';
      ctx.lineWidth = 2.05;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(-7.0, -4.6);
    ctx.quadraticCurveTo(0, -7.2, 7.0, -4.6);
    ctx.quadraticCurveTo(8.0, 0.4, 0, 3.4);
    ctx.quadraticCurveTo(-8.0, 0.4, -7.0, -4.6);
    ctx.closePath();
    const nGrad = ctx.createRadialGradient(-2, -3.5, 1, 0, -1, 9);
    nGrad.addColorStop(0, '#5C3224');
    nGrad.addColorStop(0.55, '#2E150E');
    nGrad.addColorStop(1, '#1A0B07');
    ctx.fillStyle = nGrad;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-2.3, -3.4, 2.7, 1.4, -0.25, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 248, 240, 0.78)';
    ctx.fill();
    ctx.restore();

    drawLivingEye(ctx, -29 + gazeX * 1.2, -3 + gazeY * 0.8, 12.2, 13.4, gazeX, gazeY, rg.blink, rg.happyEyes, rg.sleepEyes, true);
    drawLivingEye(ctx, 13 + gazeX * 1.2, -2 + gazeY * 0.8, 14.2, 14.8, gazeX, gazeY, rg.blink, rg.happyEyes, rg.sleepEyes, false);

    const bl = rg.browLift;
    const bt = rg.browTilt;
    ctx.strokeStyle = '#522210';
    ctx.lineWidth = 2.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-39, -19 - bl + bt * 2.5);
    ctx.quadraticCurveTo(-29, -26 - bl - bt * 2, -19, -21 - bl);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -21 - bl - bt * 2.5);
    ctx.quadraticCurveTo(14, -28 - bl + bt * 1.5, 25, -20 - bl + bt * 3.5);
    ctx.stroke();

    ctx.restore();
  }

  // Draw plush quilted pet pillow with raised cream piping trim & cozy fabric creases!
  function drawSleepPillow(ctx, pal) {
    const P = pal || {
      hi: '#D4F0DE', mid: '#9BD0B4', shade: '#6EA68A', deep: '#4C7E65',
      shadowRgb: '34, 66, 50', stroke: 'rgba(50, 86, 68, 0.40)', crease: 'rgba(48, 86, 66, 0.14)'
    };
    ctx.save();
    ctx.translate(192, 304);

    // 1. Soft floor contact shadow beneath cushion
    ctx.save();
    ctx.translate(0, 38);
    ctx.scale(1, 0.16);
    const sg = ctx.createRadialGradient(0, 0, 14, 0, 0, 156);
    sg.addColorStop(0, 'rgba(32, 24, 42, 0.27)');
    sg.addColorStop(0.65, 'rgba(32, 24, 42, 0.11)');
    sg.addColorStop(1, 'rgba(32, 24, 42, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 156, 0, PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Plump stuffed cushion silhouette with soft pinched pillowy corners!
    const cushion = new Path2D();
    cushion.moveTo(-124, -22);
    cushion.bezierCurveTo(-104, -48, 104, -48, 124, -22);
    cushion.bezierCurveTo(152, -8, 150, 22, 122, 35);
    cushion.bezierCurveTo(92, 50, -92, 50, -122, 35);
    cushion.bezierCurveTo(-150, 22, -152, -8, -124, -22);
    cushion.closePath();

    const pGrad = ctx.createRadialGradient(-28, -28, 18, 0, 10, 160);
    pGrad.addColorStop(0.0, P.hi);
    pGrad.addColorStop(0.38, P.mid);
    pGrad.addColorStop(0.76, P.shade);
    pGrad.addColorStop(1.0, P.deep);
    ctx.fillStyle = pGrad;
    ctx.fill(cushion);

    ctx.save();
    ctx.clip(cushion);

    // Soft stuffed underside rounding shadow
    const botGrad = ctx.createLinearGradient(0, 6, 0, 52);
    botGrad.addColorStop(0, `rgba(${P.shadowRgb}, 0)`);
    botGrad.addColorStop(0.60, `rgba(${P.shadowRgb}, 0.24)`);
    botGrad.addColorStop(1, `rgba(${P.shadowRgb}, 0.44)`);
    ctx.fillStyle = botGrad;
    ctx.fillRect(-160, 0, 320, 56);

    // Warm sunlit top-edge plush fabric glow
    ctx.beginPath();
    ctx.ellipse(-18, -22, 92, 18, -0.05, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 253, 244, 0.24)';
    ctx.fill();

    // Delicate soft fabric creases radiating from weight center
    ctx.strokeStyle = P.crease;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (const [x1, y1, cx1, cy1, x2, y2] of [
      [-128, 10, -104, 1, -86, -6],
      [-94, 28, -80, 17, -64, 11],
      [128, 10, 104, 1, 86, -6],
      [94, 28, 80, 17, 64, 11],
      [0, 38, 3, 27, 2, 18]
    ]) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx1, cy1, x2, y2);
      ctx.stroke();
    }

    // Cozy deep weight-sink shadow right where the pet curls up on top of the cushion!
    const sinkG = ctx.createRadialGradient(2, -10, 14, 2, -8, 112);
    sinkG.addColorStop(0, `rgba(${P.shadowRgb}, 0.36)`);
    sinkG.addColorStop(0.65, `rgba(${P.shadowRgb}, 0.16)`);
    sinkG.addColorStop(1, `rgba(${P.shadowRgb}, 0)`);
    ctx.fillStyle = sinkG;
    ctx.beginPath();
    ctx.ellipse(2, -8, 112, 30, 0, 0, PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = P.stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke(cushion);

    // 3. Continuous raised cream cord piping seam wrapping cleanly around the entire cushion equator!
    const piping = new Path2D();
    piping.moveTo(-124, -18);
    piping.bezierCurveTo(-148, -6, -146, 8, -126, 16);
    piping.bezierCurveTo(-92, 30, -40, 32, 0, 32);
    piping.bezierCurveTo(40, 32, 92, 30, 126, 16);
    piping.bezierCurveTo(146, 8, 148, -6, 124, -18);

    ctx.save();
    ctx.translate(0, 2.4);
    ctx.strokeStyle = `rgba(${P.shadowRgb}, 0.34)`;
    ctx.lineWidth = 5.0;
    ctx.lineCap = 'round';
    ctx.stroke(piping);
    ctx.restore();

    ctx.strokeStyle = '#FBF0DC';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.stroke(piping);
    ctx.strokeStyle = 'rgba(255, 254, 248, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.stroke(piping);

    ctx.restore();
  }

  // Cozy sleeping Poyraz curled peacefully on top of his plush quilted pillow (NO duplicate Zzz — CSS handles Zzz!)
  function drawFoxSleeping(ctx, now) {
    const S = 384;
    const br = Math.sin(now / 650);
    ctx.clearRect(0, 0, S, S);

    // Soft cozy warm aura
    const g = ctx.createRadialGradient(192, 248, 16, 192, 248, 150);
    g.addColorStop(0, 'rgba(255, 196, 138, 0.16)');
    g.addColorStop(1, 'rgba(255, 196, 138, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 1. Cozy plush quilted pet pillow underneath Poyraz!
    drawSleepPillow(ctx);

    // 2. Sleeping Poyraz nestled snugly INTO the top of the pillow!
    ctx.save();
    ctx.translate(194, 294);
    ctx.scale(1.04 * (1 + 0.014 * br), 1.04 * (1 - 0.016 * br));

    // Curled warm sleeping body mound resting on cushion
    ctx.beginPath();
    ctx.ellipse(12, -46, 84, 46, -0.05, 0, PI * 2);
    const bg = ctx.createRadialGradient(-10, -70, 12, 12, -42, 90);
    bg.addColorStop(0, '#FFA652');
    bg.addColorStop(0.55, '#E9641F');
    bg.addColorStop(1, '#A43510');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(104, 36, 14, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cute sculpted dark paws tucked neatly under chin on the pillow
    drawFoxPaw(ctx, -50, -5, 0.05, false, false, 0);
    drawFoxPaw(ctx, -20, -4, -0.04, false, false, 0);

    // Scarf resting warmly near neck
    drawScarf(ctx, -20, -40, -14, -8, -12);

    // Peaceful sleeping head with relaxed downward slumber eyelids!
    const sleepRig = createFoxRigState();
    sleepRig.headX = -30;
    sleepRig.headY = -74;
    sleepRig.headRot = -12;
    sleepRig.earL = -18;
    sleepRig.earR = 16;
    sleepRig.sleepEyes = 1;
    sleepRig.happyEyes = 0;
    sleepRig.mouthOpen = 0;
    sleepRig.browLift = -1.5;
    drawFoxHead(ctx, sleepRig, 0, 0);

    // Big fluffy tail curled lovingly around body & paws on the pillow
    const sleepTail = new Path2D();
    sleepTail.moveTo(84, -42);
    sleepTail.bezierCurveTo(106, -4, 54, 18, 4, 4);
    sleepTail.bezierCurveTo(-18, -2, -16, -24, 6, -26);
    sleepTail.bezierCurveTo(38, -28, 66, -34, 84, -42);
    sleepTail.closePath();

    ctx.save();
    const tg = ctx.createRadialGradient(54, -22, 6, 36, -6, 80);
    tg.addColorStop(0, '#FFA652');
    tg.addColorStop(0.55, '#E55F1C');
    tg.addColorStop(1, '#A3340F');
    ctx.fillStyle = tg;
    ctx.fill(sleepTail);
    ctx.save();
    ctx.clip(sleepTail);
    ctx.beginPath();
    ctx.ellipse(-2, -10, 34, 23, 0.15, 0, PI * 2);
    const cg = ctx.createRadialGradient(-4, -14, 3, -2, -10, 34);
    cg.addColorStop(0, '#FFFDF7');
    cg.addColorStop(0.65, '#F6E3C6');
    cg.addColorStop(1, '#DAB792');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(104, 36, 14, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke(sleepTail);
    ctx.restore();

    ctx.restore();
  }

  function drawFox(ctx, art, fx, pose, now, dt, snap, seed, helpers) {
    const S = 384;
    const rg = fx.rig;
    const tgt = evalFoxPose(pose, now, seed);

    const alpha = snap ? 1 : 1 - Math.exp(-15 * dt);
    rg.prevLift = rg.lift;
    rg.prevChestX = rg.chestX;
    rg.prevHeadRot = rg.headRot;

    const keys = [
      'rootX', 'lift', 'squash', 'chestX', 'chestY', 'chestRot',
      'pelvisX', 'pelvisY', 'pelvisRot', 'headX', 'headY', 'headRot',
      'flX', 'flY', 'flWave', 'frX', 'frY', 'blX', 'blY', 'brX', 'brY',
      'earL', 'earR', 'tail1', 'tail2', 'tail3', 'scarf1', 'scarf2',
      'blink', 'happyEyes', 'sleepEyes', 'mouthOpen', 'browTilt', 'browLift'
    ];
    for (const k of keys) rg[k] = lerp(rg[k], tgt[k], alpha);

    rg.gazeX += (rg.targetGazeX - rg.gazeX) * Math.min(1, dt * 11);
    rg.gazeY += (rg.targetGazeY - rg.gazeY) * Math.min(1, dt * 11);
    fx.tapVel = (fx.tapVel - fx.tapSpring * 260 * dt) * Math.exp(-11 * dt);
    fx.tapSpring += fx.tapVel * dt;

    const liftVel = snap ? 0 : (rg.lift - rg.prevLift) / Math.max(0.008, dt);
    const chestVel = snap ? 0 : (rg.chestX - rg.prevChestX) / Math.max(0.008, dt);
    if (snap) {
      rg.spEarL = rg.spEarLV = rg.spEarR = rg.spEarRV = 0;
      rg.spTail1 = rg.spTail1V = rg.spTail2 = rg.spTail2V = 0;
      rg.spScarf1 = rg.spScarf1V = rg.spScarf2 = rg.spScarf2V = 0;
    } else {
      [rg.spEarL, rg.spEarLV] = stepSpring(rg.spEarL, rg.spEarLV, clamp(-liftVel * 0.045, -14, 14), 150, 9, dt);
      [rg.spEarR, rg.spEarRV] = stepSpring(rg.spEarR, rg.spEarRV, clamp(liftVel * 0.045, -14, 14), 135, 8.5, dt);
      [rg.spTail1, rg.spTail1V] = stepSpring(rg.spTail1, rg.spTail1V, clamp(-liftVel * 0.055 + chestVel * 0.06, -18, 18), 95, 7, dt);
      [rg.spTail2, rg.spTail2V] = stepSpring(rg.spTail2, rg.spTail2V, clamp(-liftVel * 0.075 + rg.spTail1 * 0.55, -24, 24), 78, 6.2, dt);
      [rg.spScarf1, rg.spScarf1V] = stepSpring(rg.spScarf1, rg.spScarf1V, clamp(liftVel * 0.075 + chestVel * 0.08, -24, 24), 108, 6.5, dt);
      [rg.spScarf2, rg.spScarf2V] = stepSpring(rg.spScarf2, rg.spScarf2V, clamp(liftVel * 0.095 + chestVel * 0.10, -28, 28), 92, 6.0, dt);
    }

    if (helpers && helpers.spawnBurst) {
      if (tgt.burstMark >= 0 && tgt.burstMark !== rg.lastBurstMark) {
        helpers.spawnBurst(fx, art, tgt.burstSparkle ? 7 : 4, tgt.burstSparkle);
        rg.lastBurstMark = tgt.burstMark;
      } else if (tgt.burstMark < 0) {
        rg.lastBurstMark = -1;
      }
    }

    ctx.clearRect(0, 0, S, S);

    // 1. Warm habitat radial aura
    const pulse = Math.sin(now / 340 + seed);
    const auraR = 154 + 8 * pulse;
    const g = ctx.createRadialGradient(184, 224 - rg.lift * 0.45, 16, 184, 224 - rg.lift * 0.45, auraR);
    g.addColorStop(0, `rgba(${art.aura}, ${(0.18 + 0.04 * pulse).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(${art.aura}, 0.06)`);
    g.addColorStop(1, `rgba(${art.aura}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 2. Dynamic ground contact shadow scaled cleanly across all 4 grounded paws
    const sqTotal = rg.squash + fx.tapSpring;
    const crouchBonus = sqTotal < 0 ? Math.min(0.12, -sqTotal * 0.65) : 0;
    const airScale = Math.max(0.48, 1 - Math.max(0, rg.lift) / 96) * (1 + crouchBonus);
    const shAlpha = Math.max(0.08, 0.24 * Math.max(0.35, 1 - Math.max(0, rg.lift) / 78) * (1 + crouchBonus));
    const shX = 186 + rg.rootX * 0.65;
    const shR = 104 * airScale;
    const shGrad = ctx.createRadialGradient(shX, 336, 4, shX, 336, shR);
    shGrad.addColorStop(0, `rgba(28, 22, 44, ${shAlpha.toFixed(3)})`);
    shGrad.addColorStop(0.65, `rgba(28, 22, 44, ${(shAlpha * 0.42).toFixed(3)})`);
    shGrad.addColorStop(1, 'rgba(28, 22, 44, 0)');
    ctx.save();
    ctx.translate(shX, 336);
    ctx.scale(1, 14 / Math.max(1, shR));
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, PI * 2);
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.restore();

    // 3. Hero-Scaled Articulated Dragon-City Fox Rig
    const heroScale = 1.11;
    const sx = heroScale * (1 - 0.36 * sqTotal);
    const sy = heroScale * (1 + sqTotal);
    ctx.save();
    ctx.translate(182 + rg.rootX, 334 - rg.lift);
    ctx.scale(sx, sy);

    // 3a. Plush 3-bone curving plume tail
    drawFluffyTail(
      ctx,
      rg.pelvisX + 18, rg.pelvisY - 4,
      rg.tail1 + rg.spTail1,
      rg.tail2 + rg.spTail2,
      rg.tail3 + rg.spTail2 * 0.8
    );

    // 3b. Far legs behind torso (true canine hind-hock bendSign=-1; sleek athletic front leg!)
    drawArticulatedLeg(ctx, rg.pelvisX - 6, rg.pelvisY + 4, rg.blX, rg.blY, {
      L1: 27, L2: 27, bendSign: -1, rHip: 15.5, rKnee: 9.8, rAnkle: 7.0, isBack: true, isFar: true
    });
    if (rg.flWave < 0.25) {
      drawArticulatedLeg(ctx, rg.chestX - 13, rg.chestY + 11, rg.flX, rg.flY, {
        L1: 28.5, L2: 28.5, bendSign: -1, rHip: 12.8, rKnee: 9.2, rAnkle: 7.0, isBack: false, isFar: true, waveAmt: rg.flWave
      });
    }

    // 3c. Flexible curved torso + cream chest ruff + soft belly
    drawTorso(ctx, rg.chestX, rg.chestY, rg.pelvisX, rg.pelvisY);

    // 3d. Near legs in front of torso (clean wide spacing, smooth continuous thigh & sculpted 3-toe paws!)
    drawArticulatedLeg(ctx, rg.pelvisX + 7, rg.pelvisY + 4, rg.brX, rg.brY, {
      L1: 29, L2: 29, bendSign: -1, rHip: 18.8, rKnee: 10.6, rAnkle: 7.4, isBack: true, isFar: false
    });
    drawArticulatedLeg(ctx, rg.chestX + 10, rg.chestY + 12, rg.frX, rg.frY, {
      L1: 29.5, L2: 29.5, bendSign: -1, rHip: 13.8, rKnee: 9.8, rAnkle: 7.4, isBack: false, isFar: false
    });

    // Waving front-left arm cleanly in front of chest with rosy paw pads!
    if (rg.flWave >= 0.25) {
      drawArticulatedLeg(ctx, rg.chestX - 18, rg.chestY + 8, rg.flX, rg.flY, {
        L1: 27, L2: 27, bendSign: -1, rHip: 12.8, rKnee: 9.6, rAnkle: 7.4, isBack: false, isFar: false, waveAmt: rg.flWave
      });
    }

    // 3e. Sculpted sage-mint scarf collar + 2 fluttering spring ribbons
    const neckX = lerp(rg.chestX, rg.headX, 0.56);
    const neckY = lerp(rg.chestY, rg.headY, 0.56) + 8;
    drawScarf(ctx, neckX, neckY, rg.chestRot * 0.65, rg.scarf1 + rg.spScarf1, rg.scarf2 + rg.spScarf2);

    // 3f. Hero Expressive Head (live pupil-tracking almond eyes!)
    drawFoxHead(ctx, rg, rg.gazeX, rg.gazeY);

    ctx.restore();

    // 4. Floating habitat motes + jump/run/tap dust & golden sparkles
    if (helpers && helpers.drawParticles) helpers.drawParticles(ctx, fx, now, dt);
  }

  // ============================================================================
  //  BİLGE (BAYKUŞ / OWL) — Articulated Wing-Flapping Chibi Owl Companion
  // ============================================================================

  const OWL_PILLOW = {
    hi: '#E5D3F7', mid: '#BA9CE0', shade: '#8E6EC0', deep: '#654996',
    shadowRgb: '56, 38, 92', stroke: 'rgba(72, 50, 114, 0.42)', crease: 'rgba(68, 46, 108, 0.14)'
  };

  function createOwlRigState() {
    return {
      rootX: 0, lift: 0, squash: 0,
      bodyRot: 0, headX: 4, headY: -124, headRot: 0,
      wingLSpread: 0, wingLFlap: 0, wingRSpread: 0, wingRFlap: 0,
      feetTuck: 0, footLLift: 0, footRLift: 0,
      tuftL: 0, tuftR: 0,
      blink: 0, happyEyes: 0, sleepEyes: 0, beakOpen: 0, browTilt: 0, browLift: 0,
      prevLift: 0, prevHeadRot: 0,
      spTuftL: 0, spTuftLV: 0, spTuftR: 0, spTuftRV: 0,
      spGlassY: 0, spGlassYV: 0, spWingTip: 0, spWingTipV: 0,
      gazeX: 0, gazeY: 0, targetGazeX: 0, targetGazeY: 0,
      lastBurstMark: -1
    };
  }

  function evalOwlPose(pose, now, seed) {
    const u = clamp(pose.local / Math.max(1, pose.phaseMs), 0, 1);
    const br = Math.sin(now / 400 + seed);
    const br2 = Math.sin(now / 820 + seed * 1.2);
    const t = {
      rootX: 0, lift: 0, squash: 0.014 * br,
      bodyRot: 1.2 * br2, headX: 4 + 1.2 * br2, headY: -124 - 2.4 * br, headRot: -1.8 * br2,
      wingLSpread: 0.03 * Math.max(0, br), wingLFlap: 2.5 * br,
      wingRSpread: 0.03 * Math.max(0, br), wingRFlap: -2.5 * br,
      feetTuck: 0, footLLift: 0, footRLift: 0,
      tuftL: -2.5 * br, tuftR: 2.5 * br,
      blink: 0, happyEyes: 0, sleepEyes: 0, beakOpen: 0, browTilt: 0, browLift: 0,
      burstMark: -1, burstSparkle: false
    };

    const blinkPulse = (center, halfW = 0.044) => {
      const d = Math.abs(u - center);
      return d < halfW ? Math.cos((d / halfW) * (PI / 2)) : 0;
    };

    if (pose.phase === 'idle') {
      const w = 2 * PI * u;
      t.squash = 0.022 * Math.sin(w);
      t.headY = -124 - 3.0 * Math.sin(w);
      t.headRot = 4.0 * Math.sin(w - 0.3);
      t.wingLFlap = 3.5 * Math.sin(w - 0.2);
      t.wingRFlap = -3.5 * Math.sin(w - 0.2);
      t.tuftL = -4.5 * Math.sin(w - 0.4);
      t.tuftR = 4.5 * Math.sin(w - 0.2);
      t.blink = Math.max(blinkPulse(0.40, 0.055), blinkPulse(0.82, 0.045));
    } else if (pose.phase === 'curious') {
      if (u < 0.48) {
        // Wise curious owl head-tilt & thoughtful glasses glint!
        const p = Math.sin(PI * (u / 0.48));
        t.bodyRot = -3 * p;
        t.headRot = -15 * p;
        t.headX = 4 - 3 * p;
        t.tuftL = 12 * p;
        t.tuftR = -10 * p;
        t.browTilt = 1.0 * p;
        t.browLift = 3.5 * p;
        t.wingLSpread = 0.14 * p;
        t.wingLFlap = -8 * p;
        t.blink = blinkPulse(0.24, 0.045);
      } else {
        // Adorable owl wing-wave greeting & happy hoot!
        const v = (u - 0.48) / 0.52;
        const env = Math.sin(PI * v);
        const wave = Math.sin(4 * PI * v);
        t.bodyRot = 5 * env;
        t.headRot = 10 * env - 3 * wave * env;
        t.headY = -124 - 4 * env;
        t.wingLSpread = 0.92 * env;
        t.wingLFlap = (28 + 20 * wave) * env;
        t.wingRSpread = 0.22 * env;
        t.wingRFlap = -8 * env;
        t.tuftL = -10 * env;
        t.tuftR = 11 * env;
        t.beakOpen = 0.65 * env;
        t.happyEyes = env > 0.32 ? clamp((env - 0.32) / 0.35, 0, 0.78) : 0;
        t.browLift = 4 * env;
      }
    } else if (pose.phase === 'fly') {
      // Smooth 60fps Dragon-City magical hover-flight with wide fanned feathered wings!
      const flaps = 4;
      const w = flaps * 2 * PI * u;
      const flapWave = Math.sin(w);
      const liftBob = Math.sin(w - 0.85);
      const hoverEnv = Math.sin(PI * clamp(u / 0.12, 0, 1)) * Math.sin(PI * clamp((1 - u) / 0.12, 0, 1));
      const env = clamp(hoverEnv > 0 ? Math.min(1, Math.min(u / 0.12, (1 - u) / 0.12)) : 0, 0, 1);
      const smoothEnv = env * env * (3 - 2 * env);

      t.lift = (34 + 13 * liftBob) * smoothEnv;
      t.rootX = 5 * Math.sin(2 * PI * u) * smoothEnv;
      t.squash = 0.05 * liftBob * smoothEnv;
      t.bodyRot = (4 + 4.5 * Math.cos(2 * PI * u)) * smoothEnv;
      t.headY = -124 - 4 * smoothEnv - 2.5 * liftBob * smoothEnv;
      t.headRot = (-5 - 3.5 * Math.cos(2 * PI * u)) * smoothEnv;
      t.wingLSpread = 0.96 * smoothEnv;
      t.wingRSpread = 0.94 * smoothEnv;
      t.wingLFlap = (-6 + 44 * flapWave) * smoothEnv;
      t.wingRFlap = (-6 + 44 * flapWave) * smoothEnv;
      t.feetTuck = smoothEnv;
      t.tuftL = (12 - 7 * liftBob) * smoothEnv;
      t.tuftR = (-12 + 7 * liftBob) * smoothEnv;
      t.beakOpen = 0.35 * smoothEnv;
      t.browLift = 3.0 * smoothEnv;
      t.blink = blinkPulse(0.65, 0.04);
      const beatIdx = Math.floor(u * flaps);
      if ((u * flaps - beatIdx) > 0.20 && (u * flaps - beatIdx) < 0.32) {
        t.burstMark = 20 + beatIdx;
        t.burstSparkle = true;
      }
    } else if (pose.phase === 'jump') {
      if (u < 0.20) {
        const p = Math.sin(PI * (u / 0.40));
        t.squash = -0.12 * p;
        t.headY = -124 + 14 * p;
        t.wingLSpread = 0.32 * p;
        t.wingRSpread = 0.30 * p;
        t.wingLFlap = -16 * p;
        t.wingRFlap = -16 * p;
        t.tuftL = 14 * p;
        t.tuftR = -14 * p;
        t.blink = u > 0.13 ? 0.55 : 0;
      } else if (u < 0.72) {
        const v = (u - 0.20) / 0.52;
        const arc = Math.sin(PI * v);
        const vel = Math.cos(PI * v);
        t.lift = 50 * arc;
        t.squash = 0.08 * Math.abs(vel) + 0.02 * arc;
        t.headY = -124 - 6 * arc;
        t.headRot = 6 * arc - 4 * vel;
        t.wingLSpread = 0.94 * arc;
        t.wingRSpread = 0.92 * arc;
        t.wingLFlap = (16 + 34 * Math.sin(3 * PI * v)) * arc;
        t.wingRFlap = (16 + 34 * Math.sin(3 * PI * v)) * arc;
        t.feetTuck = arc;
        t.tuftL = -16 * arc;
        t.tuftR = 16 * arc;
        t.happyEyes = (v > 0.14 && v < 0.84) ? Math.sin(PI * clamp((v - 0.14) / 0.70, 0, 1)) : 0;
        t.beakOpen = 0.82 * arc;
        t.browLift = 5 * arc;
        if (v < 0.12) { t.burstMark = 1; t.burstSparkle = true; }
      } else if (u < 0.88) {
        const p = Math.sin(PI * (u - 0.72) / 0.16);
        t.squash = -0.11 * p;
        t.headY = -124 + 11 * p;
        t.wingLSpread = 0.25 * p;
        t.wingRSpread = 0.25 * p;
        t.wingLFlap = -14 * p;
        t.wingRFlap = -14 * p;
        t.blink = 0.55 * p;
        t.burstMark = 2;
      } else {
        const v = (u - 0.88) / 0.12;
        const p = Math.sin(PI * v);
        t.squash = 0.03 * p;
        t.headRot = -3 * p;
      }
    } else if (pose.phase === 'stretch') {
      // Proud fluffy owl wing-stretch & cozy chest puff!
      const env = Math.pow(Math.sin(PI * u), 1.1);
      t.squash = 0.07 * env;
      t.headY = -124 - 7 * env;
      t.headRot = -8 * env;
      t.wingLSpread = 0.96 * env;
      t.wingRSpread = 0.96 * env;
      t.wingLFlap = 22 * env;
      t.wingRFlap = 22 * env;
      t.tuftL = -14 * env;
      t.tuftR = 14 * env;
      t.happyEyes = env > 0.25 ? clamp((env - 0.25) / 0.35, 0, 1) : 0;
      t.beakOpen = 0.40 * env;
      t.browLift = 4.5 * env;
    }
    return t;
  }

  // Draw cute plump 3-toed golden owl foot with glossy dark claw tips!
  function drawOwlTalon(ctx, x, y, tuck, isRight) {
    ctx.save();
    ctx.translate(x, y - tuck * 11);
    ctx.rotate((isRight ? 0.14 : -0.14) * tuck);
    ctx.scale(1, 1 - 0.18 * tuck);

    const toes = isRight
      ? [[-10, 2, -0.35], [0, 4, 0.05], [10, 1, 0.42]]
      : [[-10, 1, -0.42], [0, 4, -0.05], [10, 2, 0.35]];

    // Small plump golden ankle cushion
    ctx.beginPath();
    ctx.ellipse(0, -4, 9, 6.5, 0, 0, PI * 2);
    ctx.fillStyle = '#D98E1E';
    ctx.fill();

    for (const [tx, ty, rot] of toes) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(rot);
      const tg = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
      tg.addColorStop(0.0, '#FFE07A');
      tg.addColorStop(0.60, '#EAA32D');
      tg.addColorStop(1.0, '#B86E12');
      ctx.beginPath();
      ctx.ellipse(0, -2, 5.2, 8.2, 0, 0, PI * 2);
      ctx.fillStyle = tg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(116, 62, 10, 0.46)';
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // Cute tiny curved espresso talon tip
      ctx.beginPath();
      ctx.moveTo(-2.4, 3.6);
      ctx.quadraticCurveTo(0, 9.2, 2.4, 3.6);
      ctx.closePath();
      ctx.fillStyle = '#4B2814';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Draw articulated layered feathered owl wing (smoothly spreads OUTWARD & UPWARD into a wide flight wing!)
  function drawOwlWing(ctx, x, y, side, spread, flapDeg, tipFlex) {
    // side: -1 = left near wing (extends toward -X), +1 = right far wing (extends toward +X)
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);

    // Negative rotation swings +Y (hanging down) smoothly toward +X (OUTWARD away from body!)
    // rest = -8 deg (snug against flank); spread = -84 deg (horizontal wide) + -flapDeg (positive flap lifts wing UP!)
    const restRot = -8;
    const spreadRot = -(84 + flapDeg);
    ctx.rotate(lerp(restRot, spreadRot, spread) * DEG);

    const len = lerp(64, 96, spread);
    const wid = lerp(29, 36, spread);
    const flex = tipFlex * spread * 0.45;

    // 1. Primary Flight Feathers fanning cleanly outward at the wing tip (5 overlapping scalloped blades!)
    const fCount = 5;
    for (let i = fCount - 1; i >= 0; i--) {
      const fFrac = i / (fCount - 1);
      const fanAng = lerp(0.18, -0.32 - 0.30 * spread, fFrac) + flex * 0.012;
      const fLen = len * (0.74 + 0.26 * (1 - Math.abs(fFrac - 0.30)));
      const fWid = lerp(9.5, 11.8, spread);
      ctx.save();
      ctx.translate(2, 10);
      ctx.rotate(fanAng);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.bezierCurveTo(-fWid, fLen * 0.45, -fWid * 0.85, fLen * 0.88, 0, fLen);
      ctx.bezierCurveTo(fWid * 0.85, fLen * 0.88, fWid, fLen * 0.45, 4, 0);
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, 0, 0, fLen);
      fg.addColorStop(0.0, i % 2 ? '#7C84E0' : '#6870D4');
      fg.addColorStop(0.55, i % 2 ? '#B5A4EB' : '#5860C2');
      fg.addColorStop(1.0, '#444BA6');
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(46, 50, 116, 0.38)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Plush Upper Wing Covert Mantle (periwinkle-lilac layered shoulder cap!)
    const mantle = new Path2D();
    mantle.moveTo(-10, -14);
    mantle.bezierCurveTo(-wid * 0.85, -8, -wid * 0.92, len * 0.38, -6, len * 0.62);
    // 3 cute scalloped covert feather curves along bottom edge of mantle
    mantle.quadraticCurveTo(4, len * 0.72, 12, len * 0.56);
    mantle.quadraticCurveTo(22, len * 0.60, 24, len * 0.42);
    mantle.bezierCurveTo(26, len * 0.14, 18, -14, -10, -14);
    mantle.closePath();

    const mGrad = ctx.createRadialGradient(-4, 4, 4, 4, len * 0.28, len * 0.68);
    mGrad.addColorStop(0.0, '#9DA4F2');
    mGrad.addColorStop(0.52, '#6E77DB');
    mGrad.addColorStop(1.0, '#4B53B5');
    ctx.fillStyle = mGrad;
    ctx.fill(mantle);

    // Soft pale-lilac secondary highlight band inside mantle
    ctx.save();
    ctx.clip(mantle);
    ctx.beginPath();
    ctx.ellipse(2, len * 0.44, wid * 0.75, 13, 0.15, 0, PI * 2);
    ctx.fillStyle = 'rgba(210, 194, 248, 0.52)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, 6, 12, 22, -0.2, 0, PI * 2);
    ctx.fillStyle = 'rgba(226, 232, 255, 0.30)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(46, 50, 116, 0.36)';
    ctx.lineWidth = 1.35;
    ctx.stroke(mantle);
    ctx.restore();
  }

  // Draw plush round feathered owl torso with scalloped pearl-lavender belly feathers!
  function drawOwlBody(ctx) {
    const body = new Path2D();
    body.moveTo(0, -118);
    body.bezierCurveTo(46, -116, 62, -74, 57, -36);
    body.bezierCurveTo(52, -8, 28, 2, 0, 2);
    body.bezierCurveTo(-28, 2, -52, -8, -57, -36);
    body.bezierCurveTo(-62, -74, -46, -116, 0, -118);
    body.closePath();

    ctx.save();
    const bGrad = ctx.createRadialGradient(-16, -78, 10, 0, -54, 72);
    bGrad.addColorStop(0.0, '#8C94EC');
    bGrad.addColorStop(0.55, '#646DD4');
    bGrad.addColorStop(1.0, '#464EA8');
    ctx.fillStyle = bGrad;
    ctx.fill(body);

    ctx.save();
    ctx.clip(body);

    // Big luminous pearl-lavender owl chest & belly
    ctx.beginPath();
    ctx.ellipse(6, -54, 46, 56, 0.05, 0, PI * 2);
    const belG = ctx.createRadialGradient(-2, -70, 8, 6, -52, 56);
    belG.addColorStop(0.0, '#FFFDFEFF');
    belG.addColorStop(0.55, '#EFE7FA');
    belG.addColorStop(0.85, '#D5C5EA');
    belG.addColorStop(1.0, '#B29BD4');
    ctx.fillStyle = belG;
    ctx.fill();

    // 4 neat curved rows of soft scalloped owl chest feather petals!
    ctx.strokeStyle = 'rgba(154, 134, 194, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const rows = [
      { y: -84, xs: [-18, -3, 12, 27] },
      { y: -67, xs: [-24, -8, 8, 24, 38] },
      { y: -50, xs: [-20, -4, 12, 28] },
      { y: -33, xs: [-14, 2, 18] }
    ];
    for (const row of rows) {
      for (const fx of row.xs) {
        ctx.beginPath();
        ctx.arc(fx, row.y, 7.5, 0.15 * PI, 0.85 * PI);
        ctx.stroke();
      }
    }

    // Soft chin cast shadow on upper chest
    ctx.beginPath();
    ctx.ellipse(4, -106, 40, 14, 0, 0, PI * 2);
    ctx.fillStyle = 'rgba(72, 62, 134, 0.22)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(54, 58, 124, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.stroke(body);
    ctx.restore();
  }

  // Draw feathered owl ear tuft (3 layered curved periwinkle-lilac feather blades!)
  function drawOwlTuft(ctx, x, y, rotDeg, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.rotate(rotDeg * DEG);

    const blades = [
      { ang: -26, len: 41, w: 11.0, c0: '#A2A9F5', c1: '#5E66CE' },
      { ang: -4,  len: 36, w: 9.8,  c0: '#CCC0F8', c1: '#747CE2' },
      { ang: 18,  len: 28, w: 8.5,  c0: '#868EE8', c1: '#4D55B8' }
    ];
    for (const b of blades) {
      ctx.save();
      ctx.rotate(b.ang * DEG);
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.bezierCurveTo(-b.w, -b.len * 0.45, -b.w * 0.4, -b.len * 0.90, 2, -b.len);
      ctx.bezierCurveTo(b.w * 0.8, -b.len * 0.72, b.w * 0.9, -b.len * 0.25, 5, 4);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -b.len, 0, 6);
      g.addColorStop(0, b.c0);
      g.addColorStop(1, b.c1);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(50, 54, 120, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Draw Bilge's iconic slim polished gold round spectacles (resting delicately over his beak!)
  function drawOwlGlasses(ctx, gx, gy, lx, ly, rx, ry) {
    ctx.save();
    ctx.translate(gx, gy);

    // Subtle warm shadow cast by wire frames onto white facial disc
    ctx.strokeStyle = 'rgba(116, 86, 48, 0.22)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 1.8, 17.5, 16.5, -0.05, 0, PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rx, ry + 1.8, 16.2, 15.6, 0.05, 0, PI * 2);
    ctx.stroke();

    // Very soft translucent glass lens sheen
    for (const [ex, ey, erx, ery] of [[lx, ly, 17.2, 16.2], [rx, ry, 16.0, 15.2]]) {
      ctx.beginPath();
      ctx.ellipse(ex, ey, erx, ery, 0, 0, PI * 2);
      ctx.fillStyle = 'rgba(255, 252, 236, 0.10)';
      ctx.fill();
      // Diagonal soft glass gleam
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey - 10);
      ctx.lineTo(ex - 4, ey - 18);
      ctx.lineTo(ex + 6, ey + 14);
      ctx.lineTo(ex - 6, ey + 18);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      ctx.restore();
    }

    // Polished antique-gold wire frames & curved nose bridge
    const goldG = ctx.createLinearGradient(lx - 18, ly - 16, rx + 18, ry + 16);
    goldG.addColorStop(0.0, '#FFE48E');
    goldG.addColorStop(0.45, '#E4A832');
    goldG.addColorStop(0.80, '#B57414');
    goldG.addColorStop(1.0, '#F5C754');

    ctx.strokeStyle = goldG;
    ctx.lineWidth = 2.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 17.5, 16.5, -0.05, 0, PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rx, ry, 16.2, 15.6, 0.05, 0, PI * 2);
    ctx.stroke();

    // Delicate arched bridge connecting the two gold rings above the beak
    ctx.beginPath();
    ctx.moveTo(lx + 16.8, ly - 2.0);
    ctx.quadraticCurveTo((lx + rx) * 0.5, ly - 7.5, rx - 15.8, ry - 1.5);
    ctx.stroke();

    ctx.restore();
  }

  // Draw Bilge's plush feathered owl head (heart facial disc, ear tufts, big amber eyes, beak & gold glasses!)
  function drawOwlHead(ctx, rg, gazeX, gazeY) {
    ctx.save();
    ctx.translate(rg.headX + gazeX * 3.5, rg.headY + gazeY * 2.5);
    ctx.rotate((rg.headRot + gazeX * 7.0) * DEG);

    // 1. Articulated Feathered Ear Tufts behind crown
    drawOwlTuft(ctx, -38, -32, -32 + rg.tuftL + rg.spTuftL - gazeX * 4, -1);
    drawOwlTuft(ctx, 40, -30, -28 - rg.tuftR - rg.spTuftR + gazeX * 4, 1);

    // 2. Plush Feathered Round Owl Head Silhouette (soft cheek feather wisps!)
    const headPath = new Path2D();
    headPath.moveTo(0, -48);
    headPath.bezierCurveTo(32, -48, 54, -28, 56, -4);
    headPath.quadraticCurveTo(64, 3, 55, 12);
    headPath.quadraticCurveTo(61, 20, 48, 27);
    headPath.bezierCurveTo(34, 42, 14, 46, 0, 46);
    headPath.bezierCurveTo(-18, 46, -40, 38, -51, 24);
    headPath.quadraticCurveTo(-63, 16, -55, 7);
    headPath.quadraticCurveTo(-63, -2, -54, -12);
    headPath.bezierCurveTo(-50, -32, -30, -48, 0, -48);
    headPath.closePath();

    const hGrad = ctx.createRadialGradient(-14, -24, 10, 0, 4, 66);
    hGrad.addColorStop(0.0, '#9BA2F4');
    hGrad.addColorStop(0.50, '#6B74DA');
    hGrad.addColorStop(1.0, '#4A52B4');
    ctx.fillStyle = hGrad;
    ctx.fill(headPath);

    // Soft crown sunlit sheen & layered forehead feather V-dip clipped cleanly inside headPath
    ctx.save();
    ctx.clip(headPath);

    // Iconic luminous heart-shaped pearl-white owl facial disc!
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.bezierCurveTo(18, -38, 48, -32, 50, -2);
    ctx.bezierCurveTo(51, 26, 26, 42, 6, 40);
    ctx.bezierCurveTo(-20, 42, -47, 26, -46, -2);
    ctx.bezierCurveTo(-45, -34, -8, -40, 6, -14);
    ctx.closePath();
    const dGrad = ctx.createRadialGradient(4, 2, 6, 4, 8, 54);
    dGrad.addColorStop(0.0, '#FFFFFF');
    dGrad.addColorStop(0.65, '#F4EEFC');
    dGrad.addColorStop(1.0, '#DCCEEC');
    ctx.fillStyle = dGrad;
    ctx.fill();

    // Soft lilac-rose cheek blush glow beneath outer eyes
    for (const [bx, by] of [[-32, 16], [36, 15]]) {
      const bl = ctx.createRadialGradient(bx, by, 1, bx, by, 12);
      bl.addColorStop(0, `rgba(244, 146, 178, ${(0.24 + 0.16 * rg.happyEyes).toFixed(2)})`);
      bl.addColorStop(1, 'rgba(244, 146, 178, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, by, 12, 7, 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(54, 58, 124, 0.38)';
    ctx.lineWidth = 1.45;
    ctx.stroke(headPath);

    // 3. Large Expressive Warm Honey-Amber Living Eyes (facing 3/4 RIGHT: left eye near/wider, right eye far/slightly narrower!)
    const lx = -16 + gazeX * 1.1, ly = 1 + gazeY * 0.8;
    const rx = 25 + gazeX * 1.1,  ry = 2 + gazeY * 0.8;
    drawLivingEye(ctx, lx, ly, 14.4, 15.0, gazeX, gazeY, rg.blink, rg.happyEyes, rg.sleepEyes, true);
    drawLivingEye(ctx, rx, ry, 13.0, 14.0, gazeX, gazeY, rg.blink, rg.happyEyes, rg.sleepEyes, false);

    // Soft periwinkle expressive eyebrows above facial disc
    const bl = rg.browLift, bt = rg.browTilt;
    ctx.strokeStyle = '#535CB8';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, -17 - bl - bt * 2);
    ctx.quadraticCurveTo(-16, -24 - bl + bt * 1.5, -5, -18 - bl + bt * 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, -17 - bl + bt * 2.5);
    ctx.quadraticCurveTo(26, -23 - bl - bt * 2, 36, -16 - bl);
    ctx.stroke();

    // 4. Sculpted Golden Beak (opens subtly into an adorable happy chirp!)
    const bx = 6 + gazeX * 1.2, by = 10 + gazeY * 0.7;
    const bo = clamp(rg.beakOpen, 0, 1);
    if (bo > 0.14) {
      // Lower beak + rosy chirp mouth interior
      ctx.beginPath();
      ctx.moveTo(bx - 6.5, by + 2);
      ctx.quadraticCurveTo(bx, by + 13 + 5 * bo, bx + 6.5, by + 2);
      ctx.closePath();
      ctx.fillStyle = '#B86E18';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(bx, by + 5.5 + 2 * bo, 4.4, 2.8 + 2.2 * bo, 0, 0, PI * 2);
      ctx.fillStyle = '#E8737A';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(bx, by - 7.5);
    ctx.quadraticCurveTo(bx + 8.2, by - 1.5, bx, by + 9.5);
    ctx.quadraticCurveTo(bx - 8.2, by - 1.5, bx, by - 7.5);
    ctx.closePath();
    const bkG = ctx.createRadialGradient(bx - 2, by - 3, 1, bx, by + 1, 10);
    bkG.addColorStop(0.0, '#FFE488');
    bkG.addColorStop(0.55, '#EAA42D');
    bkG.addColorStop(1.0, '#B56D10');
    ctx.fillStyle = bkG;
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 66, 12, 0.50)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Tiny specular gleam on beak ridge
    ctx.beginPath();
    ctx.ellipse(bx - 1.8, by - 2.5, 2.2, 3.4, -0.15, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 252, 236, 0.65)';
    ctx.fill();

    // 5. Iconic Round Polished Gold Spectacles resting charmingly in front of eyes & beak!
    drawOwlGlasses(ctx, gazeX * 0.8, 3.5 + rg.spGlassY, -14, 1, 23, 2);

    ctx.restore();
  }

  // Bilge sleeping peacefully on top of his plush lavender quilted pillow (NO duplicate Zzz!)
  function drawOwlSleeping(ctx, now) {
    const S = 384;
    const br = Math.sin(now / 650);
    ctx.clearRect(0, 0, S, S);

    const g = ctx.createRadialGradient(192, 248, 16, 192, 248, 150);
    g.addColorStop(0, 'rgba(172, 196, 255, 0.16)');
    g.addColorStop(1, 'rgba(172, 196, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 1. Cozy plush lavender-lilac quilted pillow!
    drawSleepPillow(ctx, OWL_PILLOW);

    // 2. Bilge snuggled cozily down onto the pillow with tucked golden talons & folded wings!
    ctx.save();
    ctx.translate(192, 294);
    ctx.scale(1.05 * (1 + 0.014 * br), 1.05 * (1 - 0.016 * br));

    // Curled plump feathered sleeping body resting low on the pillow
    ctx.save();
    ctx.translate(-8, -42);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 48, 0, 0, PI * 2);
    const bg = ctx.createRadialGradient(-16, -18, 10, 0, 4, 78);
    bg.addColorStop(0.0, '#969EF2');
    bg.addColorStop(0.58, '#666FD6');
    bg.addColorStop(1.0, '#474FAA');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(54, 58, 124, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Tucked golden talons peeking neatly onto pillow surface
    drawOwlTalon(ctx, -18, -2, 0.15, false);
    drawOwlTalon(ctx, 26, -1, 0.15, true);

    // Big folded feathered left wing draped warmly over his curled flank!
    drawOwlWing(ctx, -46, -74, -1, 0.08, 18, 0);

    // Peaceful sleeping head tucked forward with relaxed downward sleeping eyes behind gold glasses!
    const sleepRig = createOwlRigState();
    sleepRig.headX = 24;
    sleepRig.headY = -74;
    sleepRig.headRot = 12;
    sleepRig.tuftL = -16;
    sleepRig.tuftR = 14;
    sleepRig.sleepEyes = 1;
    sleepRig.browLift = -1.5;
    drawOwlHead(ctx, sleepRig, 0, 0);

    ctx.restore();
  }

  function drawOwl(ctx, art, fx, pose, now, dt, snap, seed, helpers) {
    const S = 384;
    const rg = fx.rig;
    const tgt = evalOwlPose(pose, now, seed);

    const alpha = snap ? 1 : 1 - Math.exp(-15 * dt);
    rg.prevLift = rg.lift;
    rg.prevHeadRot = rg.headRot;

    const keys = [
      'rootX', 'lift', 'squash', 'bodyRot', 'headX', 'headY', 'headRot',
      'wingLSpread', 'wingLFlap', 'wingRSpread', 'wingRFlap',
      'feetTuck', 'footLLift', 'footRLift', 'tuftL', 'tuftR',
      'blink', 'happyEyes', 'sleepEyes', 'beakOpen', 'browTilt', 'browLift'
    ];
    for (const k of keys) rg[k] = lerp(rg[k], tgt[k], alpha);

    rg.gazeX += (rg.targetGazeX - rg.gazeX) * Math.min(1, dt * 11);
    rg.gazeY += (rg.targetGazeY - rg.gazeY) * Math.min(1, dt * 11);
    fx.tapVel = (fx.tapVel - fx.tapSpring * 260 * dt) * Math.exp(-11 * dt);
    fx.tapSpring += fx.tapVel * dt;

    const liftVel = snap ? 0 : (rg.lift - rg.prevLift) / Math.max(0.008, dt);
    if (snap) {
      rg.spTuftL = rg.spTuftLV = rg.spTuftR = rg.spTuftRV = rg.spGlassY = rg.spGlassYV = rg.spWingTip = rg.spWingTipV = 0;
    } else {
      [rg.spTuftL, rg.spTuftLV] = stepSpring(rg.spTuftL, rg.spTuftLV, clamp(-liftVel * 0.048, -14, 14), 145, 8.5, dt);
      [rg.spTuftR, rg.spTuftRV] = stepSpring(rg.spTuftR, rg.spTuftRV, clamp(liftVel * 0.048, -14, 14), 145, 8.5, dt);
      [rg.spGlassY, rg.spGlassYV] = stepSpring(rg.spGlassY, rg.spGlassYV, clamp(liftVel * 0.012, -3.2, 3.2), 180, 9.5, dt);
      [rg.spWingTip, rg.spWingTipV] = stepSpring(rg.spWingTip, rg.spWingTipV, clamp(-liftVel * 0.14, -22, 22), 110, 7.0, dt);
    }

    if (helpers && helpers.spawnBurst) {
      if (tgt.burstMark >= 0 && tgt.burstMark !== rg.lastBurstMark) {
        helpers.spawnBurst(fx, art, tgt.burstSparkle ? 7 : 4, tgt.burstSparkle);
        rg.lastBurstMark = tgt.burstMark;
      } else if (tgt.burstMark < 0) {
        rg.lastBurstMark = -1;
      }
    }

    ctx.clearRect(0, 0, S, S);

    // 1. Soft starlit periwinkle aura
    const pulse = Math.sin(now / 340 + seed);
    const auraR = 152 + 8 * pulse;
    const g = ctx.createRadialGradient(190, 224 - rg.lift * 0.45, 16, 190, 224 - rg.lift * 0.45, auraR);
    g.addColorStop(0, `rgba(${art.aura}, ${(0.18 + 0.04 * pulse).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(${art.aura}, 0.06)`);
    g.addColorStop(1, `rgba(${art.aura}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 2. Dynamic ground shadow shrinking smoothly as Bilge takes flight!
    const sqTotal = rg.squash + fx.tapSpring;
    const crouchBonus = sqTotal < 0 ? Math.min(0.12, -sqTotal * 0.65) : 0;
    const airScale = Math.max(0.46, 1 - Math.max(0, rg.lift) / 96) * (1 + crouchBonus);
    const shAlpha = Math.max(0.08, 0.24 * Math.max(0.35, 1 - Math.max(0, rg.lift) / 78) * (1 + crouchBonus));
    const shX = 190 + rg.rootX * 0.65;
    const shR = 82 * airScale;
    const shGrad = ctx.createRadialGradient(shX, 336, 4, shX, 336, shR);
    shGrad.addColorStop(0, `rgba(28, 22, 44, ${shAlpha.toFixed(3)})`);
    shGrad.addColorStop(0.65, `rgba(28, 22, 44, ${(shAlpha * 0.42).toFixed(3)})`);
    shGrad.addColorStop(1, 'rgba(28, 22, 44, 0)');
    ctx.save();
    ctx.translate(shX, 336);
    ctx.scale(1, 13 / Math.max(1, shR));
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, PI * 2);
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.restore();

    // 3. Hero-Scaled Articulated Bilge Owl Rig
    const heroScale = 1.12;
    const sx = heroScale * (1 - 0.34 * sqTotal);
    const sy = heroScale * (1 + sqTotal);
    ctx.save();
    ctx.translate(190 + rg.rootX, 332 - rg.lift);
    ctx.scale(sx, sy);

    // 3a. Grounded / tucked golden bird feet clearly visible below belly
    drawOwlTalon(ctx, -20, 0, rg.feetTuck, false);
    drawOwlTalon(ctx, 22, 1, rg.feetTuck, true);

    // Body rotation group (lifted slightly so golden talons read crisply underneath!)
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate((rg.bodyRot + rg.gazeX * 2.5) * DEG);

    // 3b. Far right articulated feathered wing (behind body!)
    drawOwlWing(ctx, 44, -84, 1, rg.wingRSpread, rg.wingRFlap, -rg.spWingTip);

    // 3c. Plump feathered owl torso & scalloped pearl chest
    drawOwlBody(ctx);

    // 3d. Near left articulated feathered wing (in front of left flank — spreads wide to fly or waves!)
    drawOwlWing(ctx, -44, -84, -1, rg.wingLSpread, rg.wingLFlap, rg.spWingTip);

    // 3e. Wise Expressive Owl Head + Gold Spectacles
    drawOwlHead(ctx, rg, rg.gazeX, rg.gazeY);

    ctx.restore();
    ctx.restore();

    // 4. Floating habitat motes & starlight flight sparkles
    if (helpers && helpers.drawParticles) helpers.drawParticles(ctx, fx, now, dt);
  }

  // ============================================================================
  //  FINDIK (SİNCAP / SQUIRREL) — Acorn-Tossing, Plume-Tailed Chibi Squirrel
  // ============================================================================

  const SQUIRREL_PILLOW = {
    hi: '#D4E2B8', mid: '#A0B57A', shade: '#738850', deep: '#4E6033',
    shadowRgb: '44, 58, 28', stroke: 'rgba(54, 68, 34, 0.42)', crease: 'rgba(50, 64, 32, 0.14)'
  };

  function createSquirrelRigState() {
    return {
      rootX: 0, lift: 0, squash: 0,
      torsoRot: 0, headX: 8, headY: -124, headRot: 0,
      // Both little articulated hands cradling glossy acorn clearly below olive scarf
      armLX: 10, armLY: -54,
      armRX: 29, armRY: -54,
      acornX: 20, acornY: -55, acornRot: -12,
      footLLift: 0, footRLift: 0,
      earL: 0, earR: 0,
      tail1: 0, tail2: 0, tail3: 0,
      scarf1: 0, scarf2: 0,
      blink: 0, happyEyes: 0, sleepEyes: 0, mouthOpen: 0, browTilt: 0, browLift: 0,
      lookAcorn: 0,
      prevLift: 0, prevTorsoRot: 0,
      spEarL: 0, spEarLV: 0, spEarR: 0, spEarRV: 0,
      spTail1: 0, spTail1V: 0, spTail2: 0, spTail2V: 0,
      spScarf1: 0, spScarf1V: 0, spScarf2: 0, spScarf2V: 0,
      gazeX: 0, gazeY: 0, targetGazeX: 0, targetGazeY: 0,
      lastBurstMark: -1
    };
  }

  function evalSquirrelPose(pose, now, seed) {
    const u = clamp(pose.local / Math.max(1, pose.phaseMs), 0, 1);
    const br = Math.sin(now / 360 + seed);
    const br2 = Math.sin(now / 740 + seed * 1.4);
    const twitchCycle = ((now / 1000 + seed * 2.7) % 3.8);
    const earTwitch = twitchCycle < 0.20 ? Math.sin(PI * twitchCycle / 0.20) * 14 : 0;

    const t = {
      rootX: 0, lift: 0, squash: 0.013 * br,
      torsoRot: 1.2 * br2, headX: 8 + 1.0 * br2, headY: -124 - 2.4 * br, headRot: 1.8 * br,
      armLX: 10, armLY: -54 - 2.0 * br,
      armRX: 29, armRY: -54 - 2.0 * br,
      acornX: 20, acornY: -55 - 2.0 * br, acornRot: -10 + 3 * br,
      footLLift: 0, footRLift: 0,
      earL: -2.2 * br + earTwitch, earR: 2.0 * br,
      tail1: 7 * Math.sin(now / 390 + seed),
      tail2: 11 * Math.sin(now / 390 + seed - 0.7),
      tail3: 15 * Math.sin(now / 390 + seed - 1.3),
      scarf1: 4 * Math.sin(now / 450 + seed),
      scarf2: 6 * Math.sin(now / 420 + seed - 0.6),
      blink: 0, happyEyes: 0, sleepEyes: 0, mouthOpen: 0, browTilt: 0, browLift: 0,
      lookAcorn: 0,
      burstMark: -1, burstSparkle: false
    };

    const blinkPulse = (center, halfW = 0.042) => {
      const d = Math.abs(u - center);
      return d < halfW ? Math.cos((d / halfW) * (PI / 2)) : 0;
    };

    if (pose.phase === 'idle') {
      const w = 2 * PI * u;
      t.squash = 0.022 * Math.sin(w);
      t.headY = -124 - 3.0 * Math.sin(w);
      t.headRot = 3.6 * Math.sin(w - 0.3);
      t.armLY = -54 - 2.8 * Math.sin(w);
      t.armRY = -54 - 2.8 * Math.sin(w);
      t.acornY = -55 - 2.8 * Math.sin(w);
      t.tail1 = 10 * Math.sin(w - 0.2);
      t.tail2 = 14 * Math.sin(w - 0.8);
      t.tail3 = 18 * Math.sin(w - 1.4);
      t.blink = Math.max(blinkPulse(0.44, 0.055), blinkPulse(0.85, 0.042));
    } else if (pose.phase === 'curious') {
      if (u < 0.45) {
        const p = Math.sin(PI * (u / 0.45));
        t.torsoRot = 3 * p;
        t.headRot = -13 * p;
        t.headX = 8 + 3 * p;
        t.earL = -12 * p;
        t.earR = 11 * p;
        t.browTilt = 1.0 * p;
        t.browLift = 3.0 * p;
        t.tail1 = -14 * p;
        t.tail2 = -18 * p;
        t.blink = blinkPulse(0.24, 0.04);
      } else {
        // Proudly holds his glossy acorn out in front to show you!
        const v = (u - 0.45) / 0.55;
        const env = Math.sin(PI * v);
        const wig = Math.sin(4 * PI * v);
        t.torsoRot = -4 * env;
        t.headRot = 9 * env - 2.5 * wig * env;
        t.headY = -124 - 4 * env;
        t.armLX = lerp(10, 32 + 3 * wig, env);
        t.armLY = lerp(-54, -74 - 4 * Math.abs(wig), env);
        t.armRX = lerp(29, 46 + 3 * wig, env);
        t.armRY = lerp(-54, -74 - 4 * Math.abs(wig), env);
        t.acornX = lerp(20, 44 + 4 * wig, env);
        t.acornY = lerp(-55, -76 - 5 * Math.abs(wig), env);
        t.acornRot = -10 + 18 * wig * env;
        t.tail1 = 16 * Math.sin(2 * PI * v) * env;
        t.tail2 = 22 * Math.sin(2 * PI * v - 0.7) * env;
        t.mouthOpen = 0.68 * env;
        t.happyEyes = env > 0.35 ? clamp((env - 0.35) / 0.35, 0, 0.72) : 0;
        t.browLift = 4 * env;
      }
    } else if (pose.phase === 'play') {
      // Signature Acorn Toss & Catch — acorn arcs cleanly out to upper-right 100% visible!
      const tosses = 2;
      const w = (u * tosses) % 1;
      const tossIdx = Math.floor(u * tosses);
      if (w < 0.16) {
        const p = Math.sin(PI * (w / 0.16));
        t.squash = -0.10 * p;
        t.headY = -124 + 10 * p;
        t.armLY = -54 + 9 * p;
        t.armRY = -54 + 9 * p;
        t.acornY = -55 + 9 * p;
        t.tail1 = -14 * p;
      } else if (w < 0.74) {
        const v = (w - 0.16) / 0.58;
        const arc = Math.sin(PI * v);
        const hop = Math.sin(PI * clamp(v / 0.65, 0, 1));
        t.lift = 20 * hop;
        t.squash = 0.06 * hop;
        t.torsoRot = -5 * arc;
        t.headY = -124 - 5 * arc;
        t.headRot = -14 * arc;
        t.lookAcorn = arc;
        // Both little arms reach joyfully up-right after tossing!
        t.armLX = 22 + 10 * arc;
        t.armLY = -56 - 24 * Math.pow(arc, 0.65);
        t.armRX = 38 + 10 * arc;
        t.armRY = -56 - 24 * Math.pow(arc, 0.65);
        // Spinning acorn soars high and CLEARLY IN FRONT-RIGHT of Fındık's cheek!
        t.acornX = 36 + 34 * arc;
        t.acornY = -72 - 74 * arc;
        t.acornRot = -10 + 360 * v;
        t.footLLift = 8 * hop;
        t.footRLift = 8 * hop;
        t.tail1 = 20 * arc;
        t.tail2 = 24 * arc;
        t.tail3 = 20 * arc;
        t.scarf1 = 18 * arc;
        t.scarf2 = 26 * arc;
        t.mouthOpen = 0.85 * arc;
        t.browLift = 5 * arc;
        if (v < 0.12) { t.burstMark = 30 + tossIdx; t.burstSparkle = true; }
      } else {
        const v = (w - 0.74) / 0.26;
        const p = Math.sin(PI * v);
        t.squash = -0.11 * p;
        t.headY = -124 + 9 * p;
        t.headRot = 6 * p;
        t.armLY = -54 + 6 * p;
        t.armRY = -54 + 6 * p;
        t.acornX = 20;
        t.acornY = -55 + 6 * p;
        t.happyEyes = p > 0.25 ? 0.8 : 0;
        t.mouthOpen = 0.6 * p;
        t.tail1 = -12 * p;
        t.burstMark = 40 + tossIdx;
      }
    } else if (pose.phase === 'jump') {
      if (u < 0.20) {
        const p = Math.sin(PI * (u / 0.40));
        t.squash = -0.13 * p;
        t.headY = -124 + 16 * p;
        t.armLY = -54 + 9 * p;
        t.armRY = -54 + 9 * p;
        t.acornY = -55 + 9 * p;
        t.tail1 = -16 * p;
        t.blink = u > 0.13 ? 0.55 : 0;
      } else if (u < 0.70) {
        const v = (u - 0.20) / 0.50;
        const arc = Math.sin(PI * v);
        const vel = Math.cos(PI * v);
        t.lift = 50 * arc;
        t.squash = 0.08 * Math.abs(vel) + 0.02 * arc;
        t.torsoRot = 7 * vel;
        t.headY = -124 - 6 * arc;
        t.headRot = 6 * arc - 4 * vel;
        // Raises shiny acorn out-front joyfully while leaping!
        t.armLX = 18 + 18 * arc;
        t.armLY = -56 - 22 * arc;
        t.armRX = 34 + 18 * arc;
        t.armRY = -56 - 22 * arc;
        t.acornX = 28 + 24 * arc;
        t.acornY = -58 - 26 * arc;
        t.acornRot = -10 + 22 * arc;
        t.footLLift = 14 * arc;
        t.footRLift = 12 * arc;
        t.earL = -14 * arc;
        t.earR = 14 * arc;
        t.tail1 = -18 * arc + 10 * vel;
        t.tail2 = -20 * arc + 14 * vel;
        t.scarf1 = -22 * vel;
        t.scarf2 = -30 * vel;
        t.happyEyes = (v > 0.14 && v < 0.84) ? Math.sin(PI * clamp((v - 0.14) / 0.70, 0, 1)) : 0;
        t.mouthOpen = 0.90 * arc;
        t.browLift = 5 * arc;
        if (v < 0.12) { t.burstMark = 1; t.burstSparkle = true; }
      } else if (u < 0.88) {
        const p = Math.sin(PI * (u - 0.70) / 0.18);
        t.squash = -0.12 * p;
        t.headY = -124 + 13 * p;
        t.tail1 = 14 * p;
        t.blink = 0.55 * p;
        t.burstMark = 2;
      } else {
        const v = (u - 0.88) / 0.12;
        const p = Math.sin(PI * v);
        t.squash = 0.03 * p;
        t.headRot = -3 * p;
      }
    } else if (pose.phase === 'stretch') {
      const env = Math.pow(Math.sin(PI * u), 1.1);
      t.squash = 0.08 * env;
      t.torsoRot = -7 * env;
      t.headY = -124 - 8 * env;
      t.headRot = -10 * env;
      t.armLX = 16 + 18 * env;
      t.armLY = -56 - 20 * env;
      t.armRX = 34 + 18 * env;
      t.armRY = -56 - 20 * env;
      t.acornX = 28 + 24 * env;
      t.acornY = -58 - 22 * env;
      t.tail1 = -20 * env;
      t.tail2 = -18 * env;
      t.happyEyes = env > 0.25 ? clamp((env - 0.25) / 0.35, 0, 1) : 0;
      t.mouthOpen = 0.42 * env;
      t.browLift = 4.5 * env;
    }
    return t;
  }

  // Draw Fındık's beloved glossy 3D caramel-chestnut Acorn with textured cap & cute twig stem!
  function drawAcorn(ctx, x, y, rotDeg, scale = 1.0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotDeg * DEG);
    ctx.scale(scale, scale);

    // 1. Glossy teardrop caramel-chestnut nut body
    const nut = new Path2D();
    nut.moveTo(-11, -3);
    nut.bezierCurveTo(-12, 10, -4, 17, 0, 19);
    nut.bezierCurveTo(4, 17, 12, 10, 11, -3);
    nut.closePath();

    const nGrad = ctx.createRadialGradient(-4, 2, 1.5, 0, 6, 15);
    nGrad.addColorStop(0.0, '#FFBB62');
    nGrad.addColorStop(0.45, '#D47626');
    nGrad.addColorStop(0.85, '#9A4812');
    nGrad.addColorStop(1.0, '#6B2E0A');
    ctx.fillStyle = nGrad;
    ctx.fill(nut);
    ctx.strokeStyle = 'rgba(84, 34, 10, 0.48)';
    ctx.lineWidth = 1.25;
    ctx.stroke(nut);

    // Crisp glossy specular shine on acorn nut
    ctx.beginPath();
    ctx.ellipse(-4.5, 4.5, 2.8, 5.2, -0.25, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 248, 232, 0.62)';
    ctx.fill();

    // 2. Cute tiny woody twig stem on top
    ctx.beginPath();
    ctx.moveTo(-1.8, -11);
    ctx.quadraticCurveTo(0, -18, 3.2, -19);
    ctx.lineTo(4.6, -16.8);
    ctx.quadraticCurveTo(2.2, -14, 1.8, -11);
    ctx.closePath();
    ctx.fillStyle = '#5C341D';
    ctx.fill();

    // 3. Textured dome acorn cap (cupule) with cross-hatch scale pattern!
    const cap = new Path2D();
    cap.moveTo(-13.5, -2.5);
    cap.bezierCurveTo(-13.5, -13.5, 13.5, -13.5, 13.5, -2.5);
    cap.quadraticCurveTo(0, 1.8, -13.5, -2.5);
    cap.closePath();

    const cGrad = ctx.createRadialGradient(-4, -9, 1.5, 0, -5, 15);
    cGrad.addColorStop(0.0, '#9E6844');
    cGrad.addColorStop(0.55, '#6E4026');
    cGrad.addColorStop(1.0, '#462514');
    ctx.fillStyle = cGrad;
    ctx.fill(cap);

    ctx.save();
    ctx.clip(cap);
    ctx.strokeStyle = 'rgba(42, 20, 10, 0.42)';
    ctx.lineWidth = 1.0;
    for (let i = -14; i <= 14; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, -14); ctx.lineTo(i + 8, 2);
      ctx.moveTo(i + 8, -14); ctx.lineTo(i, 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(54, 26, 12, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.stroke(cap);
    ctx.restore();
  }

  // Draw Fındık's GIANT towering lush double-S spiral cinnamon squirrel plume tail!
  function drawSquirrelTail(ctx, bx, by, ang1, ang2, ang3) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate((ang1 * 0.45) * DEG);

    const sway2 = ang2 * 0.35;
    const sway3 = ang3 * 0.40;

    // Towering cloud-like double-S squirrel plume rising high above shoulder & curling into a plush spiral top!
    const tailPath = new Path2D();
    tailPath.moveTo(8, 12);
    // Lower plush belly of tail -> sweeping tall up-left behind shoulder -> big fluffy curling top cloud!
    tailPath.bezierCurveTo(-48, 28, -94, -18, -82, -78);
    tailPath.bezierCurveTo(-98 - sway2 * 0.3, -126, -66 + sway3 * 0.4, -172, -18 + sway3 * 0.5, -166);
    tailPath.bezierCurveTo(18 + sway3 * 0.4, -160, 22 + sway2 * 0.3, -118, -8 + sway2 * 0.2, -104);
    // Soft plush spiral curl pocket tucking gently back down into hip!
    tailPath.bezierCurveTo(-24, -96, -12, -76, -2, -52);
    tailPath.bezierCurveTo(10, -24, 16, -2, 8, 12);
    tailPath.closePath();

    const tGrad = ctx.createRadialGradient(-44, -120, 16, -42, -62, 128);
    tGrad.addColorStop(0.0, '#FFC482');
    tGrad.addColorStop(0.38, '#E87E3C');
    tGrad.addColorStop(0.76, '#C4531E');
    tGrad.addColorStop(1.0, '#8E3410');
    ctx.fillStyle = tGrad;
    ctx.fill(tailPath);

    ctx.save();
    ctx.clip(tailPath);
    // Warm golden sunlit fluffy outer plume rim sweeping around top & left curl!
    ctx.beginPath();
    ctx.moveTo(-40, 12);
    ctx.bezierCurveTo(-92, -18, -98 - sway2 * 0.3, -126, -18 + sway3 * 0.5, -166);
    ctx.strokeStyle = 'rgba(255, 236, 194, 0.58)';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Soft russet shadow inside the upper spiral curl for 3D volumetric swirl!
    ctx.beginPath();
    ctx.arc(-26 + sway2 * 0.2, -116, 20, 0.3 * PI, 1.45 * PI);
    ctx.strokeStyle = 'rgba(136, 48, 16, 0.30)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(104, 38, 14, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke(tailPath);
    ctx.restore();
  }

  // Draw sculpted 3-toe cinnamon squirrel hind foot (facing RIGHT!)
  function drawSquirrelFoot(ctx, x, y, lift, isFar) {
    ctx.save();
    ctx.translate(x, y - lift);
    ctx.rotate(0.18 * clamp(lift / 14, 0, 1));

    const foot = new Path2D();
    foot.moveTo(-10, -5);
    foot.quadraticCurveTo(-13, 0, -10, 3.8);
    foot.quadraticCurveTo(-2, 5.2, 6, 4.4);
    foot.quadraticCurveTo(13, 4.8, 16, 1.8);
    foot.bezierCurveTo(17.5, -1.2, 14, -5.2, 8.5, -5.8);
    foot.quadraticCurveTo(0, -7.8, -10, -5);
    foot.closePath();

    const fGrad = ctx.createRadialGradient(4, -3, 1.5, 2, 0, 16);
    if (isFar) {
      fGrad.addColorStop(0.0, '#D4682E');
      fGrad.addColorStop(0.65, '#A6461A');
      fGrad.addColorStop(1.0, '#782E0E');
    } else {
      fGrad.addColorStop(0.0, '#F08844');
      fGrad.addColorStop(0.60, '#C85822');
      fGrad.addColorStop(1.0, '#8E3612');
    }
    ctx.fillStyle = fGrad;
    ctx.fill(foot);
    ctx.strokeStyle = 'rgba(92, 34, 12, 0.44)';
    ctx.lineWidth = 1.25;
    ctx.stroke(foot);

    // Cute 3-toe separation dimples
    ctx.strokeStyle = 'rgba(74, 26, 10, 0.52)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8.5, -1.2); ctx.quadraticCurveTo(9.4, 1.4, 8.8, 3.6);
    ctx.moveTo(3.2, -1.0); ctx.quadraticCurveTo(3.8, 1.6, 3.4, 4.0);
    ctx.stroke();
    ctx.restore();
  }

  // Draw articulated 2-bone IK little squirrel arm & cute paw grasping/tossing acorn!
  function drawSquirrelArm(ctx, sx, sy, hx, hy, isFar) {
    const ik = solveIK2(sx, sy, hx, hy, 22, 21, 1);
    const { jx, jy, ex, ey } = ik;
    const a1 = Math.atan2(jy - sy, jx - sx);
    const a2 = Math.atan2(ey - jy, ex - jx);
    const am = Math.atan2(Math.sin(a1) + Math.sin(a2), Math.cos(a1) + Math.cos(a2));
    const n1x = -Math.sin(a1), n1y = Math.cos(a1);
    const nmx = -Math.sin(am), nmy = Math.cos(am);
    const n2x = -Math.sin(a2), n2y = Math.cos(a2);

    const rS = 10.5, rE = 7.6, rH = 6.2;
    const arm = new Path2D();
    arm.arc(sx, sy, rS, a1 + PI * 0.5, a1 + PI * 1.5, false);
    arm.quadraticCurveTo(jx - nmx * rE, jy - nmy * rE, ex - n2x * rH, ey - n2y * rH);
    arm.arc(ex, ey, rH, a2 - PI * 0.5, a2 + PI * 0.5, false);
    arm.quadraticCurveTo(jx + nmx * rE, jy + nmy * rE, sx + n1x * rS, sy + n1y * rS);
    arm.closePath();

    const g = ctx.createLinearGradient(sx, sy, ex, ey);
    if (isFar) {
      g.addColorStop(0.0, '#C85620');
      g.addColorStop(1.0, '#9E3E14');
    } else {
      g.addColorStop(0.0, '#EC7E3A');
      g.addColorStop(0.65, '#D46026');
      g.addColorStop(1.0, '#AE4518');
    }

    ctx.save();
    ctx.fillStyle = g;
    ctx.fill(arm);
    ctx.strokeStyle = 'rgba(96, 36, 12, 0.34)';
    ctx.lineWidth = 1.15;
    ctx.stroke(arm);

    // Cute tiny rounded squirrel hand/fingers
    ctx.beginPath();
    ctx.ellipse(ex + 2, ey, 6.8, 5.6, 0.1, 0, PI * 2);
    ctx.fillStyle = isFar ? '#A64418' : '#CA5A24';
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 30, 10, 0.42)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  // Draw Fındık's earthy olive-moss forest scarf (knotted on LEFT side matching findik-idle-v7!)
  function drawSquirrelScarf(ctx, nx, ny, rot, s1, s2) {
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(rot * DEG);
    // Mirror horizontally so knot & fluttering tails drape on the LEFT just like findik-idle-v7!
    ctx.scale(-1, 1);

    ctx.save();
    ctx.translate(22, 4);
    ctx.rotate((-24 - s2) * DEG);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.bezierCurveTo(6, 10, 14 - s2 * 0.2, 22, 11 - s2 * 0.32, 34);
    ctx.quadraticCurveTo(2 - s2 * 0.22, 32, -5 - s2 * 0.12, 24);
    ctx.bezierCurveTo(-7, 14, -6, 6, -4, 0);
    ctx.closePath();
    const r1g = ctx.createLinearGradient(-4, 0, 14, 34);
    r1g.addColorStop(0, '#6B7E4E');
    r1g.addColorStop(0.5, '#8FA66D');
    r1g.addColorStop(1, '#55673B');
    ctx.fillStyle = r1g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 58, 30, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(18, 7);
    ctx.rotate((6 - s1) * DEG);
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.bezierCurveTo(5, 12, 10 - s1 * 0.2, 28, 3 - s1 * 0.32, 40);
    ctx.quadraticCurveTo(-5 - s1 * 0.2, 35, -10 - s1 * 0.12, 24);
    ctx.bezierCurveTo(-11, 14, -8, 6, -5, 0);
    ctx.closePath();
    const r2g = ctx.createLinearGradient(-8, 0, 8, 40);
    r2g.addColorStop(0, '#A5BC84');
    r2g.addColorStop(0.55, '#829A61');
    r2g.addColorStop(1, '#54663A');
    ctx.fillStyle = r2g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 58, 30, 0.44)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-27, -5);
    ctx.bezierCurveTo(-16, 11, 14, 13, 27, -2);
    ctx.quadraticCurveTo(31, 8, 20, 16);
    ctx.bezierCurveTo(5, 23, -17, 21, -30, 8);
    ctx.quadraticCurveTo(-33, 1, -27, -5);
    ctx.closePath();
    const cGrad = ctx.createLinearGradient(-27, -4, 27, 20);
    cGrad.addColorStop(0.0, '#B5CA94');
    cGrad.addColorStop(0.45, '#869F64');
    cGrad.addColorStop(0.85, '#647946');
    cGrad.addColorStop(1.0, '#4E6034');
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 58, 30, 0.46)';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(21, 5, 9.2, 8.0, 0.25, 0, PI * 2);
    const kGrad = ctx.createRadialGradient(18, 2, 1.5, 21, 5, 10);
    kGrad.addColorStop(0, '#BCD29C');
    kGrad.addColorStop(0.65, '#829B60');
    kGrad.addColorStop(1, '#526539');
    ctx.fillStyle = kGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 58, 30, 0.48)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // Draw cute rounded-pointed squirrel ear topped with iconic wispy fur ear-tuft!
  function drawSquirrelEar(ctx, x, y, rotDeg, scaleX, scaleY) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotDeg * DEG);
    ctx.scale(scaleX, scaleY);

    // Iconic wispy squirrel ear-tip fur tuft!
    ctx.beginPath();
    ctx.moveTo(-4, -38);
    ctx.quadraticCurveTo(-8, -50, -2, -56);
    ctx.quadraticCurveTo(2, -48, 5, -55);
    ctx.quadraticCurveTo(9, -46, 7, -37);
    ctx.closePath();
    ctx.fillStyle = '#B84B1C';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-16, 6);
    ctx.bezierCurveTo(-19, -12, -13, -34, 0, -44);
    ctx.bezierCurveTo(14, -34, 19, -12, 16, 7);
    ctx.quadraticCurveTo(0, 12, -16, 6);
    ctx.closePath();

    const eGrad = ctx.createLinearGradient(0, -44, 0, 8);
    eGrad.addColorStop(0.0, '#BF4E1E');
    eGrad.addColorStop(0.45, '#E47232');
    eGrad.addColorStop(1.0, '#CA5922');
    ctx.fillStyle = eGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 36, 14, 0.38)';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-9, 3);
    ctx.bezierCurveTo(-11, -10, -7, -26, 0, -34);
    ctx.bezierCurveTo(8, -26, 11, -10, 9, 4);
    ctx.quadraticCurveTo(0, 8, -9, 3);
    ctx.closePath();
    const inG = ctx.createLinearGradient(0, -34, 0, 6);
    inG.addColorStop(0, '#FBEAD6');
    inG.addColorStop(0.6, '#F2C3AA');
    inG.addColorStop(1, '#DC9782');
    ctx.fillStyle = inG;
    ctx.fill();
    ctx.restore();
  }

  // Draw Fındık's adorable chubby-cheeked squirrel head (facing 3/4 RIGHT, rose nose, whiskers!)
  function drawSquirrelHead(ctx, rg, gazeX, gazeY) {
    ctx.save();
    ctx.translate(rg.headX + gazeX * 3.5, rg.headY + gazeY * 2.4);
    ctx.rotate((rg.headRot + gazeX * 7.0) * DEG);
    ctx.scale(1.08, 1.06);

    // 1. Tufted Squirrel Ears behind crown
    drawSquirrelEar(ctx, -28, -32, -16 + rg.earL + rg.spEarL - gazeX * 3.5, 0.96, 1.0);
    drawSquirrelEar(ctx, 29, -30, 18 + rg.earR + rg.spEarR + gazeX * 3.5, 0.90, 0.96);

    // 2. Plump Chubby-Cheeked Squirrel Head Silhouette!
    const headPath = new Path2D();
    headPath.moveTo(0, -44);
    headPath.bezierCurveTo(28, -44, 44, -24, 46, -4);
    headPath.bezierCurveTo(56, 8, 52, 28, 34, 37);
    headPath.bezierCurveTo(18, 44, -12, 44, -30, 36);
    headPath.bezierCurveTo(-52, 26, -56, 6, -44, -6);
    headPath.bezierCurveTo(-42, -26, -26, -44, 0, -44);
    headPath.closePath();

    const hGrad = ctx.createRadialGradient(8, -22, 8, -2, 4, 62);
    hGrad.addColorStop(0.0, '#F69A52');
    hGrad.addColorStop(0.48, '#DC682A');
    hGrad.addColorStop(0.86, '#B84B1A');
    hGrad.addColorStop(1.0, '#8E3410');
    ctx.fillStyle = hGrad;
    ctx.fill(headPath);

    // Tiny soft crown fur tuft
    ctx.beginPath();
    ctx.moveTo(-7, -43);
    ctx.quadraticCurveTo(0, -51, 5, -43);
    ctx.quadraticCurveTo(10, -49, 13, -41);
    ctx.closePath();
    ctx.fillStyle = '#EB803C';
    ctx.fill();

    // 3. Soft cream eye-arches, chubby muzzle & rosy squirrel cheek blushes clipped to headPath!
    ctx.save();
    ctx.clip(headPath);

    // Soft toasted-cream upper eye-brow patches (signature findik-idle-v7 charm!)
    for (const [ex, ey, erx, ery] of [[-12, -7, 17, 16], [26, -6, 15, 15]]) {
      const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, erx);
      eg.addColorStop(0, 'rgba(255, 245, 230, 0.78)');
      eg.addColorStop(0.75, 'rgba(246, 224, 198, 0.45)');
      eg.addColorStop(1, 'rgba(246, 224, 198, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(ex, ey, erx, ery, 0, 0, PI * 2);
      ctx.fill();
    }

    // Plump cream lower muzzle & chin cushion
    ctx.beginPath();
    ctx.ellipse(10, 22, 34, 24, 0, 0, PI * 2);
    const mGrad = ctx.createRadialGradient(10, 16, 4, 10, 24, 34);
    mGrad.addColorStop(0.0, '#FFFDF9');
    mGrad.addColorStop(0.62, '#F7E5CA');
    mGrad.addColorStop(1.0, 'rgba(220, 184, 148, 0)');
    ctx.fillStyle = mGrad;
    ctx.fill();

    // Ultra-soft rosy chubby squirrel cheek blushes!
    for (const [bx, by] of [[-28, 17], [36, 16]]) {
      const bl = ctx.createRadialGradient(bx, by, 1, bx, by, 13);
      bl.addColorStop(0, `rgba(255, 114, 96, ${(0.32 + 0.16 * rg.happyEyes).toFixed(2)})`);
      bl.addColorStop(1, 'rgba(255, 114, 96, 0)');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.ellipse(bx, by, 13, 8, 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(98, 36, 14, 0.36)';
    ctx.lineWidth = 1.45;
    ctx.stroke(headPath);

    // 4. Cute Glossy Warm-Rose Nose, Animated Mouth & Delicate Squirrel Whiskers!
    ctx.save();
    ctx.translate(10 + gazeX * 1.4, 14 + gazeY * 0.8);

    const mo = clamp(rg.mouthOpen, 0, 1);
    if (mo > 0.12) {
      const mh = 3.2 + 9.2 * mo;
      const mp = new Path2D();
      mp.moveTo(-10, 4.0);
      mp.quadraticCurveTo(0, 6.2, 10.5, 3.8);
      mp.bezierCurveTo(9.5, 4.4 + mh * 1.1, -9, 4.5 + mh * 1.1, -10, 4.0);
      mp.closePath();
      ctx.fillStyle = '#6D2224';
      ctx.fill(mp);
      ctx.save();
      ctx.clip(mp);
      ctx.beginPath();
      ctx.ellipse(0, 4.8 + mh * 0.82, 6.8, 4.8, 0, 0, PI * 2);
      ctx.fillStyle = '#F68086';
      ctx.fill();
      // Cute tiny white squirrel bucktooth glint on open smile!
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-2.6, 4.4, 5.2, 3.6, 1.4);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#3F1B10';
      ctx.lineWidth = 1.75;
      ctx.stroke(mp);
    } else {
      ctx.beginPath();
      ctx.moveTo(-10.5, 3.8);
      ctx.quadraticCurveTo(-4.8, 9.2, 0, 4.6);
      ctx.quadraticCurveTo(5.2, 9.4, 11.0, 3.6);
      ctx.strokeStyle = '#4A1F12';
      ctx.lineWidth = 1.95;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Warm glossy rose-pink squirrel button nose!
    ctx.beginPath();
    ctx.moveTo(-6.2, -4.4);
    ctx.quadraticCurveTo(0, -6.8, 6.2, -4.4);
    ctx.quadraticCurveTo(7.2, 0.4, 0, 3.0);
    ctx.quadraticCurveTo(-7.2, 0.4, -6.2, -4.4);
    ctx.closePath();
    const nG = ctx.createRadialGradient(-1.5, -3.2, 1, 0, -1, 8);
    nG.addColorStop(0.0, '#DC8A84');
    nG.addColorStop(0.55, '#A64D4A');
    nG.addColorStop(1.0, '#6E2B2A');
    ctx.fillStyle = nG;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-2.0, -3.2, 2.4, 1.3, -0.2, 0, PI * 2);
    ctx.fillStyle = 'rgba(255, 250, 246, 0.78)';
    ctx.fill();

    // Subtle delicate squirrel cheek whiskers
    ctx.strokeStyle = 'rgba(130, 72, 42, 0.36)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 1); ctx.quadraticCurveTo(-38, -1, -48, 3);
    ctx.moveTo(-23, 5); ctx.quadraticCurveTo(-37, 6, -46, 11);
    ctx.moveTo(22, 1);  ctx.quadraticCurveTo(34, -1, 42, 3);
    ctx.moveTo(21, 5);  ctx.quadraticCurveTo(33, 6, 40, 10);
    ctx.stroke();
    ctx.restore();

    // 5. Sparkling Warm Chestnut Living Eyes (facing 3/4 RIGHT: left near eye, right far eye)
    const lookY = gazeY - rg.lookAcorn * 0.75;
    const lookX = gazeX + rg.lookAcorn * 0.25;
    drawLivingEye(ctx, -11 + gazeX * 1.1, -3 + gazeY * 0.8, 13.8, 14.6, lookX, lookY, rg.blink, rg.happyEyes, rg.sleepEyes, true);
    drawLivingEye(ctx, 26 + gazeX * 1.1, -2 + gazeY * 0.8, 12.2, 13.4, lookX, lookY, rg.blink, rg.happyEyes, rg.sleepEyes, false);

    // Soft cinnamon eyebrows
    const bl = rg.browLift, bt = rg.browTilt;
    ctx.strokeStyle = '#6A2A10';
    ctx.lineWidth = 2.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-23, -20 - bl - bt * 2);
    ctx.quadraticCurveTo(-11, -27 - bl + bt * 1.5, 0, -21 - bl + bt * 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, -20 - bl + bt * 2.5);
    ctx.quadraticCurveTo(26, -26 - bl - bt * 2, 35, -18 - bl);
    ctx.stroke();

    ctx.restore();
  }

  // Fındık sleeping peacefully on his olive-moss quilted pillow, hugging his glossy acorn under his chin!
  function drawSquirrelSleeping(ctx, now) {
    const S = 384;
    const br = Math.sin(now / 650);
    ctx.clearRect(0, 0, S, S);

    const g = ctx.createRadialGradient(192, 248, 16, 192, 248, 150);
    g.addColorStop(0, 'rgba(245, 196, 118, 0.16)');
    g.addColorStop(1, 'rgba(245, 196, 118, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 1. Cozy olive-moss quilted pillow underneath Fındık!
    drawSleepPillow(ctx, SQUIRREL_PILLOW);

    // 2. Curled sleeping Fındık snugly on the pillow!
    ctx.save();
    ctx.translate(194, 294);
    ctx.scale(1.04 * (1 + 0.014 * br), 1.04 * (1 - 0.016 * br));

    // Curled warm cinnamon sleeping body
    ctx.beginPath();
    ctx.ellipse(-18, -42, 74, 42, 0.08, 0, PI * 2);
    const bg = ctx.createRadialGradient(-24, -64, 10, -16, -40, 78);
    bg.addColorStop(0.0, '#F5964E');
    bg.addColorStop(0.55, '#D86328');
    bg.addColorStop(1.0, '#9A3C12');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(98, 36, 14, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Smooth C-curved plush cinnamon squirrel tail wrapping cozily around back & front edge of olive pillow!
    const sTail = new Path2D();
    sTail.moveTo(-20, -76);
    sTail.bezierCurveTo(-92, -88, -118, -14, -76, 12);
    sTail.bezierCurveTo(-48, 26, 2, 14, 14, -2);
    sTail.bezierCurveTo(20, -14, 2, -24, -24, -20);
    sTail.bezierCurveTo(-60, -16, -68, -44, -20, -60);
    sTail.closePath();

    const tg = ctx.createRadialGradient(-72, -38, 14, -52, -22, 92);
    tg.addColorStop(0.0, '#FFC280');
    tg.addColorStop(0.45, '#E47836');
    tg.addColorStop(0.82, '#BE501C');
    tg.addColorStop(1.0, '#8E3410');
    ctx.fillStyle = tg;
    ctx.fill(sTail);
    ctx.save();
    ctx.clip(sTail);
    ctx.beginPath();
    ctx.moveTo(-20, -76);
    ctx.bezierCurveTo(-92, -88, -118, -14, -76, 12);
    ctx.strokeStyle = 'rgba(255, 236, 194, 0.56)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(98, 36, 14, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke(sTail);

    // Tucked olive scarf around resting neck
    drawSquirrelScarf(ctx, 14, -44, 14, 6, 10);

    // Peaceful sleeping head resting softly beside his acorn!
    const sleepRig = createSquirrelRigState();
    sleepRig.headX = 30;
    sleepRig.headY = -66;
    sleepRig.headRot = 16;
    sleepRig.earL = -16;
    sleepRig.earR = 14;
    sleepRig.sleepEyes = 1;
    sleepRig.browLift = -1.5;
    drawSquirrelHead(ctx, sleepRig, 0, 0);

    // Beloved glossy acorn nestled visibly right in front of his chin & hugged by his cute paw!
    drawAcorn(ctx, 52, -16, 46, 0.98);

    ctx.beginPath();
    ctx.ellipse(30, -13, 12, 8.0, -0.15, 0, PI * 2);
    ctx.fillStyle = '#C85822';
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 30, 10, 0.44)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  function drawSquirrel(ctx, art, fx, pose, now, dt, snap, seed, helpers) {
    const S = 384;
    const rg = fx.rig;
    const tgt = evalSquirrelPose(pose, now, seed);

    const alpha = snap ? 1 : 1 - Math.exp(-15 * dt);
    rg.prevLift = rg.lift;
    rg.prevTorsoRot = rg.torsoRot;

    const keys = [
      'rootX', 'lift', 'squash', 'torsoRot', 'headX', 'headY', 'headRot',
      'armLX', 'armLY', 'armRX', 'armRY', 'acornX', 'acornY', 'acornRot',
      'footLLift', 'footRLift', 'earL', 'earR',
      'tail1', 'tail2', 'tail3', 'scarf1', 'scarf2',
      'blink', 'happyEyes', 'sleepEyes', 'mouthOpen', 'browTilt', 'browLift', 'lookAcorn'
    ];
    for (const k of keys) rg[k] = lerp(rg[k], tgt[k], alpha);

    rg.gazeX += (rg.targetGazeX - rg.gazeX) * Math.min(1, dt * 11);
    rg.gazeY += (rg.targetGazeY - rg.gazeY) * Math.min(1, dt * 11);
    fx.tapVel = (fx.tapVel - fx.tapSpring * 260 * dt) * Math.exp(-11 * dt);
    fx.tapSpring += fx.tapVel * dt;

    const liftVel = snap ? 0 : (rg.lift - rg.prevLift) / Math.max(0.008, dt);
    const rotVel = snap ? 0 : (rg.torsoRot - rg.prevTorsoRot) / Math.max(0.008, dt);
    if (snap) {
      rg.spEarL = rg.spEarLV = rg.spEarR = rg.spEarRV = 0;
      rg.spTail1 = rg.spTail1V = rg.spTail2 = rg.spTail2V = 0;
      rg.spScarf1 = rg.spScarf1V = rg.spScarf2 = rg.spScarf2V = 0;
    } else {
      [rg.spEarL, rg.spEarLV] = stepSpring(rg.spEarL, rg.spEarLV, clamp(-liftVel * 0.045, -14, 14), 150, 9, dt);
      [rg.spEarR, rg.spEarRV] = stepSpring(rg.spEarR, rg.spEarRV, clamp(liftVel * 0.045, -14, 14), 135, 8.5, dt);
      [rg.spTail1, rg.spTail1V] = stepSpring(rg.spTail1, rg.spTail1V, clamp(liftVel * 0.060 - rotVel * 0.14, -18, 18), 92, 6.8, dt);
      [rg.spTail2, rg.spTail2V] = stepSpring(rg.spTail2, rg.spTail2V, clamp(liftVel * 0.080 + rg.spTail1 * 0.55, -24, 24), 76, 6.0, dt);
      [rg.spScarf1, rg.spScarf1V] = stepSpring(rg.spScarf1, rg.spScarf1V, clamp(liftVel * 0.075 - rotVel * 0.14, -24, 24), 108, 6.5, dt);
      [rg.spScarf2, rg.spScarf2V] = stepSpring(rg.spScarf2, rg.spScarf2V, clamp(liftVel * 0.095 - rotVel * 0.18, -28, 28), 92, 6.0, dt);
    }

    if (helpers && helpers.spawnBurst) {
      if (tgt.burstMark >= 0 && tgt.burstMark !== rg.lastBurstMark) {
        helpers.spawnBurst(fx, art, tgt.burstSparkle ? 7 : 4, tgt.burstSparkle);
        rg.lastBurstMark = tgt.burstMark;
      } else if (tgt.burstMark < 0) {
        rg.lastBurstMark = -1;
      }
    }

    ctx.clearRect(0, 0, S, S);

    // 1. Warm honey-forest habitat aura
    const pulse = Math.sin(now / 340 + seed);
    const auraR = 154 + 8 * pulse;
    const g = ctx.createRadialGradient(204, 224 - rg.lift * 0.45, 16, 204, 224 - rg.lift * 0.45, auraR);
    g.addColorStop(0, `rgba(${art.aura}, ${(0.18 + 0.04 * pulse).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(${art.aura}, 0.06)`);
    g.addColorStop(1, `rgba(${art.aura}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 2. Dynamic ground contact shadow
    const sqTotal = rg.squash + fx.tapSpring;
    const crouchBonus = sqTotal < 0 ? Math.min(0.12, -sqTotal * 0.65) : 0;
    const airScale = Math.max(0.48, 1 - Math.max(0, rg.lift) / 96) * (1 + crouchBonus);
    const shAlpha = Math.max(0.08, 0.24 * Math.max(0.35, 1 - Math.max(0, rg.lift) / 78) * (1 + crouchBonus));
    const shX = 202 + rg.rootX * 0.65;
    const shR = 96 * airScale;
    const shGrad = ctx.createRadialGradient(shX, 336, 4, shX, 336, shR);
    shGrad.addColorStop(0, `rgba(28, 22, 44, ${shAlpha.toFixed(3)})`);
    shGrad.addColorStop(0.65, `rgba(28, 22, 44, ${(shAlpha * 0.42).toFixed(3)})`);
    shGrad.addColorStop(1, 'rgba(28, 22, 44, 0)');
    ctx.save();
    ctx.translate(shX, 336);
    ctx.scale(1, 14 / Math.max(1, shR));
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, PI * 2);
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.restore();

    // 3. Hero-Scaled Articulated Fındık Squirrel Rig (centered cleanly with space for big left plume tail!)
    const heroScale = 1.11;
    const sx = heroScale * (1 - 0.36 * sqTotal);
    const sy = heroScale * (1 + sqTotal);
    ctx.save();
    ctx.translate(206 + rg.rootX, 334 - rg.lift);
    ctx.scale(sx, sy);

    ctx.save();
    ctx.rotate((rg.torsoRot + rg.gazeX * 2.5) * DEG);

    // 3a. GIANT 3-bone lush cinnamon plume tail sweeping up on the LEFT!
    drawSquirrelTail(
      ctx,
      -26, -34,
      rg.tail1 + rg.spTail1,
      rg.tail2 + rg.spTail2,
      rg.tail3 + rg.spTail2 * 0.8
    );

    // 3b. Far right thigh & grounded 3-toe squirrel foot
    ctx.beginPath();
    ctx.ellipse(22, -28, 22, 26, -0.15, 0, PI * 2);
    const ftG = ctx.createRadialGradient(20, -34, 4, 22, -26, 26);
    ftG.addColorStop(0, '#D4642A');
    ftG.addColorStop(1, '#9E3E14');
    ctx.fillStyle = ftG;
    ctx.fill();
    drawSquirrelFoot(ctx, 28, 0, rg.footRLift, true);

    // 3c. Far right little squirrel arm reaching toward acorn
    drawSquirrelArm(ctx, 22, -78, rg.armRX, rg.armRY, true);

    // 3d. Plump upright chibi squirrel torso + cozy toasted-cream tummy!
    const torso = new Path2D();
    torso.moveTo(0, -104);
    torso.bezierCurveTo(30, -102, 42, -62, 36, -24);
    torso.bezierCurveTo(30, -2, 12, 2, -6, 2);
    torso.bezierCurveTo(-28, 2, -44, -14, -40, -44);
    torso.bezierCurveTo(-36, -78, -24, -104, 0, -104);
    torso.closePath();

    const tbG = ctx.createRadialGradient(8, -72, 8, -2, -46, 62);
    tbG.addColorStop(0.0, '#F4944E');
    tbG.addColorStop(0.52, '#DA6628');
    tbG.addColorStop(1.0, '#9E3D14');
    ctx.fillStyle = tbG;
    ctx.fill(torso);

    ctx.save();
    ctx.clip(torso);
    ctx.beginPath();
    ctx.ellipse(8, -46, 28, 44, 0.08, 0, PI * 2);
    const bmG = ctx.createRadialGradient(8, -56, 6, 8, -44, 42);
    bmG.addColorStop(0.0, '#FFFDF7');
    bmG.addColorStop(0.62, '#F6E2C4');
    bmG.addColorStop(1.0, '#D8B48E');
    ctx.fillStyle = bmG;
    ctx.fill();

    // Soft cast shadow under scarf
    ctx.beginPath();
    ctx.ellipse(4, -92, 30, 12, 0, 0, PI * 2);
    ctx.fillStyle = 'rgba(110, 42, 16, 0.20)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(98, 36, 14, 0.34)';
    ctx.lineWidth = 1.45;
    ctx.stroke(torso);

    // 3e. Near left plump seated thigh & cleanly separated 3-toe squirrel foot!
    ctx.beginPath();
    ctx.ellipse(-22, -28, 24, 27, 0.16, 0, PI * 2);
    const ntG = ctx.createRadialGradient(-26, -36, 4, -20, -26, 28);
    ntG.addColorStop(0.0, '#F59650');
    ntG.addColorStop(0.60, '#D86428');
    ntG.addColorStop(1.0, '#A24016');
    ctx.fillStyle = ntG;
    ctx.fill();
    drawSquirrelFoot(ctx, -11, 2, rg.footLLift, false);

    // 3f. Olive-moss knotted forest scarf around neck
    drawSquirrelScarf(ctx, 4, -96, -rg.torsoRot * 0.4, rg.scarf1 + rg.spScarf1, rg.scarf2 + rg.spScarf2);

    // 3g. Chubby Expressive Squirrel Head (live pupil tracking + tracks flying acorn!)
    drawSquirrelHead(ctx, rg, rg.gazeX, rg.gazeY);

    // 3h. Glossy 3D Acorn & near little arm ALWAYS drawn cleanly in foreground so tossed/raised acorn NEVER hides behind head!
    drawAcorn(ctx, rg.acornX, rg.acornY, rg.acornRot, 1.04);
    drawSquirrelArm(ctx, -14, -74, rg.armLX, rg.armLY, false);

    ctx.restore();
    ctx.restore();

    // 4. Floating habitat motes & catch sparkles
    if (helpers && helpers.drawParticles) helpers.drawParticles(ctx, fx, now, dt);
  }

  // ---- Unified Companion Rig API ----
  function createRigState(id) {
    if (id === 'owl') return createOwlRigState();
    if (id === 'squirrel') return createSquirrelRigState();
    return createFoxRigState();
  }

  function drawPet(id, ctx, art, fx, pose, now, dt, snap, seed, helpers) {
    if (id === 'owl') return drawOwl(ctx, art, fx, pose, now, dt, snap, seed, helpers);
    if (id === 'squirrel') return drawSquirrel(ctx, art, fx, pose, now, dt, snap, seed, helpers);
    return drawFox(ctx, art, fx, pose, now, dt, snap, seed, helpers);
  }

  function drawSleeping(id, ctx, now) {
    if (id === 'owl') return drawOwlSleeping(ctx, now);
    if (id === 'squirrel') return drawSquirrelSleeping(ctx, now);
    return drawFoxSleeping(ctx, now);
  }

  global.BlokPetRig = {
    createRigState,
    createFoxRigState,
    createOwlRigState,
    createSquirrelRigState,
    drawPet,
    drawFox,
    drawOwl,
    drawSquirrel,
    drawSleeping,
    drawFoxSleeping,
    drawOwlSleeping,
    drawSquirrelSleeping
  };
})(typeof window !== 'undefined' ? window : globalThis);
