
(function(){
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function(id){ return document.getElementById(id); };

  /* ---------- time logic ---------- */
  function isNewYearDay(now){ return now.getMonth() === 0 && now.getDate() === 1; }
  function targetDate(now){
    // Next Jan 1, 00:00 local time. On Jan 1 itself the year has already turned.
    return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
  }
  function displayYear(now){
    return isNewYearDay(now) ? now.getFullYear() : now.getFullYear() + 1;
  }

  var now0 = new Date();
  $("entryYear").textContent = displayYear(now0);
  $("countYear").textContent = displayYear(now0);
  document.title = "New Year " + displayYear(now0) + " Countdown";

  var userName = "Friend";
  var mode = "entry";           // entry | countdown | celebrate
  var previewing = false;
  var celebratedFor = null;     // year we already auto-celebrated

  var wishes = [
    "May the new year bring you health, courage, and work you are proud of.",
    "New year, same you — just one year wiser. Make it count.",
    "May your plans turn into progress, and your progress into pride.",
    "Here's to fresh starts, kind people, and doors that open on time.",
    "May this be the year the thing you keep dreaming about finally begins."
  ];
  var wishIdx = 0;

  /* ---------- canvas sky: stars, sparkles, fireworks, confetti ---------- */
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
    var n = Math.round(Math.min(220, W * H / 6500));
    for (var i = 0; i < n; i++){
      stars.push({ x: Math.random()*W, y: Math.random()*H*0.82,
        r: Math.random()*1.5 + .4, p: Math.random()*Math.PI*2, sp: .4 + Math.random()*1.4 });
    }
  }
  var rockets = [], sparks = [], confetti = [], motes = [], shooters = [];
  var COLORS = ["#f6c453","#ffe29a","#ff7a7a","#5eead4","#a78bfa","#f9a8d4","#93c5fd","#ffffff"];

  function launch(x){
    rockets.push({
      x: x != null ? x : W * (0.12 + Math.random()*0.76),
      y: H + 6, vy: -(H*0.011 + Math.random()*H*0.004),
      targetY: H * (0.14 + Math.random()*0.34),
      color: COLORS[Math.floor(Math.random()*COLORS.length)]
    });
  }
  function explode(x, y, color){
    var n = reduced ? 26 : 90;
    for (var i = 0; i < n; i++){
      var a = (i / n) * Math.PI * 2 + Math.random()*0.25;
      var v = 1.2 + Math.random()*4.6;
      sparks.push({ x:x, y:y, vx:Math.cos(a)*v, vy:Math.sin(a)*v,
        life:1, decay:.008 + Math.random()*.012,
        color: Math.random() < .75 ? color : COLORS[Math.floor(Math.random()*COLORS.length)],
        r: 1.4 + Math.random()*2.2 });
    }
    // golden core flash
    sparks.push({ x:x, y:y, vx:0, vy:0, life:1, decay:.05, color:"#fff7e6", r:26, flash:true });
  }
  function dropConfetti(count){
    for (var i = 0; i < count; i++){
      confetti.push({ x: Math.random()*W, y: -20 - Math.random()*H*0.4,
        w: 6 + Math.random()*7, h: 8 + Math.random()*9,
        vy: 1.6 + Math.random()*2.6, vx: -1 + Math.random()*2,
        rot: Math.random()*Math.PI, vr: -.12 + Math.random()*.24,
        color: COLORS[Math.floor(Math.random()*COLORS.length)] });
    }
  }
  function celebrateBurst(big){
    var shots = big ? 7 : 3;
    for (var i = 0; i < shots; i++){
      (function(i){ setTimeout(function(){ launch(); }, i * 260); })(i);
    }
    dropConfetti(reduced ? 40 : (big ? 220 : 90));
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
          b.style.background = "radial-gradient(circle at 35% 30%, rgba(255,255,255,.75), " +
            COLORS[Math.floor(Math.random()*COLORS.length)] + " 62%)";
          b.style.setProperty("--drift", (Math.random()*140 - 70) + "px");
          b.style.animationDuration = (7 + Math.random()*5) + "s";
          document.body.appendChild(b);
          setTimeout(function(){ b.remove(); }, 13000);
        }, i * 420);
      })(i);
    }
  }

  var lastShooter = 0;
  function frame(t){
    ctx.clearRect(0, 0, W, H);
    // stars
    for (var i = 0; i < stars.length; i++){
      var st = stars[i];
      var tw = reduced ? .8 : .45 + .55 * Math.abs(Math.sin(t*0.001*st.sp + st.p));
      ctx.globalAlpha = tw;
      ctx.fillStyle = "#fff7e6";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // shooting star now and then while waiting
    if (!reduced && mode !== "celebrate" && t - lastShooter > 5200 && Math.random() < .01){
      lastShooter = t;
      shooters.push({ x: W*(.25+Math.random()*.65), y: H*Math.random()*.3, vx:-(7+Math.random()*5), vy:3.4+Math.random()*2, life:1 });
    }
    shooters = shooters.filter(function(s){ return s.life > 0; });
    shooters.forEach(function(s){
      s.x += s.vx; s.y += s.vy; s.life -= .016;
      var g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx*11, s.y - s.vy*11);
      g.addColorStop(0, "rgba(255,247,230," + Math.max(s.life,0) + ")");
      g.addColorStop(1, "rgba(255,247,230,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx*11, s.y - s.vy*11); ctx.stroke();
    });
    // rising golden motes (waiting magic)
    if (!reduced && Math.random() < .35 && motes.length < 70){
      motes.push({ x: Math.random()*W, y: H + 8, vy: -(.35 + Math.random()*.8),
        vx: Math.sin(t*0.001 + Math.random()*6)*.35, r: 1 + Math.random()*2.4, life: 1 });
    }
    motes = motes.filter(function(m){ return m.y > -12 && m.life > 0; });
    motes.forEach(function(m){
      m.y += m.vy; m.x += m.vx + Math.sin((t + m.y*4)*0.002)*.3; m.life -= .0016;
      ctx.globalAlpha = Math.max(m.life, 0) * .75;
      ctx.fillStyle = "#f6c453";
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // rockets
    rockets = rockets.filter(function(r){ return r.y > r.targetY; });
    rockets.forEach(function(r){
      r.y += r.vy;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(r.x, r.y, 3, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = .5; ctx.fillRect(r.x - 1, r.y, 2, 16); ctx.globalAlpha = 1;
      if (r.y <= r.targetY + 4) explode(r.x, r.y, r.color);
    });
    // sparks
    sparks = sparks.filter(function(p){ return p.life > 0; });
    sparks.forEach(function(p){
      p.x += p.vx; p.y += p.vy;
      if (!p.flash){ p.vy += .045; p.vx *= .985; p.vy *= .99; }
      p.life -= p.decay;
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(.1, p.flash ? p.r * p.life : p.r), 0, Math.PI*2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // confetti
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

  // tap the sky -> firework (but not when tapping controls)
  document.addEventListener("pointerdown", function(e){
    if (e.target.closest("button, input, a, .card")) return;
    launch(e.clientX);
  });

  /* ---------- views ---------- */
  function show(view){
    mode = view;
    $("entryView").classList.toggle("hidden", view !== "entry");
    $("countView").classList.toggle("hidden", view !== "countdown");
    $("celebrateView").classList.toggle("hidden", view !== "celebrate");
  }
  function setWish(){
    $("wishLine").innerHTML = "<em>“" + wishes[wishIdx % wishes.length] + "”</em>";
  }
  setInterval(function(){
    if (mode === "countdown"){ wishIdx++; setWish(); }
  }, 7000);

  function startCelebration(isPreview){
    previewing = !!isPreview;
    var yr = displayYear(new Date());
    var title = "Happy New Year " + yr;
    var letterIdx = 0;
    $("celebrateTitle").innerHTML = title.split(" ").map(function(word){
      return '<span style="white-space:nowrap">' + word.split("").map(function(ch){
        return '<span class="letter" style="animation-delay:' + (letterIdx++*55) + 'ms">' + ch + "</span>";
      }).join("") + "</span>";
    }).join(" ");
    $("celebrateName").textContent = userName + " 🎉";
    $("celebrateWish").textContent = wishes[wishIdx % wishes.length];
    $("celebrateEyebrow").textContent = isPreview ? "A little preview of midnight" : "The clock has struck twelve";
    $("previewNote").textContent = isPreview
      ? "This is only a preview — the real celebration starts automatically at 12:00 AM."
      : "";
    $("backBtn").textContent = isPreview ? "Back to countdown" : "See the countdown";
    show("celebrate");
    celebrateBurst(true);
    // keep the sky alive while celebrating
    var keep = setInterval(function(){
      if (mode !== "celebrate"){ clearInterval(keep); return; }
      launch();
      if (Math.random() < .5) dropConfetti(26);
    }, 1900);
  }

  function startCountdown(){
    previewing = false;
    $("countName").textContent = userName;
    $("countYear").textContent = displayYear(new Date());
    setWish();
    show("countdown");
    tick();
  }

  /* ---------- countdown tick ---------- */
  var lastSec = -1, lastFinal = -1;
  function pad(n){ return String(n).padStart(2, "0"); }
  function tick(){
    var now = new Date();

    // Year has turned -> celebrate (once per year, automatically)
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

    // year progress
    var yearStart = new Date(now.getFullYear(), 0, 1);
    var pct = Math.min(100, Math.max(0, (now - yearStart) / (target - yearStart) * 100));
    $("progressBar").style.width = pct.toFixed(2) + "%";
    $("progressPct").textContent = pct.toFixed(1) + "% complete";
    $("progressLabel").textContent = now.getFullYear() + " is";

    $("localTime").textContent = "Your time now: " +
      now.toLocaleTimeString([], { hour:"numeric", minute:"2-digit", second:"2-digit" }) +
      " · " + displayYear(now) + " begins at 12:00 AM, 1 January";

    // final 10 seconds: giant numbers
    if (diff <= 10000 && diff > 0){
      var n = Math.ceil(diff / 1000);
      if (n !== lastFinal){
        lastFinal = n;
        var fc = $("finalCount"), fn = $("finalNum");
        fn.textContent = n;
        fc.classList.add("show");
        fn.style.animation = "none"; void fn.offsetWidth; fn.style.animation = "";
        launch();
      }
    } else {
      $("finalCount").classList.remove("show");
      lastFinal = -1;
    }
  }
  setInterval(tick, 200);

  /* ---------- events ---------- */
  $("nameForm").addEventListener("submit", function(e){
    e.preventDefault();
    var v = $("nameInput").value.trim();
    userName = v ? v.slice(0, 30) : "Friend";
    if (isNewYearDay(new Date())){
      celebratedFor = new Date().getFullYear();
      startCelebration(false);
    } else {
      startCountdown();
      launch(); setTimeout(launch, 350);
    }
  });
  $("previewBtn").addEventListener("click", function(){ startCelebration(true); });
  $("backBtn").addEventListener("click", function(){ startCountdown(); });
  $("changeNameBtn").addEventListener("click", function(){
    show("entry");
    $("nameInput").value = userName === "Friend" ? "" : userName;
    $("nameInput").focus();
  });
  $("moreFireworks").addEventListener("click", function(){ celebrateBurst(true); });
})();
