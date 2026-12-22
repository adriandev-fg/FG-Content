/**
 * The Bravio logo: wide capitals, set in type (Archivo Expanded), in the color of the text around it.
 * Size it with a text-* class; it is about 4.8 times as wide as its font size.
 */
export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-display leading-none ${className}`}>BRAVIO</span>;
}
