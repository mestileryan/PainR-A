import { formatDuree } from "./durees"
import { nombre, quantiteTexte } from "./format"
import { pb } from "./pb"
import { decouperEtape, libellePortion, quantiteReference } from "./references"
import type { Essai, Etape, Fournee, Ingredient, Recette, Version } from "./types"

// Une étape en texte simple : « Verser Eau (⅓ · 140 g), pétrir 10 min ».
export function etapeEnTexte(texte: string, ingredients: Ingredient[], coefficient = 1): string {
  return decouperEtape(texte, ingredients).map((m) => {
    if (m.type === "texte") return m.texte
    if (m.type === "duree") return formatDuree(m.secondes)
    if (!m.ingredient || m.portion === null) return m.nom
    const quantite = quantiteReference(m.ingredient, m.portion, coefficient)
    const portion = m.portion !== 1 ? `${libellePortion(m.portion)} · ` : ""
    return quantite ? `${m.ingredient.nom} (${portion}${quantite})` : m.ingredient.nom
  }).join("")
}

interface Fiche {
  nom: string
  numero: number
  ingredients: Ingredient[]
  etapes: Etape[]
  coefficient: number
  total?: number
}

// La recette en texte : Markdown pour un fichier, texte simple pour un partage (messagerie, mail).
export function ficheEnTexte({ nom, numero, ingredients, etapes, coefficient, total = 0 }: Fiche, markdown: boolean): string {
  const titre = (t: string, niveau: 1 | 2) => (markdown ? `${"#".repeat(niveau)} ${t}` : niveau === 1 ? t.toUpperCase() : t)
  const lignes = [
    titre(nom, 1),
    "",
    `Version ${numero}${coefficient !== 1 ? ` · quantités ×${nombre(coefficient)}` : ""}`,
    "",
    titre("Ingrédients", 2),
    ...ingredients.map((i) => {
      const quantite = quantiteTexte(i, coefficient)
      return `- ${i.nom}${quantite ? ` : ${quantite}` : ""}`
    }),
    ...(total > 0 && ingredients.length > 0 ? ["", `Poids total : ${nombre(total * coefficient, 1)} g`] : []),
    "",
    titre("Étapes", 2),
    ...etapes.map((e, i) => `${i + 1}. ${etapeEnTexte(e.texte, ingredients, coefficient)}`),
  ]
  return lignes.join("\n") + "\n"
}

export function telecharger(nomFichier: string, contenu: string, type: string) {
  const lien = document.createElement("a")
  lien.href = URL.createObjectURL(new Blob([contenu], { type }))
  lien.download = nomFichier
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000)
}

// Nom de fichier sans accents ni caractères spéciaux : « Pain de campagne » → « pain-de-campagne ».
export const nomDeFichier = (texte: string) =>
  texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recette"

// Sauvegarde complète du livret (sans les fichiers photo, qui restent sur le serveur).
export async function sauvegardeLivret(): Promise<string> {
  const [recettes, versions, essais, fournees] = await Promise.all([
    pb.collection("recettes").getFullList<Recette>({ sort: "created" }),
    pb.collection("versions").getFullList<Version>({ sort: "recette,numero" }),
    pb.collection("essais").getFullList<Essai>({ sort: "recette,numero" }),
    pb.collection("fournees").getFullList<Fournee>({ sort: "recette,date" }),
  ])
  const sansMeta = <T extends object>(r: T) => {
    const copie = { ...r } as Record<string, unknown>
    delete copie.collectionId
    delete copie.collectionName
    delete copie.expand
    return copie
  }
  return JSON.stringify({
    application: "PainR&D",
    exporte_le: new Date().toISOString(),
    recettes: recettes.map(sansMeta),
    versions: versions.map(sansMeta),
    essais: essais.map(sansMeta),
    fournees: fournees.map(sansMeta),
  }, null, 2)
}
