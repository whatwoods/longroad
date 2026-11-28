// 五位一组的有符号变长整数，字符表避免 JSON 转义。
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function encodeLine(points, x = 0, y = 0) {
  let result = '';
  function write(delta) {
    let value = delta < 0 ? -2 * delta - 1 : 2 * delta;
    while (value >= 32) {
      result += alphabet[(value & 31) + 32];
      value >>>= 5;
    }
    result += alphabet[value];
  }
  for (const [east, north] of points) {
    write(east - x);
    write(north - y);
    x = east;
    y = north;
  }
  return result;
}
export function* decodePoints(line, x = 0, y = 0) {
  let cursor = 0;
  function read() {
    let value = 0,
      shift = 0,
      digit;
    do {
      digit = alphabet.indexOf(line[cursor++]);
      if (digit < 0 || shift > 30) throw Error('损坏的路网坐标');
      value += (digit & 31) * 2 ** shift;
      shift += 5;
    } while (digit >= 32);
    return value % 2 ? -(value + 1) / 2 : value / 2;
  }
  while (cursor < line.length) {
    x += read();
    y += read();
    yield [x, y];
  }
}
export function decodeLine(line, x = 0, y = 0) {
  return Array.from(decodePoints(line, x, y));
}
