declare module 'sanitize-html' {
  interface SanitizeHtml {
    (html: string, options?: Record<string, unknown>): string;
    simpleTransform(tag: string, attributes: Record<string, string>): unknown;
  }
  const sanitizeHtml: SanitizeHtml;
  export default sanitizeHtml;
}
