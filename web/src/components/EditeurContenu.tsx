import { useEffect, useId, useMemo, useState } from "react"
import { lireQuantite, nombre, quantiteSaisie, sansAccents, sommeGrammes } from "../lib/format"
import { memeNom, problemesReferences, renommerReferences } from "../lib/references"
import type { Etape, Ingredient } from "../lib/types"
import EditeurEtape from "./EditeurEtape"
import { TitreSection, classeChamp } from "./Commun"
import { IconeCroix, IconeFleche, IconePlus } from "./Icones"

// Édition des ingrédients et des étapes, partagée entre la création d'une
// recette et la proposition (ou la retouche) d'un essai.

export interface LigneIngredient {
  cle: number
  nom: string
  quantite: string
  unite: string
}

export interface LigneEtape {
  cle: number
  texte: string
}

export interface Lignes {
  ingredients: LigneIngredient[]
  etapes: LigneEtape[]
  // Poids total en grammes, tel que saisi (vide = non renseigné).
  total: string
}

let compteur = 0
export const nouvelIngredient = (i?: Ingredient): LigneIngredient => ({
  cle: ++compteur,
  nom: i?.nom ?? "",
  quantite: i ? quantiteSaisie(i) : "",
  unite: i?.unite ?? "",
})
export const nouvelleEtape = (e?: Etape): LigneEtape => ({ cle: ++compteur, texte: e?.texte ?? "" })

export function lignesDepuis(contenu?: { ingredients: Ingredient[] | null; etapes: Etape[] | null; total?: number }): Lignes {
  const ingredients = contenu?.ingredients?.length ? contenu.ingredients.map(nouvelIngredient) : [nouvelIngredient(), nouvelIngredient(), nouvelIngredient()]
  const etapes = contenu?.etapes?.length ? contenu.etapes.map(nouvelleEtape) : [nouvelleEtape(), nouvelleEtape()]
  const total = contenu?.total && contenu.total > 0 ? nombre(contenu.total, 1) : ""
  return { ingredients, etapes, total }
}

// Poids total saisi : nombre positif en grammes, 0 si vide ; null si illisible.
function lireTotal(saisie: string): number | null {
  if (!saisie.trim()) return 0
  const valeur = lireQuantite(saisie)
  return typeof valeur === "number" && valeur > 0 ? valeur : null
}

// Les lignes vides sont ignorées.
export function contenuDepuis(lignes: Lignes): { ingredients: Ingredient[]; etapes: Etape[]; total: number } {
  const ingredients = lignes.ingredients
    .filter((l) => l.nom.trim())
    .map((l) => {
      const ingredient: Ingredient = { nom: l.nom.trim() }
      const quantite = lireQuantite(l.quantite)
      if (quantite !== undefined) ingredient.quantite = quantite
      if (l.unite.trim()) ingredient.unite = l.unite.trim()
      return ingredient
    })
  const etapes = lignes.etapes.filter((l) => l.texte.trim()).map((l) => ({ texte: l.texte.trim() }))
  return { ingredients, etapes, total: lireTotal(lignes.total) ?? 0 }
}

const classeBoutonAjout =
  "flex h-11 items-center gap-1.5 self-start rounded-xl border-0 bg-transparent px-1 text-[15px] font-semibold text-seigle"
const classeBoutonOrdre =
  "flex h-11 w-11 items-center justify-center rounded-lg border-0 bg-transparent text-sourdine hover:text-encre disabled:opacity-30"
const classeBoutonRetrait =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-0 bg-transparent text-sourdine hover:text-encre"

// Problème bloquant avant l'enregistrement : ingrédients en double ou référence introuvable.
export function verifierLignes(lignes: Lignes): string | null {
  if (lireTotal(lignes.total) === null) return "Le poids total doit être un nombre de grammes (par exemple 1620)."
  const { ingredients, etapes } = contenuDepuis(lignes)
  const vus = new Set<string>()
  for (const i of ingredients) {
    const cle = sansAccents(i.nom)
    if (vus.has(cle)) {
      return `L'ingrédient « ${i.nom} » apparaît deux fois : donne-leur des noms différents (par exemple « Farine T65 » et « Farine T80 »).`
    }
    vus.add(cle)
  }
  return problemesReferences(etapes, ingredients)[0] ?? null
}

export default function EditeurContenu({ lignes, onChange }: { lignes: Lignes; onChange: (l: Lignes) => void }) {
  const idBase = useId()
  const [aFocaliser, setAFocaliser] = useState<string | null>(null)
  const ingredientsCites = useMemo(() => contenuDepuis(lignes).ingredients, [lignes])
  const somme = useMemo(() => sommeGrammes(ingredientsCites), [ingredientsCites])
  const idIngredient = (cle: number) => `${idBase}-ingredient-${cle}`
  const idEtape = (cle: number) => `${idBase}-etape-${cle}`

  // Une ligne ajoutée (bouton ou Tab) reçoit le curseur dès qu'elle est affichée.
  useEffect(() => {
    if (aFocaliser === null) return
    document.getElementById(aFocaliser)?.focus()
    setAFocaliser(null)
  }, [aFocaliser])

  function ajouterIngredient() {
    const ligne = nouvelIngredient()
    setAFocaliser(idIngredient(ligne.cle))
    onChange({ ...lignes, ingredients: [...lignes.ingredients, ligne] })
  }

  function ajouterEtape() {
    const ligne = nouvelleEtape()
    setAFocaliser(idEtape(ligne.cle))
    onChange({ ...lignes, etapes: [...lignes.etapes, ligne] })
  }

  function majIngredient(cle: number, champ: "nom" | "quantite" | "unite", valeur: string) {
    let etapes = lignes.etapes
    if (champ === "nom") {
      // Renommer un ingrédient met à jour ses références dans les étapes.
      const ancien = lignes.ingredients.find((l) => l.cle === cle)?.nom ?? ""
      const homonyme = lignes.ingredients.some((l) => l.cle !== cle && memeNom(l.nom, ancien))
      if (ancien.trim() && valeur.trim() && !homonyme && !memeNom(ancien, valeur)) {
        etapes = etapes.map((e) => ({ ...e, texte: renommerReferences(e.texte, ancien, valeur.trim()) }))
      }
    }
    onChange({ ...lignes, ingredients: lignes.ingredients.map((l) => (l.cle === cle ? { ...l, [champ]: valeur } : l)), etapes })
  }

  // Déplace une étape d'un cran (sens -1 : vers le haut) ; le curseur la suit.
  function deplacerEtape(index: number, sens: -1 | 1) {
    const cible = index + sens
    if (cible < 0 || cible >= lignes.etapes.length) return
    const etapes = [...lignes.etapes]
    ;[etapes[index], etapes[cible]] = [etapes[cible], etapes[index]]
    setAFocaliser(idEtape(etapes[cible].cle))
    onChange({ ...lignes, etapes })
  }

  const majEtape = (cle: number, texte: string) =>
    onChange({ ...lignes, etapes: lignes.etapes.map((l) => (l.cle === cle ? { ...l, texte } : l)) })

  return (
    <>
      <section className="flex flex-col gap-2.5">
        <TitreSection>Ingrédients</TitreSection>
        <div className="flex gap-2 pr-[52px] text-[13px] font-medium text-sourdine" aria-hidden="true">
          <span className="flex-1">Ingrédient</span>
          <span className="w-20">Quantité</span>
          <span className="w-24">Unité</span>
        </div>
        {lignes.ingredients.map((ligne, i) => (
          <div key={ligne.cle} className="flex items-center gap-2">
            <input id={idIngredient(ligne.cle)} aria-label={`Ingrédient ${i + 1}`} value={ligne.nom}
              onChange={(e) => majIngredient(ligne.cle, "nom", e.target.value)}
              className={`${classeChamp} min-w-0 flex-1`} />
            <input aria-label={`Quantité de l'ingrédient ${i + 1}`} inputMode="decimal" value={ligne.quantite}
              onChange={(e) => majIngredient(ligne.cle, "quantite", e.target.value)}
              className={`${classeChamp} w-20! shrink-0 font-mono`} />
            <input aria-label={`Unité de l'ingrédient ${i + 1}`} value={ligne.unite} placeholder="g"
              onChange={(e) => majIngredient(ligne.cle, "unite", e.target.value)}
              onKeyDown={(e) => {
                // Tab depuis la dernière ligne remplie : on en ajoute une nouvelle.
                // Si elle est vide, Tab sort de la liste.
                const remplie = Boolean(ligne.nom.trim() || ligne.quantite.trim() || ligne.unite.trim())
                if (e.key === "Tab" && !e.shiftKey && i === lignes.ingredients.length - 1 && remplie) {
                  e.preventDefault()
                  ajouterIngredient()
                }
              }}
              className={`${classeChamp} w-24! shrink-0`} />
            {/* Hors tabulation : Tab enchaîne Ingrédient → Quantité → Unité → ligne suivante. */}
            <button type="button" tabIndex={-1} aria-label={`Retirer l'ingrédient ${i + 1}`} className={classeBoutonRetrait}
              onClick={() => onChange({ ...lignes, ingredients: lignes.ingredients.filter((l) => l.cle !== ligne.cle) })}>
              <IconeCroix />
            </button>
          </div>
        ))}
        <button type="button" className={classeBoutonAjout} onClick={ajouterIngredient}>
          <IconePlus /> Ajouter un ingrédient
        </button>

        <div className="flex flex-col gap-1.5 rounded-2xl border border-trait bg-carte p-3.5">
          <label htmlFor={`${idBase}-total`} className="text-sm font-medium text-encre">
            Poids total <span className="font-normal text-sourdine">(facultatif)</span>
          </label>
          <div className="flex items-center gap-2">
            <input id={`${idBase}-total`} inputMode="decimal" value={lignes.total} placeholder="1620"
              onChange={(e) => onChange({ ...lignes, total: e.target.value })}
              className={`${classeChamp} w-28! font-mono`} />
            <span className="text-[15px] text-sourdine">g</span>
          </div>
          <p className="m-0 text-sm leading-snug text-sourdine">
            Sert à calculer les quantités à partir d'un poids voulu. Il peut ne pas compter tous les ingrédients.
          </p>
          {/* Toujours proposé dès qu'un ingrédient est pesé en g ou kg, même si le total y est déjà égal. */}
          {somme > 0 && (
            <button type="button" onClick={() => onChange({ ...lignes, total: nombre(somme, 1) })}
              className="flex min-h-11 items-center gap-1.5 self-start border-0 bg-transparent p-0 text-left text-sm font-semibold text-seigle">
              Somme des ingrédients en g, kg ou sans unité : {nombre(somme, 1)} g · Utiliser
              {nombre(somme, 1) === lignes.total.trim() && <span className="font-normal text-sourdine">(déjà utilisée)</span>}
            </button>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <TitreSection>Étapes</TitreSection>
        <p className="m-0 text-sm leading-snug text-sourdine">
          Tape <kbd className="font-mono text-encre">@</kbd> ou utilise les boutons pour insérer un ingrédient ou une
          durée. Touche un bloc pour en prendre une fraction ou le modifier ; Retour arrière l'efface en entier.
          Les flèches ↑ ↓ (ou Alt+↑ / Alt+↓) changent l'ordre des étapes.
        </p>
        {lignes.etapes.map((ligne, i) => (
          <div key={ligne.cle} className="flex items-start gap-2">
            <span className="w-7 shrink-0 pt-3 font-mono text-sm text-seigle">{String(i + 1).padStart(2, "0")}</span>
            <EditeurEtape id={idEtape(ligne.cle)} numero={i + 1} texte={ligne.texte} ingredients={ingredientsCites}
              autresTextes={lignes.etapes.filter((l) => l.cle !== ligne.cle).map((l) => l.texte)}
              onChange={(texte) => majEtape(ligne.cle, texte)}
              onToucheLibre={(e) => {
                // Tab depuis la dernière étape remplie : on en ajoute une nouvelle.
                if (e.key === "Tab" && !e.shiftKey && i === lignes.etapes.length - 1 && ligne.texte.trim()) {
                  e.preventDefault()
                  ajouterEtape()
                }
                // Alt+↑ / Alt+↓ : déplacer l'étape.
                if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                  e.preventDefault()
                  deplacerEtape(i, e.key === "ArrowUp" ? -1 : 1)
                }
              }}
              actions={lignes.etapes.length > 1 && (
                <>
                  <button type="button" tabIndex={-1} aria-label={`Monter l'étape ${i + 1}`} disabled={i === 0}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => deplacerEtape(i, -1)}
                    className={classeBoutonOrdre}><IconeFleche sens="haut" /></button>
                  <button type="button" tabIndex={-1} aria-label={`Descendre l'étape ${i + 1}`} disabled={i === lignes.etapes.length - 1}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => deplacerEtape(i, 1)}
                    className={classeBoutonOrdre}><IconeFleche sens="bas" /></button>
                </>
              )} />
            <button type="button" tabIndex={-1} aria-label={`Retirer l'étape ${i + 1}`} className={classeBoutonRetrait}
              onClick={() => onChange({ ...lignes, etapes: lignes.etapes.filter((l) => l.cle !== ligne.cle) })}>
              <IconeCroix />
            </button>
          </div>
        ))}
        <button type="button" className={classeBoutonAjout} onClick={ajouterEtape}>
          <IconePlus /> Ajouter une étape
        </button>
      </section>
    </>
  )
}
