/* ===== 44 Tile Tap (inspired by piano tile tapping games; public-domain melodies) ===== */
DC.register({
  id: 'tiletap', cat: 'arcade', isNew: true, name: 'Tile Tap', emoji: '🎹', color: '#B98CFF', tag: 'Tap the dark tiles, play the tune',
  how: 'Tap the dark tile in the lowest row before it slides off. Never tap the white ones. On a keyboard use D F J K for the 4 lanes. It speeds up as you go.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#fff' }), P = api.P, S = DC.sfx;
    const LW = W / 4, TH = 170;
    const F = n => 440 * Math.pow(2, (({ C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 })[n.slice(0, -1)] + (+n.slice(-1) - 4) * 12) / 12);
    const SONGS = [
      ['Ode to Joy', 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4 D4 D4 E4 C4 D4 E4 F4 E4 C4 D4 E4 F4 E4 D4 C4 D4 G3'],
      ['Für Elise', 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4'],
      ['Twinkle Twinkle', 'C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4 C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4'],
      ['Canon', 'F#5 E5 D5 C#5 B4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 G4 E4 D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4'],
      ['Morning Mood', 'G4 E4 D4 C4 D4 E4 G4 E4 D4 C4 D4 E4 D4 E4 G4 E4 G4 A4 E4 A4 G4 E4 D4 C4'],
    ];
    let notes = [], song = 0, ni = 0, tiles = [], speed = 380, scroll = 0, score = 0, state = 'ready', t = 0, flashMiss = null, nextRow = 0, chord = 0;
    const lanes = () => DC.randi(0, 3);
    function loadSong() { notes = SONGS[song % SONGS.length][1].split(' ').map(F); ni = 0; }
    loadSong();
    function addRow() { let l; do { l = lanes(); } while (tiles.length && tiles[tiles.length - 1].lane === l && Math.random() < .6); tiles.push({ lane: l, y: nextRow, hit: false, hitT: 0 }); nextRow -= TH; }
    nextRow = H - TH * 1.1; for (let i = 0; i < 6; i++) addRow();
    function playNote() {
      const f = notes[ni % notes.length]; ni++;
      const a = DC.audio.get(); if (a) { DC.sfx.note(f, .55, .32, 'triangle'); DC.sfx.note(f / 2, .4, .08, 'sine'); }
      if (ni % notes.length === 0) { song++; loadSong(); P.text(W / 2, 120, `♪ ${SONGS[song % SONGS.length][0]}`, '#B98CFF', 26); }
    }
    function tap(lane, py) {
      if (state === 'over') return;
      const target = tiles.find(t => !t.hit);
      if (!target) return;
      const ty = target.y + scroll;
      if (lane === target.lane && (py == null || (py > ty - 40 && py < ty + TH + 40))) {
        target.hit = true; target.hitT = 0; score++; api.score(score); playNote();
        P.burst(lane * LW + LW / 2, ty + TH / 2, ['#B98CFF', '#5CC8FF', '#FF6FA3'], 8, 180, { size: 4, life: .4 });
        if (state === 'ready') state = 'play';
        if (score % 25 === 0) { P.text(W / 2, H / 2, `${score}!`, '#FFD34D', 48); S.level(); }
      } else if (state === 'play' || state === 'ready') {
        const ry = py != null ? py : ty;
        miss(lane, ry);
      }
    }
    function miss(lane, y) {
      state = 'over'; flashMiss = { lane, y: Math.floor((y - scroll - nextRow) / TH) * TH + nextRow + scroll, t: 0 }; S.buzz(); S.thud(.5); api.shake(8);
      api.after(1200, () => api.end(score, { msg: `${(speed / 100).toFixed(1)} tiles/sec at the end · song: ${SONGS[song % SONGS.length][0]}` }));
    }
    api.on(cv, 'pointerdown', e => { e.preventDefault(); const p = pt(e); tap(Math.floor(p.x / LW), p.y); });
    const KL = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
    api.on(window, 'keydown', e => { if (e.code in KL && !e.repeat) { e.preventDefault(); tap(KL[e.code], null); } });
    api.loop((dt, now) => {
      t += dt;
      if (state === 'play') {
        speed = Math.min(1150, 380 + score * 4.2);
        scroll += speed * dt;
        while (nextRow + scroll > -TH * 2) addRow();
        const low = tiles.find(t => !t.hit);
        if (low && low.y + scroll > H) { miss(low.lane, low.y + scroll); scroll -= TH * .8; flashMiss.y = low.y + scroll; }
        tiles = tiles.filter(t => t.y + scroll < H + TH * 2);
      }
      for (const tl of tiles) if (tl.hit) tl.hitT += dt;
      if (flashMiss) flashMiss.t += dt;
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#FBFAFF'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.strokeStyle = '#E2DDF2'; cx.lineWidth = 2; for (let i = 1; i < 4; i++) { cx.beginPath(); cx.moveTo(i * LW, 0); cx.lineTo(i * LW, H); cx.stroke(); }
      for (const tl of tiles) {
        const y = tl.y + scroll, x = tl.lane * LW;
        if (tl.hit) { const k = Math.min(1, tl.hitT * 3); cx.fillStyle = `rgba(185,140,255,${.35 * (1 - k)})`; cx.fillRect(x + 2, y + 2, LW - 4, TH - 4); continue; }
        const g = cx.createLinearGradient(0, y, 0, y + TH); g.addColorStop(0, '#2C2250'); g.addColorStop(1, '#14102A'); cx.fillStyle = g; DC.rr(cx, x + 3, y + 3, LW - 6, TH - 6, 10); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.08)'; DC.rr(cx, x + 10, y + 10, LW - 20, 16, 6); cx.fill();
        if (state === 'ready' && tl === tiles.find(q => !q.hit)) { cx.fillStyle = '#FFD34D'; cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.globalAlpha = .6 + Math.sin(t * 6) * .4; cx.fillText('START', x + LW / 2, y + TH / 2); cx.globalAlpha = 1; }
      }
      if (flashMiss && Math.sin(flashMiss.t * 18) > 0) { cx.fillStyle = 'rgba(255,93,115,.85)'; cx.fillRect(flashMiss.lane * LW, flashMiss.y, LW, TH); }
      P.draw(cx);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '700 54px Fredoka, system-ui'; cx.lineWidth = 6; cx.strokeStyle = '#fff'; cx.strokeText(score, W / 2, 56); cx.fillStyle = '#FF5D73'; cx.fillText(score, W / 2, 56);
      cx.font = '600 15px Fredoka, system-ui'; cx.fillStyle = '#8C83B8'; cx.fillText(`♪ ${SONGS[song % SONGS.length][0]}`, W / 2, 94);
      cx.restore();
    });
  }
});
