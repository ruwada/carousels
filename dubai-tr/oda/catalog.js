const cloth = { milk: ['Süt beyazı', '#e4dccf'], sand: ['Kum', '#bfa27c'], terra: ['Kiremit', '#9c5a45'], olive: ['Zeytin yeşili', '#7c7d5e'], blue: ['Mavi', '#34566c'], graph: ['Antrasit', '#45474a'], grey: ['Gri', '#a3a29d'], must: ['Hardal', '#c08a2f'] };
const o = (...k) => k.map(x => ({ n: cloth[x][0], c: cloth[x][1] }));
export const items = {
  sofaForm: { n: 'Koltuk modeli', with: 'sofa', o: [{ n: 'Köşe', v: 'A', short: 'köşe' }, { n: 'Deri', v: 'B', short: 'deri' }] },
  sofa: { n: 'Koltuk', m: 0, o: o('milk', 'sand', 'terra', 'olive', 'blue', 'graph', 'grey') },
  pillow: { n: 'Yastıklar ve battaniye', m: 1, o: o('terra', 'milk', 'olive', 'blue', 'must', 'graph', 'sand') },
  chair: { n: 'Berjer', m: 2, o: o('olive', 'milk', 'terra', 'blue', 'sand', 'graph') },
  floor: { n: 'Zemin', m: 7, o: [{ n: 'Meşe', f: 0, c: '#b98c66' }, { n: 'Beyazlatılmış meşe', f: 1, c: '#cdbda3' }, { n: 'Balıksırtı ceviz', f: 2, c: '#6b4630' }, { n: 'Mermer', f: 3, c: '#dedcd8' }] },
  wall: { n: 'Duvarlar', m: 3, o: [{ n: 'Sıcak beyaz', c: '#e6ded1' }, { n: 'Beyaz', c: '#eeeeea' }, { n: 'Kum', c: '#cdb693' }, { n: 'Kil', c: '#b98468' }, { n: 'Adaçayı', c: '#98a38a' }, { n: 'Sis', c: '#9fb0b8' }, { n: 'Gece mavisi', c: '#3a4f59' }] },
  rug: { n: 'Halı', m: 5, o: [{ n: 'Açık', c: '#d9d0c2' }, { n: 'Gri', c: '#9c9b97' }, { n: 'Gri mavi', c: '#637a89' }, { n: 'Kiremit', c: '#9c5b43' }, { n: 'Koyu', c: '#4b4744' }] },
  curtain: { n: 'Perdeler', m: 4, o: [{ n: 'Beyaz', c: '#ece6da' }, { n: 'Kum', c: '#c0a27b' }, { n: 'Kiremit', c: '#a2614a' }, { n: 'Mavi', c: '#48657a' }, { n: 'Antrasit', c: '#56585c' }] },
  facade: { n: 'Mutfak dolapları', m: 6, o: [{ n: 'Krem', c: '#d9d0c2' }, { n: 'Beyaz', c: '#eeedea' }, { n: 'Adaçayı', c: '#84937c' }, { n: 'Mavi', c: '#2f4a5b' }, { n: 'Kiremit', c: '#a4664d' }, { n: 'Antrasit', c: '#3a3c3f' }] },
  art: { n: 'Tablo', m: 8, o: [{ n: 'Sis', a: 0 }, { n: 'Kumullar', a: 1 }, { n: 'Deniz', a: 2 }] }
};
export const styles = [
  { n: 'Sıcak', v: {} },
  { n: 'Kuzey', v: { sofa: 6, pillow: 3, chair: 1, floor: 1, wall: 1, rug: 1, curtain: 0, facade: 1, art: 2 } },
  { n: 'Antrasit', v: { sofa: 5, pillow: 4, chair: 4, floor: 2, wall: 5, rug: 1, curtain: 4, facade: 5, art: 0 } },
  { n: 'Klasik', v: { sofaForm: 1, pillow: 1, chair: 1, floor: 2, wall: 4, rug: 0, curtain: 1, facade: 2, art: 1 } },
  { n: 'Güney', v: { sofa: 0, pillow: 3, chair: 2, floor: 3, wall: 2, rug: 3, curtain: 0, facade: 3, art: 1 } }
];
export const views = {
  living: { n: 'Salon', p: [3.35, 1.42, 3.62], l: [1.2, .72, .95], to: { window: [3.1, .02, .75], kitchen: [4.35, .02, 4.55] } },
  kitchen: { n: 'Mutfak', p: [4.35, 1.48, 4.55], l: [2.2, 1.1, 5.9], to: { living: [3.35, .02, 3.62] } },
  window: { n: 'Pencere önü', p: [3.1, 1.42, .72], l: [2.6, 1.0, 5], to: { living: [3.35, .02, 3.62], terrace: [3.75, .02, -1.3] } },
  terrace: { n: 'Teras', p: [3.75, 1.5, -1.3], l: [2.3, .95, -3.2], to: { window: [3.1, .02, .72] } }
};
export const spots = { sofa: [.75, .55, 2.65], pillow: [1.45, .5, 1.3], chair: [4.15, .75, 1.05], floor: [4.7, .01, 2.9], wall: [.01, 2.35, 2.3], rug: [3.5, .03, 1.75], curtain: [.45, 1.6, .2], facade: [1.75, 1.9, 6.03], art: [.04, 1.75, 2.3] };
