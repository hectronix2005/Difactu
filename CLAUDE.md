# Difactu

Sitio estático (`src/`) en GitHub Pages: https://hectronix2005.github.io/Difactu/
Unir a `main` despliega solo (`.github/workflows/deploy.yml`).

## Versiones y rollback

- **Etiqueta:** tras la sonda en verde (`bin/sonda`), el workflow crea `vAAAA.MM.DD-N` (fecha de Bogotá) y su Release.
  Producción dice qué sirve en `/version.json`.
- **Artefacto de cada versión:** la etiqueta de git; el rollback reconstruye el sitio desde ella. No hay imágenes.
- **Copias de base:** no hay base de datos.
- `bin/rollback --seco`: dice qué haría y comprueba la etiqueta, sin tocar nada.
- `bin/rollback [versión]`: republica esa versión (o la anterior). Necesita `gh` con permiso sobre el repo.
- **Automático:** si la sonda falla tras un despliegue, el workflow lanza el rollback una vez y queda en error
  (salvo que `main` ya tenga un commit más nuevo: entonces deja que ese se publique).
  Desde CI no se avisa a la flota; queda el correo de GitHub por el workflow fallido.
- **No hace:** no revierte `main` (el siguiente push vuelve a publicar su contenido: hay que corregirlo o revertirlo)
  ni restaura lo que el editor `admin.js` guarda en el navegador de cada persona.
