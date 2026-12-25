const BROWSERS: [RegExp, string][] = [
  [/LifeOSAndroid/, 'LifeOS for Android'],
  [/Electron\//, 'LifeOS for Windows'],
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'],
  // Chrome also calls itself Safari, and most browsers call themselves Chrome.
  [/(Chrome|CriOS)\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
  [/Android/, 'Android'],
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux|X11/, 'Linux'],
];

/** A name a person recognises, such as "Chrome on Windows". */
export function describeDevice(userAgent: string | null | undefined) {
  const match = (list: [RegExp, string][]) =>
    list.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1];
  const browser = match(BROWSERS);
  if (browser?.startsWith('LifeOS')) return browser;
  const system = match(SYSTEMS);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? 'Unknown device';
}
