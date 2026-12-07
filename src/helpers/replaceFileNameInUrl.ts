/**
 * Replaces the final file name in a URL.
 *
 * @param originalUrl - The full URL (string or URL object)
 * @param newName - The new file name (already treated/formatted)
 * @returns The new URL as a string with the replaced file name
 */
export function replaceFileNameInUrl(originalUrl: string | URL, newName: string): string {
  try {
    // 1. Convert to a URL object (if it already is, it won't throw an error)
    const urlObj = new URL(originalUrl);

    // 2. Get the pathname (e.g., /ivion-app/DEV/.../avatar/New%20Template.jpg)
    const pathname = urlObj.pathname;

    // 3. Split the path by slashes '/'
    const pathSegments = pathname.split('/');

    // 4. Replace the last item in the array with the new name
    if (pathSegments.length > 0) {
      pathSegments[pathSegments.length - 1] = newName;
    }

    // 5. Join('/') to rebuild the path
    const newPathname = pathSegments.join('/');

    // 6. Update the URL pathname
    urlObj.pathname = newPathname;

    // 7. Return the final URL as a string
    return urlObj.href;

  } catch (error) {
    // In case the provided URL is invalid and causes an error in new URL()
    console.error('Error replacing file name in URL:', error);
    return typeof originalUrl === 'string' ? originalUrl : originalUrl.href;
  }
}