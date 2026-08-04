document.addEventListener('DOMContentLoaded', () => {
  window.lucide?.createIcons();

  const passwordToggle = document.querySelector('[data-password-toggle]');
  const passwordInput = passwordToggle
    ? document.getElementById(passwordToggle.dataset.passwordToggle)
    : null;
  passwordToggle?.addEventListener('click', () => {
    if (!passwordInput) return;
    const visible = passwordInput.type === 'text';
    passwordInput.type = visible ? 'password' : 'text';
    passwordToggle.textContent = visible ? 'Mostrar' : 'Ocultar';
    passwordToggle.setAttribute('aria-pressed', String(!visible));
    passwordToggle.setAttribute('aria-label', visible ? 'Mostrar clave' : 'Ocultar clave');
    passwordInput.focus();
  });

  const loginForm = document.querySelector('[data-login-form]');
  loginForm?.addEventListener('submit', () => {
    const submit = loginForm.querySelector('button[type="submit"]');
    const label = submit?.querySelector('[data-submit-label]');
    if (submit) {
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
    }
    if (label) label.textContent = 'Verificando acceso…';
  });

  const renderMath = (element) => {
    if (!element || !window.katex) return;
    const source = element.textContent;
    const pattern = /(\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\))/g;
    const fragments = source.split(pattern);
    if (fragments.length === 1) return;
    element.replaceChildren(
      ...fragments.map((fragment) => {
        const display = fragment.startsWith('$$') && fragment.endsWith('$$');
        const inline = fragment.startsWith('\\(') && fragment.endsWith('\\)');
        if (!display && !inline) return document.createTextNode(fragment);
        const expression = display ? fragment.slice(2, -2) : fragment.slice(2, -2);
        const wrapper = document.createElement(display ? 'div' : 'span');
        try {
          window.katex.render(expression, wrapper, { displayMode: display, throwOnError: false });
        } catch {
          wrapper.textContent = fragment;
        }
        return wrapper;
      })
    );
  };
  document.querySelectorAll('[data-katex]').forEach(renderMath);

  const sidebar = document.querySelector('#sidebar');
  const overlay = document.querySelector('#sidebarOverlay');
  const toggle = document.querySelector('#sidebarToggle');
  const sidebarClose = document.querySelector('#sidebarClose');
  const closeSidebar = () => {
    sidebar?.classList.add('-translate-x-full');
    overlay?.classList.add('hidden');
    toggle?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('overflow-hidden');
  };
  toggle?.addEventListener('click', () => {
    sidebar?.classList.toggle('-translate-x-full');
    overlay?.classList.toggle('hidden');
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('overflow-hidden', open);
  });
  sidebarClose?.addEventListener('click', () => {
    closeSidebar();
    toggle?.focus();
  });
  overlay?.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSidebar();
  });

  document.querySelectorAll('[data-info]').forEach((element) => {
    element.addEventListener('click', () =>
      window.Swal?.fire({
        icon: 'info',
        title: 'Información',
        text: element.dataset.info,
        confirmButtonColor: '#081E3A'
      })
    );
  });

  const grade = document.querySelector('#gradoId');
  const section = document.querySelector('#seccionId');
  const filterSections = () => {
    if (!grade || !section) return;
    [...section.options].forEach((option) => {
      if (!option.value) return;
      option.hidden = option.dataset.gradeId !== grade.value;
      option.disabled = option.hidden;
    });
    if (section.selectedOptions[0]?.disabled) section.value = '';
  };
  grade?.addEventListener('change', filterSections);
  filterSections();

  const subject = document.querySelector('#asignaturaId');
  const topic = document.querySelector('#temaId');
  const subtopic = document.querySelector('#subtemaId');
  const filterQuestionCatalogs = () => {
    if (subject && topic) {
      [...topic.options].forEach((option) => {
        option.hidden = option.dataset.subjectId !== subject.value;
        option.disabled = option.hidden;
      });
      if (topic.selectedOptions[0]?.disabled) topic.value = [...topic.options].find((option) => !option.disabled)?.value || '';
    }
    if (topic && subtopic) {
      [...subtopic.options].forEach((option) => {
        if (!option.value) return;
        option.hidden = option.dataset.topicId !== topic.value;
        option.disabled = option.hidden;
      });
      if (subtopic.selectedOptions[0]?.disabled) subtopic.value = '';
    }
  };
  subject?.addEventListener('change', filterQuestionCatalogs);
  topic?.addEventListener('change', filterQuestionCatalogs);
  filterQuestionCatalogs();

  const assignmentScope = document.querySelector('#assignmentScope');
  const assignmentTarget = document.querySelector('#assignmentTarget');
  const assignmentTargetContainer = document.querySelector('#assignmentTargetContainer');
  const assignmentStudents = document.querySelector('#studentPublicIds');
  const assignmentStudentsContainer = document.querySelector('#assignmentStudentsContainer');
  const updateAssignmentControls = () => {
    if (!assignmentScope) return;
    const scope = assignmentScope.value;
    const usesTarget = ['grado', 'seccion', 'grupo'].includes(scope);
    const usesStudents = scope === 'seleccionados';
    assignmentTargetContainer?.classList.toggle('hidden', !usesTarget);
    assignmentStudentsContainer?.classList.toggle('hidden', !usesStudents);
    if (assignmentTarget) {
      assignmentTarget.required = usesTarget;
      assignmentTarget.disabled = !usesTarget;
      [...assignmentTarget.options].forEach((option) => {
        if (!option.value) return;
        option.hidden = option.dataset.scope !== scope;
        option.disabled = !usesTarget || option.hidden;
      });
      if (usesTarget && assignmentTarget.selectedOptions[0]?.disabled) assignmentTarget.value = '';
    }
    if (assignmentStudents) {
      assignmentStudents.required = usesStudents;
      assignmentStudents.disabled = !usesStudents;
    }
  };
  assignmentScope?.addEventListener('change', updateAssignmentControls);
  updateAssignmentControls();

  const selectionModes = [...document.querySelectorAll('input[name="selectionMode"]')];
  const manualQuestionSelection = document.querySelector('#manualQuestionSelection');
  const questionPublicIds = document.querySelector('#questionPublicIds');
  const updateQuestionSelection = () => {
    const manual = selectionModes.find((input) => input.checked)?.value === 'manual';
    manualQuestionSelection?.classList.toggle('hidden', !manual);
    if (questionPublicIds) {
      questionPublicIds.disabled = !manual;
      questionPublicIds.required = manual;
    }
  };
  selectionModes.forEach((input) => input.addEventListener('change', updateQuestionSelection));
  updateQuestionSelection();

  document.querySelectorAll('form[data-unsaved-form]').forEach((form) => {
    let dirty = false;
    let submitted = false;
    form.addEventListener('input', () => {
      dirty = true;
    });
    form.addEventListener('submit', () => {
      submitted = true;
      const button = form.querySelector('button[type="submit"]:focus') || form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
      }
    });
    window.addEventListener('beforeunload', (event) => {
      if (dirty && !submitted) {
        event.preventDefault();
        event.returnValue = '';
      }
    });
  });

  const chart = document.querySelector('#performanceChart');
  const chartData = document.querySelector('#dashboardChartData');
  if (chart && chartData && window.Chart) {
    const levels = JSON.parse(chartData.textContent);
    new window.Chart(chart, {
      type: 'bar',
      data: {
        labels: ['Crítico', 'En riesgo', 'Regular', 'Bueno', 'Destacado'],
        datasets: [
          {
            label: 'Distribución estimada',
            data: [
              levels.critico || 0,
              levels.en_riesgo || 0,
              levels.regular || 0,
              levels.bueno || 0,
              levels.destacado || 0
            ],
            backgroundColor: ['#B91C1C', '#B45309', '#0E6BA8', '#00A6D6', '#15803D'],
            borderRadius: 8
          }
        ]
      },
      options: {
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, grid: { color: '#EEF3F8' } }, x: { grid: { display: false } } }
      }
    });
  }

  const wizard = document.querySelector('[data-wizard]');
  if (wizard) {
    let step = 0;
    const steps = [...wizard.querySelectorAll('[data-step]')];
    const indicators = [...wizard.querySelectorAll('[data-step-indicator]')];
    const previous = wizard.querySelector('[data-wizard-previous]');
    const next = wizard.querySelector('[data-wizard-next]');
    const submit = wizard.querySelector('[data-wizard-submit]');
    const showStep = () => {
      steps.forEach((item, index) => item.classList.toggle('hidden', index !== step));
      indicators.forEach((item, index) => {
        item.classList.toggle('bg-galeno-100', index === step);
        item.classList.toggle('font-bold', index === step);
        item.classList.toggle('text-galeno-800', index === step);
      });
      previous.classList.toggle('invisible', step === 0);
      next.classList.toggle('hidden', step === steps.length - 1);
      submit.classList.toggle('hidden', step !== steps.length - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    next.addEventListener('click', () => {
      const visible = steps[step];
      const required = [...visible.querySelectorAll('[required]')];
      const invalid = required.find((field) => !field.checkValidity());
      if (invalid) {
        invalid.reportValidity();
        return;
      }
      step = Math.min(steps.length - 1, step + 1);
      showStep();
    });
    previous.addEventListener('click', () => {
      step = Math.max(0, step - 1);
      showStep();
    });
  }
});
