/** Characters that Windows or macOS do not allow in file names. */
const FORBIDDEN = /[\\/:*?"<>|\p{Cc}]/gu;

export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name.replace(FORBIDDEN, '-');
  link.click();
  // The browser reads the URL after this function returns, so it cannot be revoked at once.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
