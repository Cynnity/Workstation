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
