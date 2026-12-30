// Hands a file to the person: by the system's share sheet, the host, or as a download.
import { S } from './state.js';
import { downloads, makeBackup } from './storage.js';
import { toast } from './dom.js';
import { t } from './i18n.js';

export const saveFile = async (blob, filename) => {
  if (downloads) return downloads.save({ filename, data: blob });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
export const saveBackup = async () => {
  await saveFile(await makeBackup(), `spur-${new Date().toLocaleDateString('sv')}.json`);
  toast(t('backupDone'));
};
/** Safari deletes what a page has stored after seven days without a visit, unless the page is on the home screen. */
export const forgetful = () =>
  S.solo && /^((?!chrome|chromium|android|crios|fxios).)*safari/i.test(navigator.userAgent) && !navigator.standalone;
export const canSave = () => S.solo || !!downloads;
/** On a phone the share sheet is the shortest way to a messenger, elsewhere the file is saved. */
export const sendFile = async (blob, filename) => {
  const file = new File([blob], filename, { type: blob.type });
  if (S.solo && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch {}
    return;
  }
  return saveFile(blob, filename);
};
