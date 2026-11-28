(() => {
    'use strict';

    const $ = (selector, root = document) => root.querySelector(selector);
    const priorities = [
        { title: 'Proteger a la población', detail: 'Pondera primero el costo humano y quién queda expuesto si el Consejo no actúa.', cue: 'Tu mandato: mirar primero a las personas afectadas.' },
        { title: 'Evitar una escalada', detail: 'Pondera el riesgo de ampliar el conflicto y los efectos a largo plazo.', cue: 'Tu mandato: medir el riesgo de una escalada.' },
        { title: 'Construir una salida común', detail: 'Busca qué concesiones acercarían posiciones sin ocultar los desacuerdos.', cue: 'Tu mandato: buscar espacio para el consenso.' }
    ];
    const reflections = [
        ['humanidad', 'Protección humana', 'Tu lectura pone el costo humano en primer plano. En una negociación, la siguiente pregunta sería: ¿qué mecanismo concreto protege a quienes están en riesgo?'],
        ['estabilidad', 'Estabilidad', 'Tu lectura prioriza contener consecuencias. La pregunta de seguimiento: ¿cómo evitar que la cautela se convierta en inacción?'],
        ['consenso', 'Consenso', 'Tu lectura busca una salida compartida. El reto es distinguir un acuerdo útil de uno que solo pospone la decisión.']
    ];
    let priority = priorities[0];
    let opening = false;
    let allowStart = false;
    let consent;
    let lastRound = '';
    let previousFocus;

    // Explicit, opt-in public display: the existing game only writes a profile after a game is completed.
    function installConsent() {
        const slot = $('.experience-consent-slot');
        if (!slot || $('#public-register-consent')) return;
        const label = document.createElement('label');
        label.className = 'consent-card';
        label.htmlFor = 'public-register-consent';
        consent = document.createElement('input');
        consent.type = 'checkbox';
        consent.id = 'public-register-consent';
        consent.required = true;
        const copy = document.createElement('span');
        copy.textContent = 'Acepto que mi nombre clave, delegación y puntuación se guarden y aparezcan públicamente en el registro de participantes. Usaré un seudónimo, no mi nombre real.';
        label.append(consent, copy);
        slot.appendChild(label);
        const status = document.createElement('p');
        status.className = 'consent-status';
        status.setAttribute('aria-live', 'polite');
        slot.appendChild(status);
    }

    const root = $('#mission-modal-root');
    const modal = document.createElement('div');
    modal.className = 'mission-backdrop';
    modal.hidden = true;
    modal.innerHTML = `<section class="mission-dialog" role="dialog" aria-modal="true" aria-labelledby="briefing-title" aria-describedby="briefing-description"><button type="button" class="mission-close" aria-label="Cerrar briefing">×</button><div class="mission-kicker">Canal seguro · sala de crisis</div><h2 id="briefing-title">La sesión está por comenzar</h2><p id="briefing-description">Tienes un asiento, información incompleta y una decisión que quedará en el acta. Define tu prioridad de misión; podrás cambiar de opinión en cualquier momento.</p><div class="mission-transmission" aria-live="polite"></div><h3 class="priority-heading">Elige tu prioridad de análisis</h3><div class="mission-options" role="group" aria-label="Prioridad de análisis"></div><button type="button" class="btn-primary mission-enter">Entrar en la sala →</button><p class="simulation-note">La prioridad sirve para orientar tu reflexión; no altera los hechos históricos ni determina la puntuación.</p></section>`;
    root.appendChild(modal);

    const optionGroup = $('.mission-options', modal);
    priorities.forEach((item, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mission-option';
        button.setAttribute('aria-pressed', String(index === 0));
        const title = document.createElement('strong');
        title.textContent = item.title;
        const detail = document.createElement('span');
        detail.textContent = item.detail;
        button.append(title, detail);
        button.addEventListener('click', () => setPriority(item));
        optionGroup.appendChild(button);
    });

    function setPriority(item) {
        priority = item;
        optionGroup.querySelectorAll('.mission-option').forEach(button => {
            button.setAttribute('aria-pressed', String($('strong', button).textContent === item.title));
        });
        const agent = ($('#agent-name')?.value || 'Agente').trim() || 'Agente';
        const country = ($('#country-search')?.value || 'tu delegación').trim() || 'tu delegación';
        $('.mission-transmission', modal).textContent = `MENSAJE PARA ${agent.toUpperCase()} · ${country.toUpperCase()} // ${item.cue}`;
    }

    function openBriefing() {
        previousFocus = document.activeElement;
        setPriority(priority);
        modal.hidden = false;
        $('.mission-close', modal).focus();
    }
    function closeBriefing() {
        modal.hidden = true;
        if (previousFocus?.focus) previousFocus.focus();
    }

    // The existing game start handler is retained; the briefing confirms the launch before it runs.
    const startButton = $('#btn-start');
    if (startButton) startButton.addEventListener('click', event => {
        if (allowStart) { allowStart = false; return; }
        event.preventDefault();
        event.stopImmediatePropagation();
        if (startButton.disabled) return;
        const status = $('.consent-status');
        if (!consent?.checked) {
            if (status) status.textContent = 'Para iniciar, acepta explícitamente el registro público o revisa el aviso de privacidad.';
            consent?.focus();
            return;
        }
        if (status) status.textContent = '';
        opening = true;
        openBriefing();
    }, true);

    $('.mission-close', modal).addEventListener('click', closeBriefing);
    modal.addEventListener('click', event => { if (event.target === modal) closeBriefing(); });
    modal.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeBriefing();
        if (event.key !== 'Tab') return;
        const focusable = [...modal.querySelectorAll('button:not([disabled])')];
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    $('.mission-enter', modal).addEventListener('click', () => {
        if (!opening || !consent?.checked) return;
        opening = false;
        closeBriefing();
        allowStart = true;
        startButton.click();
        window.setTimeout(() => { installMissionConsole(); updateMissionConsole(); }, 30);
    });

    function installMissionConsole() {
        const panel = $('#screen-round .glass-panel');
        if (!panel || $('.mission-console', panel)) return;
        const consolePanel = document.createElement('aside');
        consolePanel.className = 'mission-console';
        consolePanel.setAttribute('aria-label', 'Prioridad activa y herramientas de análisis');
        consolePanel.innerHTML = `<div class="mission-console-top"><span class="mission-kicker">Briefing de delegación</span><span class="mission-radio">CANAL SEGURO</span></div><h3 class="active-priority"></h3><p class="active-cue"></p><button type="button" class="intel-button" aria-expanded="false">Abrir preguntas de análisis ＋</button><div class="intel-prompts" hidden></div>`;
        panel.insertBefore(consolePanel, $('.arguments', panel));
        const intelButton = $('.intel-button', consolePanel);
        const prompts = $('.intel-prompts', consolePanel);
        intelButton.addEventListener('click', () => {
            const open = intelButton.getAttribute('aria-expanded') === 'true';
            intelButton.setAttribute('aria-expanded', String(!open));
            prompts.hidden = open;
            intelButton.textContent = open ? 'Abrir preguntas de análisis ＋' : 'Cerrar preguntas de análisis −';
            if (!open) {
                prompts.replaceChildren();
                [['¿Qué beneficio promete la opción a favor?', $('#arg-pro')?.textContent], ['¿Qué riesgo destaca la postura contraria?', $('#arg-con')?.textContent], ['¿Qué información te falta para decidir?','Anota una pregunta que llevarías a la mesa.']].forEach(([question, answer]) => {
                    const item = document.createElement('p');
                    const strong = document.createElement('strong');
                    strong.textContent = question + ' ';
                    item.append(strong, document.createTextNode(answer || 'Consulta el informe de esta resolución.'));
                    prompts.appendChild(item);
                });
            }
        });
    }

    function updateMissionConsole() {
        if (!$('#screen-round')?.classList.contains('active')) return;
        installMissionConsole();
        const counter = $('#round-counter')?.textContent || '';
        if (counter === lastRound) return;
        lastRound = counter;
        const panel = $('.mission-console');
        if (!panel) return;
        $('.active-priority', panel).textContent = priority.title;
        $('.active-cue', panel).textContent = `${counter} · ${priority.cue}`;
        $('.intel-prompts', panel).hidden = true;
        $('.intel-button', panel).setAttribute('aria-expanded', 'false');
        $('.intel-button', panel).textContent = 'Abrir preguntas de análisis ＋';
    }

    document.querySelectorAll('.btn-vote').forEach(button => button.addEventListener('click', () => {
        window.setTimeout(() => {
            if (!button.disabled || $('.mission-after-action', $('#reveal'))) return;
            const reveal = $('#reveal');
            const record = document.createElement('div');
            record.className = 'mission-after-action';
            const heading = document.createElement('strong');
            heading.textContent = 'REGISTRO DE SESIÓN';
            const prompt = document.createElement('p');
            prompt.textContent = `${priority.cue} Antes de continuar: ¿qué dato podría haberte hecho cambiar el voto?`;
            record.append(heading, prompt);
            reveal.insertBefore(record, $('#btn-next', reveal));
        }, 0);
    }));

    function installReflection() {
        const group = $('.reflection-options');
        if (!group || group.dataset.ready) return;
        group.dataset.ready = 'true';
        reflections.forEach(([key, label, text]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('aria-pressed', 'false');
            button.addEventListener('click', () => {
                group.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
                $('.reflection-response').textContent = text;
            });
            group.appendChild(button);
        });
    }

    // Public participant table replaces the old anonymous top-score list.
    // Query only fields already used by the existing game; all values are inserted as text.
    window.fetchLeaderboard = async function fetchLeaderboard() {
        const body = $('#leaderboard-list');
        if (!body) return;
        const statusRow = message => {
            const row = document.createElement('tr');
            const cell = document.createElement('td');
            cell.colSpan = 4;
            cell.className = 'table-status';
            cell.textContent = message;
            row.appendChild(cell);
            body.replaceChildren(row);
        };
        if (!window.supabaseClient) { statusRow('El registro no está disponible en este momento.'); return; }
        statusRow('Sincronizando el registro de delegaciones…');
        try {
            const { data, error } = await window.supabaseClient
                .from('game_sessions')
                .select('rebel_points, profiles ( agent_name, country )')
                .order('rebel_points', { ascending: false })
                .limit(25);
            if (error) throw error;
            if (!data?.length) { statusRow('Aún no hay partidas registradas. ¡Puedes ser la primera delegación!'); return; }
            const rows = data.map((entry, index) => {
                const row = document.createElement('tr');
                const rank = document.createElement('td'); rank.textContent = String(index + 1);
                const agent = document.createElement('th'); agent.scope = 'row'; agent.textContent = entry.profiles?.agent_name || 'Agente';
                const country = document.createElement('td'); country.textContent = entry.profiles?.country || '—';
                const score = document.createElement('td'); score.textContent = `${Number(entry.rebel_points) || 0} pts`;
                row.append(rank, agent, country, score);
                return row;
            });
            body.replaceChildren(...rows);
        } catch (error) {
            console.error('No se pudo cargar el registro de participantes:', error);
            statusRow('No se pudo cargar el registro. Inténtalo más tarde.');
        }
    };

    const observer = new MutationObserver(() => {
        updateMissionConsole();
        if ($('#screen-result')?.classList.contains('active')) installReflection();
    });
    const app = $('#app');
    if (app) observer.observe(app, { attributes: true, subtree: true, attributeFilter: ['class'] });
    ['#agent-name', '#country-search'].forEach(selector => $(selector)?.addEventListener('input', () => setPriority(priority)));
    installConsent();
})();
