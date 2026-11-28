import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, stat, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
export const root = fileURLToPath(new URL('../../', import.meta.url));
export const raw = path.join(root, 'data-raw');
const demBucket = 'https://copernicus-dem-30m.s3.amazonaws.com/';
const coverBucket = 'https://esa-worldcover.s3.amazonaws.com/';

async function listObjects(bucket, prefix) {
  const url = new URL(bucket);
  url.searchParams.set('list-type', '2');
  url.searchParams.set('prefix', prefix);
  const { stdout } = await run('curl', ['-fsSL', '--retry', '4', url.href], { maxBuffer: 4e6 });
  if (stdout.includes('<IsTruncated>true')) throw Error('请缩小对象前缀');
  return Array.from(stdout.matchAll(/<Key>([^<]+)<\/Key>/g), (m) => m[1]);
}

async function download(url, file) {
  const dest = path.join(raw, file);
  if (await stat(dest).catch(() => null)) return;
  await mkdir(path.dirname(dest), { recursive: true });
  const partial = dest + '.' + process.pid + '.part';
  try {
    await run('curl', ['-fLsS', '--retry', '4', '--connect-timeout', '20', '-o', partial, url]);
    await rename(partial, dest);
    console.log(file);
  } catch (err) {
    await rm(partial, { force: true });
    throw err;
  }
}

export async function sources() {
  const jobs = [['https://download.geofabrik.de/europe/iceland-latest.osm.pbf', 'iceland.osm.pbf']];
  for (let lat = 63; lat < 67; lat++) {
    for (const decade of ['01', '02']) {
      const keys = await listObjects(demBucket, 'Copernicus_DSM_COG_10_N' + lat + '_00_W' + decade);
      for (const key of keys) {
        const m = key.match(/_W(\d+)_00_DEM\.tif$/);
        if (m && +m[1] >= 13 && +m[1] <= 25)
          jobs.push([demBucket + key, 'dem/' + lat + '_' + -m[1] + '.tif']);
      }
    }
  }
  for (const lat of [63, 66]) {
    const keys = await listObjects(coverBucket, 'v200/2021/map/ESA_WorldCover_10m_2021_v200_N' + lat + 'W0');
    for (const key of keys) {
      const m = key.match(/W(\d+)_Map.tif$/);
      if (m && +m[1] >= 15 && +m[1] <= 27)
        jobs.push([coverBucket + key, 'cover/' + lat + '_' + -m[1] + '.tif']);
    }
  }
  let next = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < jobs.length) await download(...jobs[next++]);
    }),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await sources();
