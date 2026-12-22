import { describe, expect, it } from 'vitest';
import { cleanModel, deviceLabel } from '../model/device';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WINDOWS_EDGE =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
const MAC_FIREFOX =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';

describe('deviceLabel', () => {
  it('says the system and the browser as people say them', () => {
    expect(deviceLabel(IPHONE)).toBe('iPhone · Safari');
    expect(deviceLabel(ANDROID_CHROME)).toBe('Android · Chrome');
    expect(deviceLabel(WINDOWS_EDGE)).toBe('Windows · Edge');
    expect(deviceLabel(MAC_FIREFOX)).toBe('Mac · Firefox');
    expect(deviceLabel(IPHONE_CHROME)).toBe('iPhone · Chrome');
  });

  it('puts the phone model between them when the browser gives it', () => {
    expect(deviceLabel(ANDROID_CHROME, 'Pixel 8')).toBe('Android · Pixel 8 · Chrome');
  });

  it('says so when nothing is known', () => {
    expect(deviceLabel(null)).toBe('Dispositivo sin identificar');
    expect(deviceLabel('curl/8.7.1')).toBe('Dispositivo sin identificar');
  });
});

describe('cleanModel', () => {
  it('keeps letters, digits and a few signs, and drops the hidden model', () => {
    expect(cleanModel('SM-S918B')).toBe('SM-S918B');
    expect(cleanModel('Pixel <script>8')).toBe('Pixel script8');
    expect(cleanModel('K')).toBeNull();
    expect(cleanModel('')).toBeNull();
    expect(cleanModel(undefined)).toBeNull();
  });
});
