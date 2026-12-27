// Showdown's built-in wallpapers from the classic client.
const backgrounds = {
  ocean: ['Sunrise Ocean', 'Quanyails'],
  horizon: ['Horizon', 'Vivian Zou'],
  charizards: ['Charizards', 'Jessica Valencia'],
  shaymin: ['Shaymin', 'Daniel Kong'],
  psday: ['Pokémon Showdown Day', 'LifeisDANK'],
};
function applyAppearance() {
  const root = document.documentElement;
  const key = localStorage.getItem('bots-wallpaper');
  const id = Object.hasOwn(backgrounds, key) ? key : 'ocean';
  root.dataset.theme = localStorage.getItem('bots-theme') === 'dark' ? 'dark' : 'light';
  root.dataset.background = id;
  root.style.setProperty('--wall', 'url("client/fx/client-bg-' + id + '.jpg")');
  const [title, artist] = backgrounds[id];
  for (const el of document.querySelectorAll('#artist,#credit')) el.textContent = title + ' by ' + artist;
}
applyAppearance();
document.addEventListener('DOMContentLoaded', () => {
  const get = (id) => document.getElementById(id);
  applyAppearance();
  if (!get('settings')) return;
  for (const [id, [title]] of Object.entries(backgrounds)) get('background').add(new Option(title, id));
  get('theme').value = document.documentElement.dataset.theme;
  get('background').value = document.documentElement.dataset.background;
  get('theme').onchange = () => {
    localStorage.setItem('bots-theme', get('theme').value);
    applyAppearance();
    const client = document.querySelector('iframe')?.contentWindow;
    if (client?.Storage?.prefs) {
      client.Storage.prefs('theme', get('theme').value);
      client.document.documentElement.classList.toggle('dark', get('theme').value === 'dark');
    }
  };
  get('background').onchange = () => {
    localStorage.setItem('bots-wallpaper', get('background').value);
    applyAppearance();
  };
  get('options').onclick = () => get('settings').showModal();
  get('help').onclick = () => get('guide').showModal();
});
window.addEventListener('storage', applyAppearance);
