import { decodeArrays } from './hero-codec.js';

const loads = new Map();
window.islandHero = (key, record) => (loads.get(key).record = record);

export function loadHero(key) {
  if (loads.has(key)) return loads.get(key).promise;
  const entry = {};
  loads.set(key, entry);
  entry.promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './hero/' + key + '.js';
    script.onload = () => {
      script.remove();
      try {
        const mesh = decodeArrays(entry.record);
        mesh.bake = entry.record.bake;
        delete entry.record;
        resolve(mesh);
      } catch (error) {
        reject(error);
      }
    };
    script.onerror = () => {
      script.remove();
      loads.delete(key);
      reject(Error('地标模型读取失败 ' + key));
    };
    document.head.append(script);
  });
  return entry.promise;
}
export function releaseHero(key) {
  loads.delete(key);
}
