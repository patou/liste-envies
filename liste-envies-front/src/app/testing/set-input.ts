/**
 * Affecte une entree de composant instancie sans rendu, que l'entree soit une
 * propriete @Input() (affectation) ou un signal input() en lecture seule
 * (remplace le signal par une fonction qui renvoie la valeur).
 */
export function setInput(cmp: any, name: string, value: any): void {
  if (typeof cmp[name] === "function") {
    Object.defineProperty(cmp, name, {
      configurable: true,
      value: () => value
    });
  } else {
    cmp[name] = value;
  }
}
