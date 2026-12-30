const FILES = {
  handsLights: 'assets/photos/px-10105388.jpg',
  rain: 'assets/photos/px-14936642.jpg',
  cozy: 'assets/photos/px-35133821.jpg',
  hug: 'assets/photos/px-29897469.jpg',
  cafe: 'assets/photos/px-36278807.jpg',
  festive: 'assets/photos/px-6249735.jpg',
  gift: 'assets/photos/px-1687049.jpg',
  starry: 'assets/photos/snow-night.jpg',
  heart: 'assets/photos/snow-couple.jpg',
};

export const IMG = {};

export function loadAssets() {
  const entries = Object.entries(FILES);
  return Promise.all(entries.map(([key, src]) => new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { IMG[key] = img; resolve(); };
    img.onerror = () => reject(new Error(`image failed: ${src}`));
    img.src = src;
  })));
}
