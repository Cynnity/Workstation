/** Saves text as a file through the browser's (or WebView's) download flow. */
export function downloadTextFile(
  fileName: string,
  contents: string,
  mimeType: string,
): void {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  // Safari cancels the download if the URL is revoked in the same task
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Hands a file to the phone's share sheet, where a home screen app can't open
 * downloads by itself, and downloads it elsewhere. False when it was cancelled.
 */
export async function shareOrDownload(fileName: string, contents: string, type: string): Promise<boolean> {
  const file = new File([contents], fileName, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
    }
  }
  downloadTextFile(fileName, contents, `${type};charset=utf-8`);
  return true;
}

export const saveCalendarFile = (fileName: string, contents: string) =>
  shareOrDownload(fileName, contents, "text/calendar");
