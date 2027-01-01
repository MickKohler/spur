// Installed from Claude as an app of its own, Spur brings its icon along. Everywhere else this does nothing.
const SIZE = 512;

const picture = async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};
/** The icon as an app wears it: round corners, and on a Mac the margin all others have too. */
export const drawIcon = async (mac) => {
  const image = await picture('icon.svg');
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const pen = canvas.getContext('2d');
  const edge = mac ? SIZE * 0.098 : SIZE * 0.02;
  const size = SIZE - 2 * edge;
  pen.beginPath();
  pen.roundRect(edge, edge, size, size, size * 0.225);
  pen.clip();
  pen.drawImage(image, edge, edge, size, size);
  return canvas.toDataURL('image/png');
};
export const wearIcon = async () => {
  try {
    const desktop = await globalThis.claude?.use?.('desktop');
    if (!desktop?.app?.dock) return;
    const system = await desktop.os.platform().catch(() => '');
    await desktop.app.dock.setIcon(await drawIcon(system === 'darwin'));
  } catch {
    // Then the app keeps the icon it has.
  }
};
