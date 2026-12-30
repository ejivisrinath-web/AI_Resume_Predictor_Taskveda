/**
 * AI Resume Predictor - Frontend
 * Handles 3D visualization, file parsing, analysis requests, and results rendering.
 */
(() => {
  'use strict';

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const resumeDropzone = $('resumeDropzone');
  const resumeFile = $('resumeFile');
  const resumeText = $('resumeText');
  const resumeFileBadge = $('resumeFileBadge');
  const resumeCount = $('resumeCount');
  const clearResumeBtn = $('clearResumeBtn');

  const jdDropzone = $('jdDropzone');
  const jdFile = $('jdFile');
  const jdText = $('jdText');
  const jdFileBadge = $('jdFileBadge');
  const jdCount = $('jdCount');
  const clearJdBtn = $('clearJdBtn');

  const demoToggle = $('demoToggle');
  const analyzeBtn = $('analyzeBtn');
  const resetBtn = $('resetBtn');
  const errorBox = $('errorBox');
  const resultsSection = $('results');

  // ---------- State ----------
  let isAnalyzing = false;

  // ---------- Utilities ----------
  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.toggle('show', !!msg);
    if (msg) errorBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function clearError() { showError(''); }

  function setCount(textarea, counter) {
    const n = (textarea.value || '').length;
    counter.textContent = n.toLocaleString() + ' character' + (n === 1 ? '' : 's');
  }

  function setBadge(badge, name) {
    if (name) {
      badge.textContent = '📄 ' + name;
      badge.classList.add('show');
    } else {
      badge.textContent = '';
      badge.classList.remove('show');
    }
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsArrayBuffer(file);
    });
  }
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsText(file);
    });
  }

  function cleanExtractedText(text) {
    return String(text || '')
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/ \n/g, '\n')
      .trim();
  }

  // ---------- File parsing ----------
  async function extractTextFromPDF(arrayBuffer) {
    if (!window.pdfjsLib) throw new Error('PDF parser is not available. Please paste the resume text instead.');
    const pdfjsLib = window.pdfjsLib;
    if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = '';
    const maxPages = Math.min(pdf.numPages, 30);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map(item => item.str);
      fullText += strings.join(' ') + '\n';
    }
    return cleanExtractedText(fullText);
  }

  async function extractTextFromDocx(arrayBuffer) {
    if (!window.mammoth) throw new Error('DOCX parser is not available. Please paste the resume text instead.');
    const result = await window.mammoth.extractRawText({ arrayBuffer });
    return cleanExtractedText(result.value || '');
  }

  async function extractTextFromFile(file) {
    const name = (file.name || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : '';
    if (ext === 'pdf') {
      const buf = await readFileAsArrayBuffer(file);
      return await extractTextFromPDF(buf);
    }
    if (ext === 'docx') {
      const buf = await readFileAsArrayBuffer(file);
      return await extractTextFromDocx(buf);
    }
    // txt, md, or fallback
    return cleanExtractedText(await readFileAsText(file));
  }

  async function handleFile(file, targetTextarea, badge, label) {
    if (!file) return;
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      showError(label + ' file is too large. Please upload a file under 5 MB.');
      return;
    }
    clearError();
    setBadge(badge, file.name + ' (extracting...)');
    try {
      const text = await extractTextFromFile(file);
      if (!text || text.trim().length < 10) {
        setBadge(badge, file.name);
        showError('Could not extract enough text from "' + file.name + '". Please paste the text manually.');
        return;
      }
      targetTextarea.value = text;
      setCount(targetTextarea, targetTextarea === resumeText ? resumeCount : jdCount);
      setBadge(badge, file.name);
    } catch (err) {
      console.error(err);
      setBadge(badge, file.name);
      showError('Could not read "' + file.name + '": ' + (err.message || 'Unknown error') + '. Please paste the text manually.');
    }
  }

  // ---------- Wire up dropzones ----------
  function setupDropzone(dropzone, input, textarea, badge, label) {
    dropzone.addEventListener('click', (e) => {
      if (e.target.closest('input')) return;
      input.click();
    });
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      handleFile(file, textarea, badge, label);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(evt => {
      dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(evt => {
      dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); });
    });
    dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFile(file, textarea, badge, label);
    });
  }

  setupDropzone(resumeDropzone, resumeFile, resumeText, resumeFileBadge, 'Resume');
  setupDropzone(jdDropzone, jdFile, jdText, jdFileBadge, 'Job description');

  // ---------- Textarea counters & clear ----------
  resumeText.addEventListener('input', () => setCount(resumeText, resumeCount));
  jdText.addEventListener('input', () => setCount(jdText, jdCount));
  clearResumeBtn.addEventListener('click', () => { resumeText.value = ''; setBadge(resumeFileBadge, ''); setCount(resumeText, resumeCount); });
  clearJdBtn.addEventListener('click', () => { jdText.value = ''; setBadge(jdFileBadge, ''); setCount(jdText, jdCount); });

  // ---------- Demo data ----------
  const DEMO_RESUME = `ALEX MORGAN
Software Engineer | alex.morgan@email.com | (555) 210-8899 | linkedin.com/in/alexmorgan | github.com/alexmorgan

PROFESSIONAL SUMMARY
Results-driven Software Engineer with 3+ years of experience building responsive web applications and REST APIs. Skilled in JavaScript, React, Node.js, and SQL with a strong focus on clean code, performance, and user experience.

SKILLS
Programming: JavaScript, TypeScript, Python, HTML, CSS, SQL
Frameworks: React, Node.js, Express, Bootstrap
Databases: MySQL, MongoDB
Tools: Git, GitHub, Docker, Jira, Postman, VS Code
Concepts: REST APIs, Responsive Design, Agile/Scrum, Unit Testing, OOP, Data Structures

PROFESSIONAL EXPERIENCE
Software Engineer — BrightWave Solutions, Austin, TX
June 2022 – Present
- Developed and maintained 8+ responsive web features using React and JavaScript, improving user engagement by 20%.
- Built RESTful APIs with Node.js and Express, reducing average API response time by 25%.
- Designed and optimized MySQL queries and schemas for core product modules.
- Collaborated in an Agile/Scrum team of 6 engineers using Git, GitHub, and Jira.
- Wrote unit tests and participated in code reviews to maintain high code quality.

Junior Web Developer — PixelCraft Studio, Remote
Jan 2021 – May 2022
- Built responsive landing pages using HTML, CSS, JavaScript, and Bootstrap.
- Integrated third-party APIs and improved page load performance by 30%.
- Worked with designers to translate Figma mockups into production-ready UI.

EDUCATION
Bachelor of Science in Computer Science
University of Texas, 2020

PROJECTS
TaskFlow App — Built a full-stack task manager using React, Node.js, Express, and MongoDB with JWT authentication.
Portfolio Website — Designed and deployed a personal portfolio using HTML, CSS, and JavaScript.`;

  const DEMO_JD = `Job Title: Frontend Software Engineer (Mid-Level)

Location: Austin, TX (Hybrid)
Experience: 2+ years

About the Role:
We are seeking a talented Frontend Software Engineer to join our product team. You will build modern, responsive web applications and collaborate closely with designers, backend engineers, and product managers.

Responsibilities:
- Develop and maintain web applications using React and TypeScript.
- Build reusable UI components and ensure responsive design across devices.
- Integrate frontend applications with REST APIs.
- Write clean, maintainable, and well-tested code.
- Participate in code reviews and Agile ceremonies.
- Optimize application performance and accessibility.

Required Skills & Qualifications:
- 2+ years of professional software development experience.
- Strong proficiency in JavaScript, TypeScript, HTML, and CSS.
- Hands-on experience with React.js.
- Experience with Node.js and REST APIs.
- Familiarity with SQL or relational databases (MySQL/PostgreSQL).
- Proficiency with Git and modern development workflows.
- Understanding of testing (Jest or similar) and CI/CD practices.
- Strong communication and teamwork skills.

Nice to Have:
- Experience with Next.js, Tailwind CSS, or GraphQL.
- Familiarity with Docker and cloud platforms (AWS).
- Knowledge of system design and performance optimization.

Education:
- Bachelor's degree in Computer Science, Engineering, or a related field.`;

  demoToggle.addEventListener('change', () => {
    if (demoToggle.checked) {
      if (!resumeText.value.trim()) {
        resumeText.value = DEMO_RESUME;
        setCount(resumeText, resumeCount);
        setBadge(resumeFileBadge, 'sample-resume.txt');
      }
      if (!jdText.value.trim()) {
        jdText.value = DEMO_JD;
        setCount(jdText, jdCount);
        setBadge(jdFileBadge, 'sample-job-description.txt');
      }
      clearError();
    } else {
      // only clear if it's the demo content
      if (resumeText.value === DEMO_RESUME) { resumeText.value = ''; setBadge(resumeFileBadge, ''); setCount(resumeText, resumeCount); }
      if (jdText.value === DEMO_JD) { jdText.value = ''; setBadge(jdFileBadge, ''); setCount(jdText, jdCount); }
    }
  });

  // ---------- Analyze ----------
  async function analyze() {
    clearError();
    const resume = resumeText.value.trim();
    const jd = jdText.value.trim();

    if (!resume) { showError('Please upload or paste your resume text.'); resumeText.focus(); return; }
    if (!jd) { showError('Please paste the job description.'); jdText.focus(); return; }
    if (resume.length < 30) { showError('The resume text is too short. Please provide a more complete resume.'); return; }
    if (jd.length < 20) { showError('The job description is too short. Please provide more details.'); return; }

    isAnalyzing = true;
    analyzeBtn.disabled = true;
    analyzeBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Analyzing...</span>';

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: resume, jobDescription: jd })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed. Please try again.');
      }
      renderResults(data);
      resultsSection.classList.add('show');
      // small delay to allow layout then scroll
      requestAnimationFrame(() => {
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      console.error(err);
      showError(err.message || 'Something went wrong while analyzing. Please try again.');
    } finally {
      isAnalyzing = false;
      analyzeBtn.disabled = false;
      analyzeBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.5 3a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Analyze Match</span>';
    }
  }

  analyzeBtn.addEventListener('click', analyze);

  // Allow Ctrl+Enter to analyze
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isAnalyzing) analyze();
    }
  });

  // ---------- Render results ----------
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

  function animateNumber(el, target, duration) {
    const start = 0;
    const startTime = performance.now();
    function tick(now) {
      const p = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(start + (target - start) * eased);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function setBar(id, value) {
    const el = $(id);
    if (!el) return;
    el.style.width = '0%';
    requestAnimationFrame(() => { el.style.width = clamp(value, 0, 100) + '%'; });
  }

  function setGauge(score) {
    const fill = $('gaugeFill');
    const circumference = 2 * Math.PI * 92; // r=92
    const offset = circumference * (1 - clamp(score, 0, 100) / 100);
    fill.style.strokeDasharray = circumference.toFixed(2);
    // reset then animate
    fill.style.strokeDashoffset = circumference.toFixed(2);
    requestAnimationFrame(() => {
      fill.style.strokeDashoffset = offset.toFixed(2);
    });

    // color by score
    const grad = document.getElementById('scoreGrad');
    if (grad) {
      const stops = grad.querySelectorAll('stop');
      if (score >= 75) {
        stops[0].setAttribute('stop-color', '#34D399');
        stops[1].setAttribute('stop-color', '#2DD4BF');
      } else if (score >= 50) {
        stops[0].setAttribute('stop-color', '#FBBF24');
        stops[1].setAttribute('stop-color', '#F59E8C');
      } else {
        stops[0].setAttribute('stop-color', '#FB7185');
        stops[1].setAttribute('stop-color', '#F97316');
      }
    }
  }

  function renderChips(container, items, type) {
    container.innerHTML = '';
    if (!items || items.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'chip chip--empty';
      empty.textContent = type === 'good' ? 'No matching skills detected' : 'No missing skills — great match!';
      container.appendChild(empty);
      return;
    }
    items.forEach(skill => {
      const chip = document.createElement('span');
      chip.className = 'chip ' + (type === 'good' ? 'chip--good' : 'chip--bad');
      chip.textContent = skill;
      container.appendChild(chip);
    });
  }

  function renderList(container, items, emptyText) {
    container.innerHTML = '';
    if (!items || items.length === 0) {
      const li = document.createElement('li');
      li.className = 'notes-list__empty';
      li.textContent = emptyText;
      container.appendChild(li);
      return;
    }
    items.forEach(text => {
      const li = document.createElement('li');
      li.textContent = text;
      container.appendChild(li);
    });
  }

  function renderResults(data) {
    const score = clamp(Math.round(data.score || 0), 0, 100);
    const summary = data.summary || {};

    // Score
    animateNumber($('scoreValue'), score, 1200);
    setGauge(score);

    // Prediction
    const verdictValue = $('verdictValue');
    const verdictNote = $('verdictNote');
    const pill = $('predictionPill');

    let label = data.predictionLabel || 'Result';
    let prediction = data.prediction || '—';
    let note = '';
    let pillClass = 'pill';

    if (score >= 75) {
      label = 'Strong Match';
      prediction = 'Likely to be Shortlisted';
      note = 'Your resume aligns well with this job. A few tailored tweaks can make it even stronger.';
      pillClass = 'pill pill--good';
      verdictValue.style.color = '#86EFAC';
    } else if (score >= 50) {
      label = 'Potential Match';
      prediction = 'Borderline / Possible Shortlist';
      note = 'You have a reasonable match, but closing the skill gaps will improve your chances significantly.';
      pillClass = 'pill pill--warn';
      verdictValue.style.color = '#FDE68A';
    } else {
      label = 'Low Match';
      prediction = 'Unlikely to be Shortlisted';
      note = 'Your resume needs better alignment with this role. Focus on the missing skills and keywords below.';
      pillClass = 'pill pill--bad';
      verdictValue.style.color = '#FCA5A5';
    }

    verdictValue.textContent = prediction;
    verdictNote.textContent = note;
    pill.className = pillClass;
    pill.textContent = label;

    // Breakdown
    const skillPct = summary.totalJdSkills ? Math.round((summary.matchedSkillsCount / summary.totalJdSkills) * 100) : (summary.keywordMatch || 0);
    const keywordPct = clamp(Math.round(summary.keywordMatch || 0), 0, 100);
    const expPct = clamp(Math.round(summary.experienceMatch || 0), 0, 100);
    const eduPct = clamp(Math.round(summary.educationMatch || 0), 0, 100);

    $('metricSkills').textContent = skillPct + '%';
    $('metricKeywords').textContent = keywordPct + '%';
    $('metricExperience').textContent = expPct + '%';
    $('metricEducation').textContent = eduPct + '%';

    setBar('barSkills', skillPct);
    setBar('barKeywords', keywordPct);
    setBar('barExperience', expPct);
    setBar('barEducation', eduPct);

    $('statMatched').textContent = summary.matchedSkillsCount || 0;
    $('statMissing').textContent = summary.missingSkillsCount || 0;
    $('statTotal').textContent = summary.totalJdSkills || 0;

    // Skills
    const matched = data.matchedSkills || [];
    const missing = data.missingSkills || [];
    renderChips($('matchedSkills'), matched, 'good');
    renderChips($('missingSkills'), missing, 'bad');
    $('matchedCount').textContent = matched.length;
    $('missingCount').textContent = missing.length;

    // Suggestions
    $('improvementSuggestion').textContent = data.improvementSuggestion || 'Tailor your resume to highlight the most relevant skills for this role.';
    const suggestionList = $('suggestionList');
    suggestionList.innerHTML = '';
    const extra = (data.suggestions || []).slice(1, 5);
    extra.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      suggestionList.appendChild(li);
    });

    // Strengths & experience
    renderList($('strengthsList'), data.strengths || [], 'Your strengths will appear here after analysis.');
    const expNote = (data.experience && data.experience.note) ? data.experience.note : 'Experience details were not detected.';
    $('experienceNote').querySelector('.note-box__text').textContent = expNote;
  }

  // ---------- Reset ----------
  resetBtn.addEventListener('click', () => {
    resultsSection.classList.remove('show');
    clearError();
    window.scrollTo({ top: document.getElementById('workspace').offsetTop - 20, behavior: 'smooth' });
  });

  // ---------- 3D Visualization (Three.js) ----------
  function initThree() {
    const container = document.getElementById('three-root');
    if (!container || !window.THREE) return;

    const THREE = window.THREE;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a1020, 0.035);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 0.2, 6.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0x8b7bff, 1.4, 30);
    keyLight.position.set(4, 4, 5);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x2dd4bf, 1.2, 30);
    fillLight.position.set(-5, -2, 4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x7c5cfc, 0.8, 30);
    rimLight.position.set(0, 4, -4);
    scene.add(rimLight);

    // Group
    const group = new THREE.Group();
    scene.add(group);

    // Core icosahedron (wireframe)
    const coreGeo = new THREE.IcosahedronGeometry(1.55, 1);
    const coreMat = new THREE.MeshPhongMaterial({
      color: 0x7c5cfc,
      emissive: 0x1a103a,
      shininess: 120,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x9b8cff,
      wireframe: true,
      transparent: true,
      opacity: 0.55
    });
    const wire = new THREE.Mesh(coreGeo, wireMat);
    wire.scale.setScalar(1.001);
    group.add(wire);

    // Inner glowing sphere
    const innerGeo = new THREE.SphereGeometry(0.85, 32, 32);
    const innerMat = new THREE.MeshPhongMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f3d3a,
      transparent: true,
      opacity: 0.35,
      shininess: 100
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    group.add(inner);

    // Outer ring
    const ringGeo = new THREE.TorusGeometry(2.25, 0.025, 16, 120);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7c5cfc, transparent: true, opacity: 0.7 });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.rotation.x = Math.PI / 2.2;
    group.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.6, 0.018, 16, 120);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.45 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 3;
    ring2.rotation.x = Math.PI / 2.8;
    group.add(ring2);

    // Orbiting nodes
    const nodes = [];
    const nodeGeo = new THREE.SphereGeometry(0.07, 16, 16);
    const nodeColors = [0x2dd4bf, 0x9b8cff, 0xfbbf24, 0x7c5cfc, 0x5eead4, 0xf59e8c];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: nodeColors[i % nodeColors.length] });
      const mesh = new THREE.Mesh(nodeGeo, mat);
      const r = 2.1 + Math.random() * 0.9;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      mesh.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      mesh.userData = {
        base: mesh.position.clone(),
        speed: 0.2 + Math.random() * 0.35,
        offset: Math.random() * Math.PI * 2,
        radius: r
      };
      group.add(mesh);
      nodes.push(mesh);
    }

    // Particle field
    const particleCount = 260;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 3.2 + Math.random() * 3.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x9fb3ff,
      size: 0.035,
      transparent: true,
      opacity: 0.75
    });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    // Connecting lines (a subtle network)
    const lineGroup = new THREE.Group();
    group.add(lineGroup);
    function rebuildLines() {
      while (lineGroup.children.length) {
        const child = lineGroup.children[0];
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
        lineGroup.remove(child);
      }
      const threshold = 1.35;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i].position;
          const b = nodes[j].position;
          const d = a.distanceTo(b);
          if (d < threshold) {
            const geo = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
            const mat = new THREE.LineBasicMaterial({
              color: 0x7c5cfc,
              transparent: true,
              opacity: (1 - d / threshold) * 0.35
            });
            const line = new THREE.Line(geo, mat);
            lineGroup.add(line);
          }
        }
      }
    }

    // Interaction
    let pointerX = 0, pointerY = 0;
    let targetRotX = 0, targetRotY = 0;
    container.addEventListener('pointermove', (e) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    });
    container.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });

    // Resize
    function resize() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', resize);
    // ResizeObserver for container changes
    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(container);
    }

    // Animate
    let frame = 0;
    let running = true;
    const clock = new THREE.Clock();

    function animate() {
      if (!running) return;
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      frame++;

      targetRotY = pointerX * 0.5;
      targetRotX = pointerY * 0.3;

      group.rotation.y += 0.0035 + (targetRotY - group.rotation.y) * 0.01;
      group.rotation.x += (targetRotX - group.rotation.x) * 0.01;
      group.rotation.z = Math.sin(t * 0.25) * 0.06;

      core.rotation.y += 0.004;
      core.rotation.x += 0.002;
      wire.rotation.copy(core.rotation);

      inner.scale.setScalar(0.92 + Math.sin(t * 1.6) * 0.05);
      inner.material.opacity = 0.28 + (Math.sin(t * 1.6) * 0.08);

      ring1.rotation.z += 0.003;
      ring2.rotation.z -= 0.0025;

      // Orbiting nodes
      nodes.forEach((n, i) => {
        const d = n.userData;
        const angle = t * d.speed + d.offset;
        const base = d.base;
        n.position.x = base.x * Math.cos(angle * 0.35) + base.z * Math.sin(angle * 0.35) * 0.15;
        n.position.y = base.y + Math.sin(t * 0.8 + d.offset) * 0.18;
        n.position.z = base.z * Math.cos(angle * 0.35) - base.x * Math.sin(angle * 0.35) * 0.15;
      });

      // Rebuild lines occasionally for performance
      if (frame % 6 === 0) rebuildLines();

      points.rotation.y = t * 0.02;
      points.rotation.x = Math.sin(t * 0.05) * 0.04;

      renderer.render(scene, camera);
    }

    // Pause when tab hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { running = false; }
      else { if (!running) { running = true; clock.getDelta(); requestAnimationFrame(animate); } }
    });

    // Initial sizing and start
    resize();
    requestAnimationFrame(animate);
  }

  // ---------- Init ----------
  function init() {
    setCount(resumeText, resumeCount);
    setCount(jdText, jdCount);
    initThree();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
