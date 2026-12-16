const $ = selector => document.querySelector(selector);
function element(tag, value = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

const base = 'https://dummyjson.com/users';
const input = $('#search');
const list = $('#list');
const more = $('#more');
const message = $('#message');
const pageSize = 6;
let skip = 0;
let total = 0;
let timer;
let listRequest;

async function read(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function appendUsers(users) {
  const fragment = document.createDocumentFragment();
  for (const user of users) {
    const card = element('div', '', 'card user');
    card.dataset.id = user.id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const photo = document.createElement('img');
    photo.src = user.image;
    photo.width = 50;
    photo.height = 50;
    photo.alt = '';
    const name = user.firstName + ' ' + user.lastName;

    const details = element('div');
    details.append(element('h3', name), element('small', user.email), element('small', user.address.city));
    card.append(photo, details);
    fragment.append(card);
  }
  list.append(fragment);
}

async function load(query = '', reset = false) {
  listRequest?.abort();
  const request = new AbortController();
  listRequest = request;
  if (reset) {
    list.replaceChildren();
    skip = 0;
    total = 0;
  }
  more.disabled = true;
  more.hidden = Boolean(query);
  more.textContent = 'Загрузка...';
  message.textContent = query ? 'Поиск...' : '';
  try {
    const url = query
      ? base + '/search?q=' + encodeURIComponent(query)
      : base + '?limit=' + pageSize + '&skip=' + skip;
    const data = await read(url, request.signal);
    if (request.signal.aborted) return;
    appendUsers(data.users);
    if (!query) {
      skip += data.users.length;
      total = data.total;
    }
    message.textContent = data.users.length ? '' : 'Пользователи не найдены';
    more.hidden = Boolean(query) || skip >= total;
  } catch (error) {
    if (!request.signal.aborted) message.textContent = 'Ошибка загрузки: ' + error.message;
  } finally {
    if (listRequest === request) {
      more.disabled = false;
      more.textContent = 'Загрузить ещё';
    }
  }
}

function openModal() {
  const focused = document.activeElement;
  const overlay = element('div', '', 'overlay');
  const box = element('section', '', 'modal');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Данные пользователя');
  const closeButton = element('button', '×', 'close');
  closeButton.setAttribute('aria-label', 'Закрыть');
  const content = element('div', 'Загрузка...');
  function onKey(event) {
    if (event.key === 'Escape') close();
  }
  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    focused?.focus();
  }
  closeButton.addEventListener('click', close);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
  box.append(closeButton, content);
  overlay.append(box);
  document.body.append(overlay);
  closeButton.focus();
  return { content };
}

async function showDetails(id) {
  const modal = openModal();
  try {
    const user = await read(base + '/' + id);
    const name = user.firstName + ' ' + user.lastName;
    const details = [
      ['Телефон', user.phone],
      ['Возраст', user.age],
      ['Компания', user.company.name],
      ['Должность', user.company.title],
      ['Адрес', [user.address.country, user.address.city, user.address.address].join(', ')]
    ];
    modal.content.replaceChildren();

    modal.content.append(element('h2', name));
    for (const [label, value] of details) modal.content.append(element('p', label + ': ' + value));
  } catch (error) {
    modal.content.textContent = 'Ошибка загрузки: ' + error.message;
  }
}

input.addEventListener('input', () => {
  clearTimeout(timer);
  listRequest?.abort();
  more.disabled = true;
  more.hidden = Boolean(input.value.trim());
  timer = setTimeout(() => load(input.value.trim(), true), 400);
});
more.addEventListener('click', () => load());
list.addEventListener('click', event => {
  const card = event.target.closest('[data-id]');
  if (card) showDetails(card.dataset.id);
});
list.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches('[data-id]')) event.target.click();
});
load('', true);
