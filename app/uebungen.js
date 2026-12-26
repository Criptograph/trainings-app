// Übung plus Bausteine ergibt den Namen der Variante (Konzept, Kapitel 5.1).
// Das geschützte Leerzeichen \u00a0 hält Zahl und Einheit in einer Zeile.
export function variantenName(uebung, { winkel, untergrund, haltezeit, gewichtKg }) {
  return [
    uebung.name,
    winkel,
    untergrund,
    haltezeit && `Halt ${haltezeit.replaceAll(' ', '\u00a0')}`,
    gewichtKg && `${gewichtKg.toLocaleString('de-DE')}\u00a0kg`,
  ].filter(Boolean).join(', ');
}
