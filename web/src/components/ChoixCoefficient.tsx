import { useEffect, useId, useState } from "react"
import { lireCoefficient, lireQuantite, nombre } from "../lib/format"

const raccourcis = [0.5, 1, 1.5, 2]

const libelle = (valeur: number) => (valeur === 0.5 ? "×½" : `×${nombre(valeur)}`)

// Coefficient calculé depuis un poids voulu, arrondi pour rester lisible dans l'adresse.
const arrondi = (v: number) => Math.round(v * 1e6) / 1e6

interface Props {
  valeur: number
  onChange: (v: number) => void
  // Poids total de la recette en grammes : s'il est renseigné, on peut viser un poids.
  total?: number
}

// Choix du coefficient appliqué aux quantités : raccourcis, valeur libre, ou poids total voulu.
export default function ChoixCoefficient({ valeur, onChange, total = 0 }: Props) {
  const id = useId()
  const [saisie, setSaisie] = useState(raccourcis.includes(valeur) ? "" : nombre(valeur))
  const totalAffiche = () => (total > 0 ? nombre(total * valeur, 1) : "")
  const [saisieTotal, setSaisieTotal] = useState(totalAffiche)

  // Une saisie en cours qui correspond déjà au coefficient est gardée telle quelle (« 1, » en tapant « 1,25 »).
  // Sinon, un raccourci vide le champ libre et une valeur libre venue de l'adresse le remplit.
  useEffect(() => {
    setSaisie((actuelle) =>
      lireCoefficient(actuelle) === valeur ? actuelle : raccourcis.includes(valeur) ? "" : nombre(valeur))
    // Le poids affiché suit le coefficient, sauf pendant qu'on le tape.
    setSaisieTotal((actuelle) => {
      const lu = lireQuantite(actuelle)
      if (total > 0 && typeof lu === "number" && Math.abs(arrondi(lu / total) - valeur) < 1e-6) return actuelle
      return totalAffiche()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valeur, total])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Multiplier les quantités" className="flex gap-1.5">
          {raccourcis.map((r) => (
            <button key={r} type="button" aria-pressed={valeur === r} onClick={() => onChange(r)}
              className={`h-11 min-w-12 rounded-full px-3 font-mono text-[15px] font-medium ${valeur === r
                ? "border border-encre bg-encre text-white"
                : "border border-trait-fort bg-carte text-encre"}`}>
              {libelle(r)}
            </button>
          ))}
        </div>
        <label htmlFor={id} className="flex items-center gap-1.5 text-[15px] text-sourdine">
          ou ×
          <input id={id} inputMode="decimal" placeholder="1,25" value={saisie}
            aria-label="Coefficient libre"
            onChange={(e) => {
              setSaisie(e.target.value)
              const lu = lireCoefficient(e.target.value)
              if (lu !== null) onChange(lu)
            }}
            className={`h-11 w-20 rounded-xl border bg-carte px-3 font-mono text-encre ${!raccourcis.includes(valeur) ? "border-encre" : "border-trait-fort"}`} />
        </label>
      </div>
      {total > 0 && (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[15px] text-sourdine">
          <label htmlFor={`${id}-total`}>Poids total voulu pour la recette</label>
          <input id={`${id}-total`} inputMode="decimal" value={saisieTotal}
            onChange={(e) => {
              setSaisieTotal(e.target.value)
              const lu = lireQuantite(e.target.value)
              if (typeof lu === "number" && lu > 0) onChange(arrondi(lu / total))
            }}
            className="h-11 w-28 rounded-xl border border-trait-fort bg-carte px-3 font-mono text-encre" />
          <span aria-hidden="true">g</span>
        </div>
      )}
    </div>
  )
}
