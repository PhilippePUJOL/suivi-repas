// Sélecteur de prise passée (docs/03 §5.3.1, RG-SUG-01) : prises alimentaires proposées à la copie
// quand on crée une prise depuis le Journal. Fonction pure.

/** Nombre de prises passées proposées. */
export const NB_PRISES_PASSEES = 4;

/**
 * Les prises du type choisi, strictement antérieures à l'instant `avant`, non vides, de la plus
 * récente à la plus ancienne, limitées à `max`.
 * @param {{type_prise_alimentaire_id:string, horodatage_prise:string, elements?:any[]}[]} prises
 * @param {{typeId:string|null, avant:Date, max?:number}} options
 */
export function prisesPasseesACopier(prises, { typeId, avant, max = NB_PRISES_PASSEES }) {
  if (!typeId || !(avant instanceof Date)) return [];
  const limite = avant.getTime();
  return prises
    .filter((p) => p.type_prise_alimentaire_id === typeId)
    .filter((p) => new Date(p.horodatage_prise).getTime() < limite)
    .filter((p) => (p.elements ?? []).length > 0)
    .sort((a, b) => new Date(b.horodatage_prise) - new Date(a.horodatage_prise))
    .slice(0, max);
}
