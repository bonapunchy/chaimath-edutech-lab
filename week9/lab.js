(function () {
  'use strict';

  const titles = ['예상', '두 개의 빛', '방의 크기', '목표의 빛', '기록의 방'];
  const get = id => document.getElementById(id);
  const body = document.body;
  const work = get('level-work');
  const stage = get('stage');
  const controls = get('level-controls');
  const heading = get('room-heading');
  const rail = get('room-rail');
  const progress = get('room-progress');
  const previous = get('prev-room');
  const next = get('next-room');
  const wall = get('wall-label');
  const projection = get('projection-toggle');
  let room = 1;

  const roomSections = [[], ['.observation'], ['.scale-note', '.explanation'], ['.challenge', '.teacher'], ['.notebook']];
  const panels = roomSections.map((selectors, index) => {
    const panel = get(`room-${index + 1}`);
    panel.prepend(...selectors.map(selector => work.querySelector(selector)));
    return panel;
  });
  body.append(get('file-dialog'));
  stage.querySelector('.visuals').after(wall);

  const roomButtons = titles.map((title, index) => {
    const number = index + 1;
    const railButton = document.createElement('button');
    const dotButton = document.createElement('button');
    const indexLabel = document.createElement('span');
    const roomTitle = document.createElement('span');
    indexLabel.textContent = `방 ${number}`;
    roomTitle.textContent = title;
    railButton.append(indexLabel, roomTitle);
    dotButton.setAttribute('aria-label', `방 ${number} · ${title}`);
    for (const button of [railButton, dotButton]) {
      button.type = 'button';
      button.setAttribute('aria-controls', `room-${number}`);
      button.addEventListener('click', () => showRoom(number, true));
    }
    rail.append(railButton);
    progress.append(dotButton);
    return [railButton, dotButton];
  });

  function showRoom(number, focus = false) {
    room = number;
    body.dataset.room = room;
    heading.textContent = `방 ${room} · ${titles[room - 1]}`;
    panels.forEach((panel, index) => { panel.hidden = index + 1 !== room; });
    roomButtons.forEach((buttons, index) => {
      for (const button of buttons) {
        if (index + 1 === room) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      }
    });
    controls.hidden = room !== 3 && room !== 4;
    for (const label of controls.children) label.hidden = (label.htmlFor === 'target-ratio' ? 4 : 3) !== room;
    wall.hidden = room !== 4;
    previous.disabled = room === 1;
    next.disabled = room === titles.length;
    get('room-position').textContent = `${room} / ${titles.length}`;
    document.dispatchEvent(new CustomEvent('area-room', { detail: room }));
    if (focus) {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    }
  }

  function setProjection(active) {
    body.classList.toggle('presenting', active);
    projection.setAttribute('aria-pressed', String(active));
    projection.textContent = active ? '수업 화면 나가기' : '수업 화면';
    if (active) {
      document.dispatchEvent(new Event('area-project'));
      window.scrollTo(0, 0);
    }
    projection.focus({ preventScroll: true });
  }

  previous.addEventListener('click', () => showRoom(room - 1, true));
  next.addEventListener('click', () => showRoom(room + 1, true));
  get('review-jump').addEventListener('click', () => {
    showRoom(4);
    get('review').focus();
  });
  projection.addEventListener('click', () => setProjection(!body.classList.contains('presenting')));
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey || get('file-dialog').open) return;
    const active = body.classList.contains('presenting');
    const editing = event.target instanceof Element && (event.target.matches('input, textarea, select') || event.target.isContentEditable);
    if (event.key === 'Escape' && active) setProjection(false);
    else if (event.key.toLowerCase() === 'p' && !editing) setProjection(!active);
  });

  showRoom(1);
})();
