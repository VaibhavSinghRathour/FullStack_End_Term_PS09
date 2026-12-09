/**
 * Removes connection strings and `user:password@` credentials from text before it is logged
 * or returned. Use on any error message that might include a database URI.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://[redacted]')
    .replace(/\/\/[^/\s:@]+:[^@\s]+@/g, '//[redacted]@');
}
