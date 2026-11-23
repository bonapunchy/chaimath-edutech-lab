(function () {
  'use strict';

  function markup() {
    return `<section class="experiment" aria-label="직사각형 넓이 실험">
      <div class="measurements">
        <div class="dimensions"><span>밑변 <i>W</i> <b id="measure-w"></b></span><span>높이 <i>H</i> <b id="measure-h"></b></span></div>
        <div class="area-meter"><span>지금 넓이 <i>S</i></span><output id="measure-area"></output></div>
        <div class="coordinates"><span>가로 <i>x</i> <output id="measure-x"></output></span><span>세로 <i>y</i> <output id="measure-y"></output></span></div>
      </div>
      <div class="visuals">
        <figure class="shape-figure">
          <figcaption><b>도형</b><span>빗변 위의 P를 끌어 보세요.</span></figcaption>
          <svg id="shape" viewBox="0 0 420 292" role="img" aria-label="직각삼각형과 움직이는 직사각형">
            <defs>
              <filter id="tube-glow" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="3"/></filter>
              <filter id="field-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter>
              <pattern id="plot-hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1 M0 7L7 0 M6 8L8 6" stroke="var(--accent)" stroke-width=".8"/></pattern>
              <pattern id="plot-cross" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0L7 7" stroke="var(--secondary)" stroke-width=".8"/></pattern>
            </defs>
            <path class="tube-halo" id="tube-halo" filter="url(#tube-glow)"/>
            <path class="triangle" id="triangle"/>
            <g id="trails" aria-hidden="true"></g>
            <rect id="rect-glow" class="rect-glow" filter="url(#field-glow)"/>
            <rect id="rectangle" class="rectangle"/>
            <rect id="companion" class="companion" hidden/>
            <path id="right-angle" class="right-angle"/>
            <text id="label-o">O</text><text id="label-a">A</text><text id="label-b">B</text>
            <text id="shape-w" class="axis-text" text-anchor="middle"></text><text id="shape-h" class="axis-text" text-anchor="end"></text>
            <circle id="point-p" class="current-point" r="5.5"/>
            <text id="label-p" class="accent-text">P</text><circle id="point-handle" r="29" fill="transparent"/>
          </svg>
        </figure>
        <figure class="graph-figure">
          <figcaption><b>넓이 그래프</b><span id="graph-caption">예상 뒤에 공개</span></figcaption>
          <div class="graph-cover" id="graph-cover"><p>최대 넓이를 만드는 가로를 예상해 보세요.</p></div>
          <svg id="graph" viewBox="0 0 420 292" role="img" aria-label="가로 x에 따른 넓이 그래프" hidden></svg>
        </figure>
      </div>
      <div class="interaction no-print">
        <div class="movement">
          <label for="slider">직사각형의 가로 <i>x</i></label>
          <div class="range-row"><input id="slider" type="range" min="0" step="any"><button id="play" type="button" aria-pressed="false">1회 재생</button></div>
        </div>
        <form id="prediction" novalidate>
          <label for="guess">가장 넓을 때의 가로 <i>x</i>를 먼저 예상해 보세요.</label>
          <div class="prediction-row"><input id="guess" type="number" min="0" step="any" required aria-describedby="prediction-status"><button id="reveal" type="submit">그래프 공개</button></div>
          <p id="prediction-status" class="status" role="status"></p>
        </form>
      </div>
      <p class="reading-note">≈는 반올림한 근삿값입니다. 양 끝에서는 직사각형의 넓이가 0입니다.</p>
    </section>`;
  }

  function mount(container, Area, options) {
    const get = id => container.querySelector('#' + id);
    const shape = get('shape');
    const graph = get('graph');
    const slider = get('slider');
    const guess = get('guess');
    const play = get('play');
    const trails = get('trails');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const origin = { x: 65, y: 239 };
    const chart = { x: 66, y: 242, width: 320, height: 193 };
    let { compare, target: showTarget } = options;
    let math, scale, fraction, targetRatio, targetVisible, revealed, frame = null, pointer = null;
    let trailTime = -Infinity;
    let graphKey = '';

    function attrs(element, values) {
      for (const [name, value] of Object.entries(values)) element.setAttribute(name, value);
    }

    function measure(element, value) {
      const reading = Area.measurement(value);
      element.textContent = (reading.approximate ? '≈ ' : '') + reading.text;
      element.dataset.value = value;
    }

    function box(position) {
      const width = math.W * position * scale;
      const height = math.H * (1 - position) * scale;
      return { x: origin.x, y: origin.y - height, width, height };
    }

    function leaveTrail(previous) {
      const now = performance.now();
      if (!options.light || reduceMotion.matches || now - trailTime < 45 || previous === 0 || previous === 1) return;
      trailTime = now;
      const ghost = document.createElementNS(shape.namespaceURI, 'rect');
      attrs(ghost, { ...box(previous), class: 'trail' });
      ghost.addEventListener('animationend', () => ghost.remove(), { once: true });
      trails.append(ghost);
      if (trails.children.length > 18) trails.firstElementChild.remove();
    }

    function drawShape() {
      const right = origin.x + math.W * scale;
      const top = origin.y - math.H * scale;
      const triangle = `M${origin.x} ${top}V${origin.y}H${right}Z`;
      const edge = Math.min(12, math.W * scale / 3, math.H * scale / 3);
      attrs(get('triangle'), { d: triangle });
      attrs(get('tube-halo'), { d: triangle });
      attrs(get('right-angle'), { d: `M${origin.x} ${origin.y - edge}h${edge}v${edge}` });
      attrs(get('label-o'), { x: origin.x - 17, y: origin.y + 17 });
      attrs(get('label-a'), { x: right + 8, y: origin.y + 12 });
      attrs(get('label-b'), { x: origin.x - 16, y: top - 5 });
      attrs(get('shape-w'), { x: (origin.x + right) / 2, y: 277 });
      attrs(get('shape-h'), { x: origin.x - 10, y: (origin.y + top) / 2 + 4 });
      get('shape-w').textContent = `W = ${math.W}`;
      get('shape-h').textContent = `H = ${math.H}`;
      const rect = box(fraction);
      attrs(get('rectangle'), rect);
      attrs(get('rect-glow'), rect);
      if (compare) attrs(get('companion'), box(1 - fraction));
      const cx = rect.x + rect.width;
      const cy = rect.y;
      attrs(get('point-p'), { cx, cy });
      attrs(get('point-handle'), { cx, cy });
      attrs(get('label-p'), { x: cx + 11, y: cy - 8 });
    }

    function drawGraph(area) {
      graph.toggleAttribute('hidden', !revealed);
      get('graph-cover').hidden = revealed;
      get('graph-caption').textContent = revealed ? '가로 x와 넓이 S' : '예상 뒤에 공개';
      if (!revealed) {
        if (graphKey) graph.replaceChildren();
        graphKey = '';
        return;
      }
      const { x, y, width, height } = chart;
      const key = `${math.W}/${math.H}/${targetRatio}/${showTarget}/${targetVisible}`;
      if (key !== graphKey) {
        graphKey = key;
        drawGraphAxes();
      }
      attrs(get('graph-point'), { cx: x + width * fraction, cy: y - height * area / math.max });
    }

    function drawGraphAxes() {
      const { x, y, width, height } = chart;
      const right = x + width;
      const middle = x + width / 2;
      const top = y - height;
      const ticks = [0, 1, 2, 3, 4].map(i => {
        const tick = x + width * i / 4;
        return `<path class="tick" d="M${tick} ${y}v5"/><text class="axis-text" x="${tick}" y="${y + 24}" text-anchor="middle">${Area.fraction(math.W * i, 4)}</text>`;
      }).join('');
      const targetY = y - height * targetRatio;
      const target = showTarget ? `<path id="target-line" class="target-line" d="M${x} ${targetY}H${right}"/><text class="axis-text target-text" x="${right - 2}" y="${targetY - 7}" text-anchor="end">${targetRatio * 100}%</text>` : '';
      const intersections = showTarget && targetVisible ? math.target(targetRatio).solutions.map(({ value }) => {
        const s = x + width * value / math.W;
        return `<path class="target-line target-guide" d="M${s} ${targetY}V${y}"/><circle class="target-dot" cx="${s}" cy="${targetY}" r="4"/>`;
      }).join('') : '';
      graph.innerHTML = `<path class="guides" d="M${x} ${top}H${right} M${x} ${y - height / 2}H${right} M${middle} ${top}V${y}"/>
        <path class="axes" d="M${x} 28V${y}H${right + 10}"/>
        <path class="tick" d="M${x - 5} ${top}h5 M${x - 5} ${y - height / 2}h5"/>
        <text class="axis-text" x="${x - 8}" y="${top + 4}" text-anchor="end">${math.maximum}</text>
        <text class="axis-text" x="${x - 8}" y="${y - height / 2 + 4}" text-anchor="end">${Area.fraction(math.W * math.H, 8)}</text>
        ${ticks}<text x="${x - 7}" y="22">S</text><text x="${right + 13}" y="${y + 4}">x</text>
        ${target}<path id="curve" class="curve" d="M${x} ${y}Q${middle} ${y - 2 * height} ${right} ${y}"/>
        ${intersections}<circle id="graph-point" class="current-point" r="5.5"/>`;
    }

    function draw() {
      const x = slider.valueAsNumber;
      const y = math.y(x);
      const area = math.S(x);
      drawShape();
      drawGraph(area);
      get('measure-w').textContent = math.W;
      get('measure-h').textContent = math.H;
      measure(get('measure-x'), x);
      measure(get('measure-y'), y);
      measure(get('measure-area'), area);
      slider.setAttribute('aria-valuetext', get('measure-x').textContent);
      options.onDraw?.({ math, x, y, area, fraction, targetRatio, revealed });
    }

    function setFraction(next, trace = false) {
      const previous = fraction;
      slider.value = Math.min(1, Math.max(0, next)) * math.W;
      fraction = slider.valueAsNumber / math.W;
      if (trace && fraction !== previous) leaveTrail(previous);
      draw();
    }

    function stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      play.textContent = options.manualMotion && reduceMotion.matches ? '다음 기준 위치' : '1회 재생';
      play.setAttribute('aria-pressed', 'false');
    }

    function reset(scene) {
      stop();
      const { width, height } = scene;
      math = Area.model(width, height);
      scale = Math.min(300 / width, 193 / height);
      targetRatio = scene.targetRatio;
      targetVisible = false;
      revealed = false;
      slider.max = width;
      guess.max = width;
      guess.value = '';
      guess.placeholder = `0~${width}`;
      guess.removeAttribute('aria-invalid');
      get('prediction-status').textContent = '';
      trails.replaceChildren();
      setFraction(scene.fraction);
    }

    function setTarget(ratio, showSolutions = false) {
      targetRatio = ratio;
      targetVisible = showSolutions;
      draw();
    }

    function setView({ compare: comparison, target }) {
      compare = comparison;
      showTarget = target;
      get('companion').toggleAttribute('hidden', !compare);
      draw();
    }

    get('companion').toggleAttribute('hidden', !compare);
    if (options.manualMotion) {
      reduceMotion.addEventListener('change', () => {
        stop();
        trails.replaceChildren();
      });
    }
    slider.addEventListener('input', () => { stop(); setFraction(slider.valueAsNumber / math.W, true); });
    get('prediction').addEventListener('submit', event => {
      event.preventDefault();
      const value = guess.valueAsNumber;
      if (!Number.isFinite(value) || value < 0 || value > math.W) {
        guess.setAttribute('aria-invalid', 'true');
        get('prediction-status').textContent = `0 이상 ${math.W} 이하의 수를 입력해 주세요.`;
        guess.focus();
        return;
      }
      guess.removeAttribute('aria-invalid');
      revealed = true;
      const prediction = String(value).replace('-', '−');
      get('prediction-status').textContent = `내 예상 x = ${prediction}. 점을 움직여 그래프에서 확인해 보세요.`;
      draw();
    });
    play.addEventListener('click', () => {
      if (frame !== null) { stop(); return; }
      if (options.manualMotion && reduceMotion.matches) {
        const next = fraction >= 1 ? 0 : (Math.floor(fraction * 4) + 1) / 4;
        setFraction(next);
        return;
      }
      play.textContent = '재생 정지';
      play.setAttribute('aria-pressed', 'true');
      const start = performance.now();
      setFraction(0);
      function tick(now) {
        const progress = Math.min(1, (now - start) / 4000);
        const next = reduceMotion.matches ? Math.floor(progress * 4) / 4 : progress;
        if (fraction !== next) setFraction(next, true);
        if (progress === 1) stop();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    });

    function drag(event) {
      const transform = shape.getScreenCTM();
      if (!transform) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
      const dx = math.W * scale;
      const dy = math.H * scale;
      const t = ((point.x - origin.x) * dx + (point.y - origin.y + dy) * dy) / (dx * dx + dy * dy);
      setFraction(t, true);
    }

    get('point-handle').addEventListener('pointerdown', event => {
      if (pointer !== null || event.button !== 0) return;
      stop();
      pointer = event.pointerId;
      shape.setPointerCapture(pointer);
      shape.classList.add('dragging');
    });
    shape.addEventListener('pointermove', event => { if (event.pointerId === pointer) drag(event); });
    shape.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      shape.classList.remove('dragging');
    });

    return { reset, setTarget, setView, stop };
  }

  window.AreaStage = { markup, mount };
})();
