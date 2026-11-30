/// <reference path="../pb_data/types.d.ts" />

// Poids total d'une version (ou d'un essai), en grammes, saisi par l'utilisateur :
// il ne compte pas forcément tous les ingrédients. 0 = non renseigné.
// Il sert à calculer le coefficient à partir d'un poids voulu.

migrate((app) => {
  for (const nom of ["versions", "essais"]) {
    const collection = app.findCollectionByNameOrId(nom)
    collection.fields.add(new Field({ name: "total", type: "number", min: 0 }))
    app.save(collection)
  }
}, (app) => {
  for (const nom of ["versions", "essais"]) {
    const collection = app.findCollectionByNameOrId(nom)
    collection.fields.removeByName("total")
    app.save(collection)
  }
})
