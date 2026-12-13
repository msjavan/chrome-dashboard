'use strict';
const format = new Intl.NumberFormat('fa-IR');
if (location.hash === '#implementation') {
  location.replace('implementation.html' + location.search);
}
const directory = document.querySelector('#directory');
const query = directory.querySelector('#tool-query');
const category = directory.querySelector('#tool-kind');
const directoryStatus = directory.querySelector('#directory-status');
function normalize(text) {
  return text.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d]/g, ' ').replace(/[\u064b-\u065f]/g, '').trim();
}
const directoryItems = Array.from(directory.querySelectorAll('[data-topics]'),
  item => ({item, text: normalize(item.textContent + ' ' + item.querySelector('a').getAttribute('href'))}));
function filterDirectory() {
  const terms = normalize(query.value).split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const {item, text} of directoryItems) {
    const visible = (category.value === 'all' || item.dataset.topics.split(' ').includes(category.value))
      && terms.every(term => text.includes(term));
    item.hidden = !visible;
    if (visible) shown++;
  }
  directoryStatus.textContent = shown ? format.format(shown) + ' مورد' : 'ابزاری با این عبارت پیدا نشد.';
}
directory.querySelector('.directory-controls').hidden = false;
query.addEventListener('input', filterDirectory);
category.addEventListener('change', filterDirectory);
filterDirectory();
