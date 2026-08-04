const dataNode = document.querySelector('#examData');
const exam = JSON.parse(dataNode.textContent);
const csrf = document.querySelector('meta[name="csrf-token"]').content;
let currentIndex = 0;
let finishing = false;
const pending = new Map();

const renderMath = (element, source) => {
  element.textContent = source;
  if (!window.katex) return;
  const pattern = /(\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\))/g;
  const fragments = source.split(pattern);
  if (fragments.length === 1) return;
  element.replaceChildren(
    ...fragments.map((fragment) => {
      const display = fragment.startsWith('$$') && fragment.endsWith('$$');
      const inline = fragment.startsWith('\\(') && fragment.endsWith('\\)');
      if (!display && !inline) return document.createTextNode(fragment);
      const wrapper = document.createElement(display ? 'div' : 'span');
      window.katex.render(fragment.slice(2, -2), wrapper, { displayMode: display, throwOnError: false });
      return wrapper;
    })
  );
};

const elements = {
  subject: document.querySelector('#questionSubject'),
  counter: document.querySelector('#questionCounter'),
  prompt: document.querySelector('#questionPrompt'),
  alternatives: document.querySelector('#alternativeList'),
  previous: document.querySelector('#previousQuestion'),
  next: document.querySelector('#nextQuestion'),
  mark: document.querySelector('#markQuestion'),
  map: document.querySelector('#questionMap'),
  panel: document.querySelector('#questionMapPanel'),
  overlay: document.querySelector('#mapOverlay'),
  toggle: document.querySelector('#mapToggle'),
  close: document.querySelector('#mapClose'),
  progress: document.querySelector('#examProgress'),
  answered: document.querySelector('#answeredCount'),
  status: document.querySelector('#saveStatus'),
  timer: document.querySelector('#examTimer'),
  finish: document.querySelector('#finishExam')
};

const request = async (path, body) => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'x-csrf-token': csrf },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error?.message || 'No se pudo completar la operación.');
    error.status = response.status;
    throw error;
  }
  return result;
};

const requestWithRetry = async (path, body, attempts = 3) => {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await request(path, body);
    } catch (error) {
      lastError = error;
      if ((error.status && error.status < 500) || attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 350 * 2 ** (attempt - 1)));
    }
  }
  throw lastError;
};

const mapClass = (question, index) => {
  const base = 'relative grid h-10 w-10 place-items-center rounded-xl border text-xs font-bold transition';
  const answer = question.answer ? ' border-galeno-600 bg-galeno-600 text-white' : ' border-line bg-white text-ink';
  const active = index === currentIndex ? ' ring-2 ring-gold-500 ring-offset-2' : '';
  return base + answer + active;
};

const renderMap = () => {
  elements.map.innerHTML = '';
  exam.questions.forEach((question, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = mapClass(question, index);
    button.setAttribute('aria-label', `Ir a pregunta ${index + 1}${question.answer ? ', respondida' : ', pendiente'}${question.marked ? ', marcada' : ''}`);
    button.textContent = String(index + 1);
    if (question.marked) {
      const marker = document.createElement('span');
      marker.className = 'absolute -right-1 -top-1 h-3 w-3 rounded-sm bg-gold-500 ring-2 ring-white';
      marker.setAttribute('aria-hidden', 'true');
      button.append(marker);
    }
    button.addEventListener('click', () => {
      currentIndex = index;
      render();
      closeMap();
    });
    elements.map.append(button);
  });
  const answered = exam.questions.filter((question) => question.answer).length;
  elements.answered.textContent = String(answered);
  elements.progress.style.width = `${(answered / exam.questions.length) * 100}%`;
};

const render = () => {
  const question = exam.questions[currentIndex];
  elements.subject.textContent = question.subject;
  elements.counter.textContent = `Pregunta ${currentIndex + 1} de ${exam.questions.length}`;
  renderMath(elements.prompt, question.prompt);
  elements.alternatives.innerHTML = '';
  question.alternatives.forEach((alternative) => {
    const label = document.createElement('label');
    label.className =
      'group flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-line p-4 transition hover:border-galeno-500 hover:bg-galeno-100/40 has-[:checked]:border-galeno-600 has-[:checked]:bg-galeno-100';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = `question-${question.id}`;
    input.value = alternative.publicId;
    input.checked = question.answer === alternative.publicId;
    input.className = 'h-5 w-5 shrink-0 accent-galeno-700';
    input.addEventListener('change', () => saveAnswer(question, alternative.publicId));
    const letter = document.createElement('span');
    letter.className =
      'grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-secondary text-sm font-bold group-has-[:checked]:bg-galeno-700 group-has-[:checked]:text-white';
    letter.textContent = alternative.letter;
    const text = document.createElement('span');
    text.className = 'text-sm leading-relaxed md:text-base';
    renderMath(text, alternative.text);
    label.append(input, letter, text);
    elements.alternatives.append(label);
  });
  elements.previous.disabled = currentIndex === 0;
  elements.next.textContent = currentIndex === exam.questions.length - 1 ? 'Revisar mapa' : 'Siguiente';
  elements.mark.classList.toggle('border-gold-500', question.marked);
  elements.mark.classList.toggle('bg-gold-100', question.marked);
  renderMap();
  window.lucide?.createIcons();
};

const saveAnswer = async (question, alternativePublicId) => {
  question.answer = alternativePublicId;
  question.sequence += 1;
  const sequence = question.sequence;
  elements.status.textContent = 'Guardando respuesta…';
  elements.status.className = 'mt-0.5 text-xs text-amber-700';
  renderMap();
  const operation = requestWithRetry(`/alumno/intentos/${exam.publicId}/respuestas`, {
    questionId: question.id,
    alternativePublicId,
    sequence
  });
  pending.set(question.id, operation);
  try {
    await operation;
    if (pending.get(question.id) === operation) pending.delete(question.id);
    elements.status.textContent = pending.size ? 'Guardando respuestas…' : 'Todas las respuestas guardadas';
    elements.status.className = 'mt-0.5 text-xs text-green-700';
  } catch (error) {
    elements.status.textContent = 'Error al guardar. Selecciona nuevamente o revisa tu conexión.';
    elements.status.className = 'mt-0.5 text-xs text-red-700';
    window.Swal?.fire({ icon: 'error', title: 'No pudimos guardar', text: error.message, confirmButtonColor: '#081E3A' });
  }
};

const closeMap = () => {
  elements.panel.classList.add('translate-x-full');
  elements.overlay.classList.add('hidden');
};
elements.toggle.addEventListener('click', () => {
  elements.panel.classList.remove('translate-x-full');
  elements.overlay.classList.remove('hidden');
});
elements.close.addEventListener('click', closeMap);
elements.overlay.addEventListener('click', closeMap);
elements.previous.addEventListener('click', () => {
  if (currentIndex > 0) {
    currentIndex -= 1;
    render();
  }
});
elements.next.addEventListener('click', () => {
  if (currentIndex < exam.questions.length - 1) {
    currentIndex += 1;
    render();
  } else {
    elements.panel.classList.remove('translate-x-full');
    elements.overlay.classList.remove('hidden');
  }
});
elements.mark.addEventListener('click', async () => {
  const question = exam.questions[currentIndex];
  question.marked = !question.marked;
  render();
  try {
    await request(`/alumno/intentos/${exam.publicId}/marcar`, {
      questionId: question.id,
      marked: question.marked
    });
  } catch (error) {
    question.marked = !question.marked;
    render();
    window.Swal?.fire({ icon: 'error', title: 'No se pudo marcar', text: error.message });
  }
});

const finish = async (reason = 'manual') => {
  if (finishing) return;
  if (reason === 'manual') {
    const unanswered = exam.questions.filter((question) => !question.answer).length;
    const confirmation = await window.Swal.fire({
      icon: 'question',
      title: '¿Finalizar simulacro?',
      text: unanswered ? `Tienes ${unanswered} pregunta(s) sin responder.` : 'Has respondido todas las preguntas.',
      showCancelButton: true,
      confirmButtonText: 'Sí, finalizar',
      cancelButtonText: 'Seguir revisando',
      confirmButtonColor: '#081E3A'
    });
    if (!confirmation.isConfirmed) return;
  }
  finishing = true;
  elements.finish.disabled = true;
  elements.finish.textContent = 'Finalizando…';
  await Promise.allSettled([...pending.values()]);
  try {
    const result = await request(`/alumno/intentos/${exam.publicId}/finalizar`, { reason });
    window.location.assign(result.redirect);
  } catch (error) {
    finishing = false;
    elements.finish.disabled = false;
    elements.finish.textContent = 'Finalizar simulacro';
    window.Swal?.fire({ icon: 'error', title: 'No pudimos finalizar', text: error.message });
  }
};
elements.finish.addEventListener('click', () => finish());

const tick = () => {
  const remaining = Math.max(0, new Date(exam.deadline).getTime() - Date.now());
  const seconds = Math.floor(remaining / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  elements.timer.querySelector('span').textContent = [hours, minutes, rest]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  elements.timer.classList.toggle('!bg-amber-600', seconds <= 20 * 60 && seconds > 10 * 60);
  elements.timer.classList.toggle('!bg-red-700', seconds <= 10 * 60);
  elements.timer.classList.toggle('animate-pulse', seconds <= 5 * 60);
  if (remaining === 0) finish('timeout');
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMap();
});
window.addEventListener('beforeunload', (event) => {
  if (pending.size && !finishing) {
    event.preventDefault();
    event.returnValue = '';
  }
});
render();
tick();
setInterval(tick, 1000);
