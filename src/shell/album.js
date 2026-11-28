// 相册：40 张景点明信片，未拍到的只留编号；点开看大图，可保存或发笔记
import { albumImage } from '../game/album.js';
import { sendImage } from '../share.js';
import { h, iconButton } from './kit.js';

const regions = ['capital', 'golden', 'south', 'southeast', 'eastfjords', 'north', 'snaefellsnes', 'highlands'];

export function album({ progress, sites, back }) {
  const root = h('section.overlay.shell.album#album', { hidden: true });
  const page = h('div.page');
  const viewer = h('figure.viewer', { hidden: true });
  root.append(page, viewer);
  document.body.append(root);
  const urls = [];

  function blobURL(blob) {
    const u = URL.createObjectURL(blob);
    urls.push(u);
    return u;
  }

  async function render() {
    const p = progress(),
      list = sites()
        .filter((s) => s.kind === 'sight')
        .sort((a, b) => regions.indexOf(a.region) - regions.indexOf(b.region));
    const got = list.filter((s) => p.discoveries.includes(s.id)).length;
    const grid = h('div.cards');
    page.replaceChildren(
      h('header.j-head', null, iconButton('back', '返回', close), h('b.chip.num', null, got + ' / ' + list.length)),
      grid,
    );
    let n = 0;
    for (const s of list) {
      n++;
      const have = p.discoveries.includes(s.id);
      const card = h('button.card' + (have ? '' : '.empty'), { disabled: !have || undefined });
      card.append(have ? h('img', { alt: '' }) : h('span.no.num', null, String(n).padStart(2, '0')));
      card.append(h('span.cap', null, have ? s.name_zh : ''));
      grid.append(card);
      if (have)
        albumImage(s.id)
          .then((blob) => {
            if (!blob) return;
            const u = blobURL(blob);
            card.querySelector('img').src = u;
            card.onclick = () => openViewer(u, s.name_zh, blob);
          })
          .catch(() => {});
    }
  }

  function openViewer(url, name, blob) {
    viewer.replaceChildren(
      h('img', { src: url, alt: '' }),
      h('figcaption', null, name),
      h(
        'div.v-btns',
        null,
        iconButton('close', '关闭', () => (viewer.hidden = true)),
        iconButton('share', '保存', () => {
          const r = new FileReader();
          r.onload = () => sendImage(r.result);
          r.readAsDataURL(blob);
        }),
      ),
    );
    viewer.hidden = false;
  }

  function open() {
    root.hidden = false;
    viewer.hidden = true;
    render();
  }
  function close(silent) {
    if (root.hidden) return;
    root.hidden = true;
    for (const u of urls.splice(0)) URL.revokeObjectURL(u);
    page.replaceChildren();
    if (silent !== true) back();
  }
  return { root, open, close };
}
