'use strict';
function mountImplementationTool(root, selected, base) {
const plan = root.querySelector('#plan');
const planKey = 'bt2:implementation-plan';
const planOutput = plan.querySelector('output');
const toolSelect = plan.elements.tool;
if (selected && Array.from(toolSelect.options).some(option => option.value === selected)) {
  toolSelect.value = selected;
}
const workflow = root.querySelector('#tool-workflow');
const steps = root.querySelector('#workflow-steps');
const revision = () => planKey + ':' + toolSelect.value;
let loadVersion = 0;
async function loadPlan() {
  const version = ++loadVersion;
  const tool = toolSelect.value;
  let saved = {};
  planOutput.textContent = '';
  try { saved = JSON.parse(localStorage.getItem(revision()) || '{}') || {}; }
  catch { planOutput.textContent = 'برنامهٔ ذخیره‌شده خوانده نشد.'; }
  for (const name of ['goal', 'owner', 'review', 'next']) {
    plan.elements[name].value = typeof saved[name] === 'string' ? saved[name] : '';
  }
  workflow.hidden = true;
  steps.replaceChildren();
  if (!tool.startsWith('tools/')) return;
  try {
    const chapterUrl = new URL(tool, base);
    const response = await fetch(chapterUrl);
    if (!response.ok) throw new Error('Chapter unavailable');
    const chapter = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (version !== loadVersion) return;
    const process = chapter.querySelector('#process');
    const items = Array.from(process?.querySelectorAll('li') || []);
    const stages = items.length ? items : Array.from(process?.querySelectorAll('p') || []);
    const chapterLink = root.querySelector('#workflow-chapter');
    chapterLink.href = chapterUrl;
    if (root !== document) { chapterLink.target = '_blank'; chapterLink.rel = 'noopener'; }
    stages.forEach((stage, index) => {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'stage-' + index;
      checkbox.checked = saved[checkbox.name] === 'on';
      label.append(checkbox, ' ', stage.textContent.trim());
      steps.append(label);
    });
    workflow.hidden = false;
  } catch {
    if (version === loadVersion) planOutput.textContent = 'مراحل کتاب بارگذاری نشد.';
  }
}
toolSelect.addEventListener('change', loadPlan);
loadPlan();
plan.addEventListener('submit', event => {
  event.preventDefault();
  try {
    localStorage.setItem(revision(), JSON.stringify(Object.fromEntries(new FormData(plan))));
    planOutput.textContent = 'برنامه روی این دستگاه ذخیره شد.';
  } catch { planOutput.textContent = 'ذخیره انجام نشد. فضای ذخیره‌سازی مرورگر را بررسی کنید.'; }
});
}

if (document.querySelector('#plan')) {
  mountImplementationTool(document, new URL(location.href).searchParams.get('tool'), location.href);
}
