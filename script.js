
(function(){
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function(id){ return document.getElementById(id); };

  /* ---------- themes & wishes ---------- */
  var THEMES = {
    success: { accent:"#f6c453", wishes:[
      "May the new year bring you work you are proud of and doors that open on time.",
      "May your plans turn into progress, and your progress into pride.",
      "May this be the year the thing you keep dreaming about finally begins.",
      "New year, same you — just one year wiser. Make it count."
    ]},
    health: { accent:"#5eead4", wishes:[
      "May the new year bring you strength, rest, and a body that keeps up with your dreams.",
      "May your days be calm, your sleep deep, and your energy steady.",
      "Here's to fresh air, good food, and feeling well more often than not.",
      "May you take care of yourself as kindly as you take care of everyone else."
    ]},
    family: { accent:"#ff9d9d", wishes:[
      "May your home be full of laughter and the people you love stay close.",
      "May the new year give you more time with the people who matter most.",
      "Here's to warm meals, long talks, and nobody missing from the table.",
      "May love find you easily and stay without being asked."
    ]},
    adventure: { accent:"#a78bfa", wishes:[
      "May the new year take you somewhere you have never been — in every sense.",
      "Here's to brave yeses, new roads, and stories worth telling twice.",
      "May you collect moments this year, not just things.",
      "May the map get bigger and your courage bigger still."
    ]}
  };
  var themeKey = "success";
  function wishes(){ return THEMES[themeKey].wishes; }

  /* ---------- time logic ---------- */
  function isNewYearDay(now){ return now.getMonth() === 0 && now.getDate() === 1; }
  function targetDate(now){
    return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
  }
  function displayYear(now){
    return isNewYearDay(now) ? now.getFullYear() : now.getFullYear() + 1;
  }

  var now0 = new Date();
  $("entryYear").textContent = displayYear(now0);
  $("countYear").textContent = displayYear(now0);
  $("ghostYear").textContent = displayYear(now0);
  document.title = "New Year " + displayYear(now0);

  var userName = "Friend";
  var mode = "entry";           // entry | countdown | celebrate
  var previewing = false;
  var celebratedFor = null;
  var wishIdx = 0;

  /* ---------- sound (WebAudio, created on first tap) ---------- */
  var audioCtx = null, soundOn = true, lastBoom = 0;
  function ensureAudio(){
    if (!audioCtx){
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
  function tone(freq, dur, type, vol, delay, slideTo){
    if (!soundOn || !audioCtx) return;
    var t = audioCtx.currentTime + (delay || 0);
    var osc = audioCtx.createOscillator(), g = audioCtx.createGain();
    osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || .12, t + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur + .05);
  }
  function noiseBurst(dur, vol, filterFreq, type, delay){
    if (!soundOn || !audioCtx) return;
    var t = audioCtx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random()*2 - 1) * (1 - i/len);
    var src = audioCtx.createBufferSource(); src.buffer = buf;
    var f = audioCtx.createBiquadFilter(); f.type = type || "lowpass"; f.frequency.value = filterFreq || 500;
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(vol || .18, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(audioCtx.destination);
    src.start(t);
  }
  function boomSound(big){
    var now = Date.now();
    if (now - lastBoom < 130) return;
    lastBoom = now;
    tone(big ? 88 : 72, .55, "sine", big ? .22 : .14, 0, 38);
    noiseBurst(.4, big ? .16 : .1, 420, "lowpass");
    noiseBurst(.7, .045, 5200, "highpass", .06);   // crackle
  }
  function whooshSound(){ noiseBurst(.5, .05, 1400, "bandpass"); }
  function chimeCelebration(){
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach(function(n, i){ tone(n, 1.1, "triangle", .14, i * .16); tone(n*2, .7, "sine", .045, i * .16); });
    [523.25, 659.25, 783.99, 1046.5].forEach(function(n){ tone(n, 2.2, "triangle", .09, 1.15); });
  }
  function tickSound(n){ tone(n === 1 ? 1046.5 : 783.99, .28, "sine", .13); }

  $("soundBtn").addEventListener("click", function(){
    soundOn = !soundOn;
    this.setAttribute("aria-pressed", String(soundOn));
    $("soundLabel").textContent = soundOn ? "Sound on" : "Sound off";
    if (soundOn){ ensureAudio(); tone(880, .3, "triangle", .1); }
  });

  /* ---------- canvas sky ---------- */
  var canvas = $("sky"), ctx = canvas.getContext("2d");
  var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);
  function resize(){
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeStars();
  }
  var stars = [];
  function makeStars(){
    stars = [];
    var n = Math.round(Math.min(240, W * H / 6000));
    for (var i = 0; i < n; i++){
      stars.push({ x: Math.random()*W, y: Math.random()*H*0.82,
        r: Math.random()*1.5 + .4, p: Math.random()*Math.PI*2, sp: .4 + Math.random()*1.4 });
    }
  }
  var rockets = [], sparks = [], confetti = [], motes = [], shooters = [], lanterns = [];
  var COLORS = ["#f6c453","#ffe29a","#ff7a7a","#5eead4","#a78bfa","#f9a8d4","#93c5fd","#ffffff"];
  function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

  function launch(x, audible){
    if (rockets.length > 14) return;
    rockets.push({
      x: x != null ? x : W * (0.1 + Math.random()*0.8),
      y: H + 6, vy: -(H*0.011 + Math.random()*H*0.0045),
      targetY: H * (0.13 + Math.random()*0.36),
      color: Math.random() < .3 ? THEMES[themeKey].accent : pick(COLORS)
    });
    if (audible) whooshSound();
  }
  function addSpark(x, y, vx, vy, color, life, decay, r, grav){
    if (sparks.length > 1400) return;
    sparks.push({ x:x, y:y, px:x, py:y, vx:vx, vy:vy, life:life, decay:decay,
      color:color, r:r, grav:grav == null ? .045 : grav });
  }
  function explode(x, y, color){
    var roll = Math.random();
    var type = roll < .42 ? "sphere" : roll < .6 ? "ring" : roll < .76 ? "willow" : roll < .9 ? "heart" : "star";
    var i, a, v;
    if (type === "sphere"){
      var n = reduced ? 30 : 100;
      for (i = 0; i < n; i++){
        a = (i / n) * Math.PI * 2 + Math.random()*0.25;
        v = 1.2 + Math.random()*4.8;
        addSpark(x, y, Math.cos(a)*v, Math.sin(a)*v,
          Math.random() < .75 ? color : pick(COLORS), 1, .008 + Math.random()*.012, 1.4 + Math.random()*2.2);
      }
    } else if (type === "ring"){
      var rn = reduced ? 26 : 64;
      for (i = 0; i < rn; i++){
        a = (i / rn) * Math.PI * 2;
        v = 4.4 + Math.random()*.35;
        addSpark(x, y, Math.cos(a)*v, Math.sin(a)*v, color, 1, .009 + Math.random()*.006, 2);
        addSpark(x, y, Math.cos(a)*v*.55, Math.sin(a)*v*.55, "#fff7e6", 1, .012, 1.5);
      }
    } else if (type === "willow"){
      var wn = reduced ? 24 : 70;
      for (i = 0; i < wn; i++){
        a = Math.random() * Math.PI * 2;
        v = 1 + Math.random()*3.4;
        addSpark(x, y, Math.cos(a)*v, Math.sin(a)*v - .6,
          Math.random() < .8 ? "#f6c453" : "#ffe29a", 1.6, .006 + Math.random()*.005, 1.7, .075);
      }
    } else if (type === "heart"){
      var hn = reduced ? 30 : 72, scale = .21 + Math.random()*.05;
      for (i = 0; i < hn; i++){
        var t = (i / hn) * Math.PI * 2;
        var hx = 16 * Math.pow(Math.sin(t), 3);
        var hy = 13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t);
        addSpark(x, y, hx*scale, -hy*scale,
          Math.random() < .8 ? "#ff7a7a" : "#f9a8d4", 1.15, .008 + Math.random()*.005, 2.1, .02);
      }
    } else { /* star */
      var sn = reduced ? 30 : 80;
      for (i = 0; i < sn; i++){
        a = (i / sn) * Math.PI * 2;
        v = 2.2 + 2.6 * Math.abs(Math.cos(a * 2.5));
        addSpark(x, y, Math.cos(a)*v, Math.sin(a)*v,
          Math.random() < .8 ? "#ffe29a" : color, 1.1, .009, 2, .03);
      }
    }
    sparks.push({ x:x, y:y, px:x, py:y, vx:0, vy:0, life:1, decay:.05, color:"#fff7e6", r:26, flash:true, grav:0 });
    boomSound(type === "sphere" || type === "heart");
  }
  function dropConfetti(count){
    for (var i = 0; i < count; i++){
      confetti.push({ x: Math.random()*W, y: -20 - Math.random()*H*0.4,
        w: 6 + Math.random()*7, h: 8 + Math.random()*9,
        vy: 1.6 + Math.random()*2.6, vx: -1 + Math.random()*2,
        rot: Math.random()*Math.PI, vr: -.12 + Math.random()*.24,
        color: pick(COLORS) });
    }
  }
  function celebrateBurst(big){
    var shots = big ? 8 : 3;
    for (var i = 0; i < shots; i++){
      (function(i){ setTimeout(function(){ launch(null, i === 0); }, i * 240); })(i);
    }
    dropConfetti(reduced ? 40 : (big ? 240 : 90));
    releaseBalloons(big ? 10 : 5);
  }
  function releaseBalloons(n){
    if (reduced) return;
    for (var i = 0; i < n; i++){
      (function(i){
        setTimeout(function(){
          var b = document.createElement("div");
          b.className = "balloon";
          b.style.left = (4 + Math.random()*90) + "vw";
          b.style.background = "radial-gradient(circle at 35% 30%, rgba(255,255,255,.75), " + pick(COLORS) + " 62%)";
          b.style.setProperty("--drift", (Math.random()*140 - 70) + "px");
          b.style.animationDuration = (7 + Math.random()*5) + "s";
          document.body.appendChild(b);
          setTimeout(function(){ b.remove(); }, 13000);
        }, i * 420);
      })(i);
    }
  }

  var lastShooter = 0, lastLantern = 0;
  function frame(t){
    ctx.clearRect(0, 0, W, H);
    var i, st;
    for (i = 0; i < stars.length; i++){
      st = stars[i];
      ctx.globalAlpha = reduced ? .8 : .45 + .55 * Math.abs(Math.sin(t*0.001*st.sp + st.p));
      ctx.fillStyle = "#fff7e6";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ambient sky lanterns drifting up
    if (!reduced && t - lastLantern > 4200 && lanterns.length < 7){
      lastLantern = t;
      lanterns.push({ x: W*(.06 + Math.random()*.88), y: H + 30,
        vy: -(.32 + Math.random()*.4), sway: Math.random()*Math.PI*2, r: 7 + Math.random()*8 });
    }
    lanterns = lanterns.filter(function(l){ return l.y > -50; });
    lanterns.forEach(function(l){
      l.y += l.vy; l.sway += .008;
      var lx = l.x + Math.sin(l.sway) * 22;
      var g = ctx.createRadialGradient(lx, l.y, 1, lx, l.y, l.r*3.2);
      g.addColorStop(0, "rgba(255,220,140,.85)");
      g.addColorStop(.35, "rgba(246,196,83,.38)");
      g.addColorStop(1, "rgba(246,196,83,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(lx, l.y, l.r*3.2, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#ffd97a";
      ctx.beginPath(); ctx.ellipse(lx, l.y, l.r*.72, l.r, 0, 0, Math.PI*2); ctx.fill();
    });

    if (!reduced && mode !== "celebrate" && t - lastShooter > 5200 && Math.random() < .01){
      lastShooter = t;
      shooters.push({ x: W*(.25+Math.random()*.65), y: H*Math.random()*.3, vx:-(7+Math.random()*5), vy:3.4+Math.random()*2, life:1 });
    }
    shooters = shooters.filter(function(s){ return s.life > 0; });
    shooters.forEach(function(s){
      s.x += s.vx; s.y += s.vy; s.life -= .016;
      var g2 = ctx.createLinearGradient(s.x, s.y, s.x - s.vx*11, s.y - s.vy*11);
      g2.addColorStop(0, "rgba(255,247,230," + Math.max(s.life,0) + ")");
      g2.addColorStop(1, "rgba(255,247,230,0)");
      ctx.strokeStyle = g2; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx*11, s.y - s.vy*11); ctx.stroke();
    });

    if (!reduced && Math.random() < .35 && motes.length < 70){
      motes.push({ x: Math.random()*W, y: H + 8, vy: -(.35 + Math.random()*.8),
        r: 1 + Math.random()*2.4, life: 1 });
    }
    motes = motes.filter(function(m){ return m.y > -12 && m.life > 0; });
    motes.forEach(function(m){
      m.y += m.vy; m.x += Math.sin((t + m.y*4)*0.002)*.3; m.life -= .0016;
      ctx.globalAlpha = Math.max(m.life, 0) * .75;
      ctx.fillStyle = "#f6c453";
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    rockets = rockets.filter(function(r){ return r.y > r.targetY; });
    rockets.forEach(function(r){
      r.y += r.vy;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(r.x, r.y, 3, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = .5; ctx.fillRect(r.x - 1, r.y, 2, 16); ctx.globalAlpha = 1;
      if (r.y <= r.targetY + 4) explode(r.x, r.y, r.color);
    });

    sparks = sparks.filter(function(p){ return p.life > 0; });
    ctx.lineCap = "round";
    sparks.forEach(function(p){
      p.px = p.x; p.py = p.y;
      p.x += p.vx; p.y += p.vy;
      if (!p.flash){ p.vy += p.grav; p.vx *= .985; p.vy *= .99; }
      p.life -= p.decay;
      var alpha = Math.max(Math.min(p.life, 1), 0);
      if (p.flash){
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(.1, p.r * p.life), 0, Math.PI*2); ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.r;
        ctx.beginPath();
        ctx.moveTo(p.px - p.vx*1.6, p.py - p.vy*1.6);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;

    confetti = confetti.filter(function(c){ return c.y < H + 30; });
    confetti.forEach(function(c){
      c.y += c.vy; c.x += c.vx + Math.sin((t + c.y*3)*0.004)*.8; c.rot += c.vr;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.color; ctx.globalAlpha = .95;
      ctx.fillRect(-c.w/2, -c.h/2, c.w, c.h);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);

  // tap the sky -> firework; move -> sparkler trail
  document.addEventListener("pointerdown", function(e){
    ensureAudio();
    if (e.target.closest("button, input, a, .card, .wish-box")) return;
    launch(e.clientX, true);
  });
  var lastSparkle = 0;
  document.addEventListener("pointermove", function(e){
    if (reduced) return;
    var now = Date.now();
    if (now - lastSparkle < 34) return;
    lastSparkle = now;
    for (var i = 0; i < 2; i++){
      addSpark(e.clientX, e.clientY,
        (Math.random()-.5)*1.6, (Math.random()-.5)*1.6 + .4,
        Math.random() < .7 ? "#f6c453" : "#ffe29a",
        .8, .03 + Math.random()*.03, 1.4 + Math.random()*1.4, .05);
    }
  });

  /* ---------- clock tower hands ---------- */
  function updateTowerClock(){
    var now = new Date();
    var s = now.getSeconds() + now.getMilliseconds()/1000;
    var m = now.getMinutes() + s/60;
    var h = (now.getHours() % 12) + m/60;
    $("secHand").setAttribute("transform", "rotate(" + (s*6) + " 720 72)");
    $("minHand").setAttribute("transform", "rotate(" + (m*6) + " 720 72)");
    $("hourHand").setAttribute("transform", "rotate(" + (h*30) + " 720 72)");
  }
  updateTowerClock();
  setInterval(updateTowerClock, 250);

  /* ---------- views ---------- */
  function show(view){
    mode = view;
    $("entryView").classList.toggle("hidden", view !== "entry");
    $("countView").classList.toggle("hidden", view !== "countdown");
    $("celebrateView").classList.toggle("hidden", view !== "celebrate");
  }
  function setWish(){
    $("wishLine").innerHTML = "<em>“" + wishes()[wishIdx % wishes().length] + "”</em>";
  }
  setInterval(function(){
    if (mode === "countdown"){ wishIdx++; setWish(); }
  }, 8000);
  $("wishNextBtn").addEventListener("click", function(){
    ensureAudio(); wishIdx++; setWish(); tone(1046.5, .35, "triangle", .07);
  });

  function startCelebration(isPreview){
    previewing = !!isPreview;
    var yr = displayYear(new Date());
    $("ghostYear").textContent = yr;
    var title = "Happy New Year " + yr;
    var letterIdx = 0;
    $("celebrateTitle").innerHTML = title.split(" ").map(function(word){
      return '<span style="white-space:nowrap">' + word.split("").map(function(ch){
        return '<span class="letter" style="animation-delay:' + (letterIdx++*55) + 'ms">' + ch + "</span>";
      }).join("") + "</span>";
    }).join(" ");
    $("celebrateName").textContent = userName;
    $("celebrateWish").textContent = wishes()[wishIdx % wishes().length];
    $("celebrateEyebrow").textContent = isPreview ? "A little preview of midnight" : "The clock has struck twelve";
    $("previewNote").textContent = isPreview
      ? "This is only a preview — the real celebration starts automatically at 12:00 AM."
      : "";
    $("backBtn").textContent = isPreview ? "Back to countdown" : "See the countdown";
    show("celebrate");
    chimeCelebration();
    celebrateBurst(true);
    var keep = setInterval(function(){
      if (mode !== "celebrate"){ clearInterval(keep); return; }
      launch();
      if (Math.random() < .5) dropConfetti(26);
    }, 1900);
  }

  function startCountdown(){
    previewing = false;
    var yr = targetDate(new Date()).getFullYear();
    $("countName").textContent = userName;
    $("countYear").textContent = yr;
    $("ghostYear").textContent = yr;
    $("wishBoxLabel").textContent = "Make a wish for " + yr;
    setWish();
    show("countdown");
    tick();
  }

  /* ---------- countdown tick ---------- */
  var lastSec = -1, lastFinal = -1, lastStatus = "";
  function pad(n){ return String(n).padStart(2, "0"); }
  function statusText(diff){
    var min = 60000, hr = 3600000, day = 86400000;
    if (diff > 30*day) return "Plenty of time to finish this year strong.";
    if (diff > 7*day)  return "The final stretch of the year is here.";
    if (diff > day)    return "Just days to go — get your wishes ready.";
    if (diff > hr)     return "Tonight is the night.";
    if (diff > 10*min) return "Less than an hour to go.";
    if (diff > min)    return "Minutes away. Find someone to hug.";
    return "Here it comes…";
  }
  function tick(){
    var now = new Date();

    if (isNewYearDay(now) && mode === "countdown" && !previewing && celebratedFor !== now.getFullYear()){
      celebratedFor = now.getFullYear();
      $("finalCount").classList.remove("show");
      startCelebration(false);
      return;
    }
    if (mode !== "countdown") return;

    var target = targetDate(now);
    var diff = Math.max(0, target - now);
    var totalSec = Math.floor(diff / 1000);
    var d = Math.floor(totalSec / 86400);
    var h = Math.floor(totalSec % 86400 / 3600);
    var m = Math.floor(totalSec % 3600 / 60);
    var s = totalSec % 60;

    $("d").textContent = d;
    $("h").textContent = pad(h);
    $("m").textContent = pad(m);
    $("s").textContent = pad(s);
    if (s !== lastSec){
      lastSec = s;
      var unit = $("secUnit");
      unit.classList.remove("tick"); void unit.offsetWidth; unit.classList.add("tick");
    }

    var st = statusText(diff);
    if (st !== lastStatus){ lastStatus = st; $("statusLine").textContent = st; }

    var yearStart = new Date(now.getFullYear(), 0, 1);
    var pct = Math.min(100, Math.max(0, (now - yearStart) / (target - yearStart) * 100));
    var dayOfYear = Math.floor((now - yearStart) / 86400000) + 1;
    var daysInYear = Math.round((target - yearStart) / 86400000);
    $("progressBar").style.width = pct.toFixed(2) + "%";
    $("progressPct").textContent = pct.toFixed(1) + "% complete";
    $("progressLabel").textContent = now.getFullYear() + " is · Day " + dayOfYear + " of " + daysInYear;

    $("localTime").textContent = "Your time now: " +
      now.toLocaleTimeString([], { hour:"numeric", minute:"2-digit", second:"2-digit" }) +
      " · " + target.getFullYear() + " begins at 12:00 AM, 1 January";

    if (diff <= 10000 && diff > 0){
      var n = Math.ceil(diff / 1000);
      if (n !== lastFinal){
        lastFinal = n;
        var fc = $("finalCount"), fn = $("finalNum");
        fn.textContent = n;
        fc.classList.add("show");
        fn.style.animation = "none"; void fn.offsetWidth; fn.style.animation = "";
        tickSound(n);
        launch();
      }
    } else {
      $("finalCount").classList.remove("show");
      lastFinal = -1;
    }
  }
  setInterval(tick, 200);

  /* ---------- greeting card download ---------- */
  function wrapText(c, text, x, y, maxWidth, lineHeight){
    var words = text.split(" "), line = "", yy = y;
    for (var i = 0; i < words.length; i++){
      var test = line ? line + " " + words[i] : words[i];
      if (c.measureText(test).width > maxWidth && line){
        c.fillText(line, x, yy); line = words[i]; yy += lineHeight;
      } else line = test;
    }
    if (line) c.fillText(line, x, yy);
    return yy;
  }
  function downloadCard(){
    ensureAudio();
    var yr = displayYear(new Date());
    var c = document.createElement("canvas");
    c.width = 1080; c.height = 1350;
    var g = c.getContext("2d");
    var grad = g.createLinearGradient(0, 0, 0, 1350);
    grad.addColorStop(0, "#070a2e"); grad.addColorStop(.5, "#14104e"); grad.addColorStop(1, "#2a1454");
    g.fillStyle = grad; g.fillRect(0, 0, 1080, 1350);
    // aurora glow
    var ag = g.createRadialGradient(540, 120, 40, 540, 120, 720);
    ag.addColorStop(0, "rgba(94,234,212,.30)"); ag.addColorStop(.55, "rgba(167,139,250,.18)"); ag.addColorStop(1, "rgba(167,139,250,0)");
    g.fillStyle = ag; g.fillRect(0, 0, 1080, 800);
    // stars
    for (var i = 0; i < 260; i++){
      g.globalAlpha = .35 + Math.random()*.65;
      g.fillStyle = "#fff7e6";
      g.beginPath(); g.arc(Math.random()*1080, Math.random()*1050, Math.random()*2 + .6, 0, Math.PI*2); g.fill();
    }
    g.globalAlpha = 1;
    // moon
    var mg = g.createRadialGradient(880, 190, 10, 880, 190, 150);
    mg.addColorStop(0, "rgba(246,196,83,.55)"); mg.addColorStop(1, "rgba(246,196,83,0)");
    g.fillStyle = mg; g.beginPath(); g.arc(880, 190, 150, 0, Math.PI*2); g.fill();
    g.fillStyle = "#ffe9a8"; g.beginPath(); g.arc(880, 190, 58, 0, Math.PI*2); g.fill();
    // firework bursts
    function burst(cx, cy, color, r){
      for (var j = 0; j < 42; j++){
        var a = (j/42) * Math.PI*2, rr = r * (.55 + Math.random()*.45);
        g.strokeStyle = color; g.globalAlpha = .85; g.lineWidth = 3.4; g.lineCap = "round";
        g.beginPath();
        g.moveTo(cx + Math.cos(a)*rr*.62, cy + Math.sin(a)*rr*.62);
        g.lineTo(cx + Math.cos(a)*rr, cy + Math.sin(a)*rr);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    burst(215, 300, "#f6c453", 120);
    burst(850, 430, "#ff7a7a", 92);
    burst(300, 560, "#5eead4", 70);
    // skyline silhouette
    g.fillStyle = "#05071f";
    var bx = 0, seed = 7;
    while (bx < 1080){
      seed = (seed * 37 + 11) % 97;
      var bw = 60 + (seed % 70), bh = 90 + (seed % 150);
      g.fillRect(bx, 1350 - bh, bw, bh);
      g.fillStyle = "rgba(246,196,83,.9)";
      for (var wy = 1350 - bh + 22; wy < 1320; wy += 34){
        if ((wy + bx) % 3 !== 0) g.fillRect(bx + 14, wy, 9, 12);
        if ((wy + bx) % 4 !== 0) g.fillRect(bx + bw - 26, wy + 8, 9, 12);
      }
      g.fillStyle = "#05071f";
      bx += bw + 6;
    }
    // text
    g.textAlign = "center";
    g.fillStyle = THEMES[themeKey].accent;
    g.font = "700 34px Outfit, sans-serif";
    g.fillText("H A P P Y   N E W   Y E A R", 540, 330);
    var yg = g.createLinearGradient(240, 0, 840, 0);
    yg.addColorStop(0, "#ffe29a"); yg.addColorStop(.5, "#f6c453"); yg.addColorStop(1, "#f59e0b");
    g.fillStyle = yg;
    g.font = "900 290px 'Playfair Display', serif";
    g.fillText(String(yr), 540, 600);
    g.fillStyle = "#fff7e6";
    g.font = "italic 700 88px 'Playfair Display', serif";
    g.fillText(userName, 540, 730);
    g.fillStyle = "#c9cbe8";
    g.font = "500 42px Outfit, sans-serif";
    wrapText(g, wishes()[wishIdx % wishes().length], 540, 830, 800, 58);
    g.fillStyle = "#9aa0c9";
    g.font = "600 32px Outfit, sans-serif";
    g.fillText("1 January " + yr, 540, 1090);
    // gold frame
    g.strokeStyle = "rgba(246,196,83,.75)"; g.lineWidth = 3;
    g.strokeRect(38, 38, 1004, 1274);
    g.strokeStyle = "rgba(246,196,83,.3)"; g.lineWidth = 1.5;
    g.strokeRect(54, 54, 972, 1242);

    tone(1046.5, .5, "triangle", .09); tone(1318.5, .6, "triangle", .08, .12);
    if (c.toBlob){
      c.toBlob(function(blob){
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "new-year-" + yr + "-" + userName.replace(/\s+/g, "-").toLowerCase() + ".png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
      }, "image/png");
    }
  }
  $("cardBtn").addEventListener("click", downloadCard);
  $("cardBtn2").addEventListener("click", downloadCard);

  /* ---------- wish lanterns ---------- */
  function releaseWish(){
    ensureAudio();
    var input = $("wishInput");
    var text = input.value.trim().slice(0, 60);
    if (!text){ input.focus(); return; }
    input.value = "";
    var chip = document.createElement("span");
    chip.className = "wish-chip";
    chip.textContent = text;
    var box = $("wishChips");
    box.appendChild(chip);
    while (box.children.length > 12) box.removeChild(box.firstChild);
    if (!reduced){
      var l = document.createElement("div");
      l.className = "lantern";
      l.textContent = text;
      l.style.left = (10 + Math.random()*72) + "vw";
      l.style.setProperty("--sway", (Math.random()*110 - 55) + "px");
      document.body.appendChild(l);
      setTimeout(function(){ l.remove(); }, 12500);
    }
    tone(783.99, .6, "triangle", .08); tone(1046.5, .8, "triangle", .07, .14);
    launch(null, true);
  }
  $("releaseBtn").addEventListener("click", releaseWish);
  $("wishInput").addEventListener("keydown", function(e){
    if (e.key === "Enter"){ e.preventDefault(); releaseWish(); }
  });

  /* ---------- events ---------- */
  $("themeChips").addEventListener("click", function(e){
    var btn = e.target.closest(".chip");
    if (!btn) return;
    ensureAudio();
    themeKey = btn.getAttribute("data-theme");
    var chips = this.querySelectorAll(".chip");
    chips.forEach(function(ch){ ch.setAttribute("aria-pressed", String(ch === btn)); });
    document.documentElement.style.setProperty("--accent", THEMES[themeKey].accent);
    wishIdx = 0;
    tone(880, .3, "triangle", .07);
    launch(null, true);
  });
  $("nameForm").addEventListener("submit", function(e){
    e.preventDefault();
    ensureAudio();
    var v = $("nameInput").value.trim();
    userName = v ? v.slice(0, 30) : "Friend";
    tone(659.25, .5, "triangle", .09); tone(987.77, .6, "triangle", .08, .13);
    if (isNewYearDay(new Date())){
      celebratedFor = new Date().getFullYear();
      startCelebration(false);
    } else {
      startCountdown();
      launch(null, true); setTimeout(function(){ launch(); }, 350);
    }
  });
  $("previewBtn").addEventListener("click", function(){ ensureAudio(); startCelebration(true); });
  $("backBtn").addEventListener("click", function(){ ensureAudio(); startCountdown(); });
  $("changeNameBtn").addEventListener("click", function(){
    show("entry");
    $("ghostYear").textContent = displayYear(new Date());
    $("nameInput").value = userName === "Friend" ? "" : userName;
    $("nameInput").focus();
  });
  $("moreFireworks").addEventListener("click", function(){ ensureAudio(); celebrateBurst(true); });
})();
