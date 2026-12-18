/** Desktop app downloads (GitHub release assets). Update DESKTOP_VERSION when a new release is published. */
export const DESKTOP_VERSION = '1.0.0';
const RELEASE = 'https://github.com/logeshprasanth01/rolewise/releases/latest/download';

export const DOWNLOADS = {
  windows: `${RELEASE}/Rolewise_${DESKTOP_VERSION}_x64-setup.exe`,
  mac: `${RELEASE}/Rolewise_${DESKTOP_VERSION}_universal.dmg`,
};
