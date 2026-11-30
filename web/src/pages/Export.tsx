import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router"
import ChoixCoefficient from "../components/ChoixCoefficient"
import { Chargement, Erreur, LienRetour, Page, classeBoutonPrincipal, classeBoutonSecondaire } from "../components/Commun"
import { IconePartage } from "../components/Icones"
import TexteEtape from "../components/TexteEtape"
import { ficheEnTexte, nomDeFichier, telecharger } from "../lib/export"
import { lireCoefficient, nombre, quantiteTexte } from "../lib/format"
import { messageErreur, pb } from "../lib/pb"
import type { Recette } from "../lib/types"

// Exporter une recette : impression / PDF, partage du texte, fichier Markdown.
export default function Export() {
  const { id = "" } = useParams()
  const [parametres, setParametres] = useSearchParams()
  const coefficient = lireCoefficient(parametres.get("coef")) ?? 1
  const [recette, setRecette] = useState<Recette | null>(null)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState("")

  useEffect(() => {
    pb.collection("recettes").getOne<Recette>(id, { expand: "version_courante" })
      .then(setRecette)
      .catch((err) => setErreur(messageErreur(err)))
  }, [id])

  const version = recette?.expand?.version_courante
  if (!recette || !version) {
    return (
      <Page>
        <LienRetour vers={`/recettes/${id}`}>Recette</LienRetour>
        {erreur ? <Erreur message={erreur} /> : <Chargement />}
      </Page>
    )
  }

  const ingredients = version.ingredients ?? []
  const etapes = version.etapes ?? []
  const total = ingredients.length > 0 ? version.total ?? 0 : 0
  const fiche = { nom: recette.nom, numero: version.numero, ingredients, etapes, coefficient, total }
  const changerCoefficient = (valeur: number) =>
    setParametres((p) => {
      if (valeur === 1) p.delete("coef")
      else p.set("coef", String(valeur))
      return p
    }, { replace: true })

  async function partager() {
    const texte = ficheEnTexte(fiche, false)
    try {
      if (navigator.share) {
        await navigator.share({ title: recette!.nom, text: texte })
        return
      }
      await navigator.clipboard.writeText(texte)
      setMessage("Texte de la recette copié : tu peux le coller où tu veux.")
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      setMessage("Le partage n'est pas disponible ici : utilise plutôt le fichier .md.")
    }
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 print:hidden">
        <LienRetour vers={`/recettes/${id}${coefficient !== 1 ? `?coef=${coefficient}` : ""}`}>{recette.nom}</LienRetour>
        <h1 className="m-0 font-titre text-[30px] leading-tight font-bold">Exporter</h1>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-sourdine">Quantités</span>
          <ChoixCoefficient valeur={coefficient} onChange={changerCoefficient} total={total} />
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => window.print()} className={classeBoutonPrincipal}>
            Imprimer ou enregistrer en PDF
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={partager} className={classeBoutonSecondaire}>
              <IconePartage /> Partager
            </button>
            <button type="button" className={classeBoutonSecondaire}
              onClick={() => telecharger(`${nomDeFichier(recette.nom)}.md`, ficheEnTexte(fiche, true), "text/markdown;charset=utf-8")}>
              Fichier .md
            </button>
          </div>
          {message && <p role="status" className="m-0 text-sm text-encre-douce">{message}</p>}
        </div>
        <span className="text-sm font-medium text-sourdine">Aperçu</span>
      </div>

      {/* La fiche elle-même : c'est ce qui s'imprime. */}
      <article className="flex flex-col gap-5 rounded-2xl border border-trait bg-carte p-5 print:border-0 print:p-0">
        <header className="flex flex-col gap-1">
          <h2 className="m-0 font-titre text-[28px] leading-tight font-bold">{recette.nom}</h2>
          <span className="text-sm text-sourdine">
            Version {version.numero}{coefficient !== 1 && ` · quantités ×${nombre(coefficient)}`}
          </span>
        </header>
        <section className="flex flex-col gap-2">
          <h3 className="m-0 font-titre text-lg font-semibold">Ingrédients</h3>
          <ul className="m-0 flex list-none flex-col p-0">
            {ingredients.map((i, n) => (
              <li key={n} className="flex justify-between gap-3 border-b border-[#ecebe7] py-2 last:border-b-0">
                <span>{i.nom}</span>
                <span className="font-mono">{quantiteTexte(i, coefficient)}</span>
              </li>
            ))}
          </ul>
          {total > 0 && (
            <p className="m-0 flex justify-between gap-3 border-t border-trait pt-2 font-medium">
              <span>Poids total</span>
              <span className="font-mono">{nombre(total * coefficient, 1)} g</span>
            </p>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="m-0 font-titre text-lg font-semibold">Étapes</h3>
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-6 marker:font-mono marker:text-seigle">
            {etapes.map((e, n) => (
              <li key={n} className="leading-relaxed whitespace-pre-line">
                <TexteEtape texte={e.texte} ingredients={ingredients} coefficient={coefficient} />
              </li>
            ))}
          </ol>
        </section>
      </article>
    </Page>
  )
}
