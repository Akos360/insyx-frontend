// OpenAlex's `doi` is already a full https://doi.org/... URL; these accept either form to avoid double-prefixing.
export function doiUrl(doi: string): string {
  return /^https?:\/\//i.test(doi) ? doi : `https://doi.org/${doi}`;
}

export function bareDoi(doi: string): string {
  return doi.replace(/^https?:\/\/doi\.org\//i, "");
}
