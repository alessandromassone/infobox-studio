# Infobox Studio

Editor in inglese per infobox enciclopediche. Implementazione indipendente di editor per biografie, elezioni e battaglie. I riferimenti funzionali sono [Infobox Builder](https://github.com/Ishancorp/wikipedia-infobox-builder) e [Wikibox di N. Bellok](https://n.bellok.de/wikibox/).

## Avvio locale

Richiede Node.js 22.17 o successivo della serie 22. Per il download diretto dei file, il server locale usa Google Chrome o Chromium. Se il browser è installato in un percorso diverso da quello standard, impostare `CHROME_PATH` con il percorso dell’eseguibile.

```sh
npm ci
npm run dev
```

Per verificare la build compilata con lo stesso servizio di esportazione:

```sh
npm run build
npm run preview
```

Aprire l’URL indicato da Vite. Servire solo la cartella `dist` permette di usare l’editor e la stampa dal browser. Il download diretto richiede l’endpoint Node che esegue Chrome.

## Vercel

Il progetto usa Vite per l’interfaccia e una funzione Node per l’esportazione. La funzione usa Chromium incluso nel deployment, con le risorse contenute nei preset o caricate dal browser prima della richiesta. La configurazione è in `vercel.json`.

```sh
npx vercel deploy --prod
```

Per download che superano il limite della richiesta Vercel, ridurre i file o usare **Print from browser**.

## Uso

- **Biografia** — partire dall’esempio di Ada Lovelace, svuotare la scheda o aggiungere i modelli per dati personali, cariche politiche e servizio militare. Sono disponibili testi formattati, date, gruppi, elenchi, titoli di sezione, collegamenti e immagini.
- **Elezione** — gestire colonne e righe, spostare una riga a tutta larghezza, inserire ritratti, colori di partito, navigazione tra elezioni e mappa dei risultati.
- **Battaglia** — partire da una scheda vuota o da Okinawa, Somme, Poltava, Lützen (1813), Costantinopoli o Lützen (1632). Modificare le intestazioni, gestire fino a tre schieramenti e inserire unità, effettivi, perdite, vittime civili e modifiche territoriali. Per le singole voci si possono impostare formattazione, rientro, bandiera e, per i comandanti, stato. Il punto sulla mappa si sposta trascinandolo, con i tasti freccia o dai campi X e Y.

I campi si possono aggiungere con il pulsante oppure trascinare. **Link style** applica l’aspetto di un collegamento al testo selezionato. Si può inserire anche `[[testo]]` direttamente. **Card width** imposta l’impaginazione dell’anteprima e della grafica da esportare. **Expand** amplia il pannello a destra su desktop.

Nelle battaglie, **Standardize flags** le allinea senza alterarne le proporzioni. Si possono usare anche le altezze individuali. In **Casualties and losses** si può passare a una colonna unica, compilare un riepilogo o conservare le colonne e aggiungere un totale. Entrambe le disposizioni mantengono le rispettive voci. Il sostegno in combattimento e quello non in combattimento si aggiungono dentro la colonna di ogni fazione. [Anni di piombo](https://en.wikipedia.org/wiki/Years_of_Lead_(Italy)) · [Battaglia di al-Yaarubiyah](https://en.wikipedia.org/wiki/Battle_of_al-Yaarubiyah)

## Bozze e libreria progetti

Le bozze si salvano automaticamente in IndexedDB, comprese le immagini caricate, e si riaprono nel browser allo stesso indirizzo. La libreria conserva separatamente i progetti aggiunti con **Save project**. Se due schede salvano versioni concorrenti della stessa bozza, la versione sostituita viene recuperata nella libreria.

**Sync to cloud** copia i progetti salvati in Supabase su richiesta. L’accesso anonimo identifica il browser e le policy RLS isolano i progetti. Conservare i dati del sito per mantenere l’accesso a quella libreria cloud. La libreria locale funziona anche senza configurazione Supabase.

Per un altro ambiente, impostare `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` come in [`.env.example`](.env.example). La [migrazione SQL](supabase/migrations/20261215120000_create_projects.sql) crea la tabella e le policy. Abilitare **Allow anonymous sign-ins** in Supabase Auth.

## Esportazione

**Download PDF** esporta la scheda a pagina singola, con altezza proporzionale e larghezza predefinita di 90 mm. Il menu permette di cambiare la larghezza, scaricare un JPEG o usare la finestra di stampa del browser. Il PDF conserva il testo come testo e incorpora i font dove il motore di stampa lo consente. La risoluzione di stampa delle fotografie dipende dall’immagine originale e dalla larghezza impostata.

Le immagini da URL devono permettere al browser di scaricarle. Se il sito remoto limita il download, caricare un file dal dispositivo oppure usare **Print from browser**.

## Fonti delle immagini predefinite

I dati delle battaglie sono esempi sintetici da adattare alla scheda. Le mappe mantengono il credito anche nella didascalia esportata.

- Ritratto di Ada Lovelace, Alfred Edward Chalon. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ada_Lovelace_portrait.jpg)
- Okinawa, fotografia del Corpo dei Marines degli Stati Uniti. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ww2_158.jpg)
- Mappa di localizzazione del Giappone, Maximilian Dörrbecker, CC BY-SA 3.0. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Japan_location_map_with_side_map_of_the_Ryukyu_Islands.svg) · [Licenza](https://creativecommons.org/licenses/by-sa/3.0/)
- Mappa della Somme, versione SVG di Grandiose, carta originale dell’esercito statunitense e riquadro di Giro720, CC BY-SA 3.0. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Map_of_the_Battle_of_the_Somme,_1916.svg) · [Licenza](https://creativecommons.org/licenses/by-sa/3.0/)
- Poltava, Denis Martens il Giovane. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Marten%27s_Poltava.jpg)
- Lützen (1813), Andreas Fleischmann. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Battle_of_Lutzen_1813_by_Fleischmann.jpg)
- Lützen (1632), Carl Wahlbom. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Battle_of_Lutzen.jpg)
- Costantinopoli, miniatura del XV secolo, Bibliothèque nationale de France. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Constantinople_1453.jpg)
- Ritratti dei candidati e mappa delle elezioni statunitensi del 2008. [Barack Obama](https://commons.wikimedia.org/wiki/File:Obama_portrait_crop.jpg) · [John McCain](https://commons.wikimedia.org/wiki/File:John_McCain_official_portrait_2009_(cropped).jpg) · [Mappa di Gage](https://commons.wikimedia.org/wiki/File:ElectoralCollege2008.svg)
- Bandiere dei modelli. [Stati Uniti, 50 stelle](https://commons.wikimedia.org/wiki/File:Flag_of_the_United_States.svg) · [Stati Uniti](https://commons.wikimedia.org/wiki/File:Flag_of_the_United_States_(1912-1959).svg) · [Regno Unito](https://commons.wikimedia.org/wiki/File:Flag_of_the_United_Kingdom.svg) · [Francia](https://commons.wikimedia.org/wiki/File:Flag_of_France.svg) · [Giappone](https://commons.wikimedia.org/wiki/File:Flag_of_Japan_(1870%E2%80%931999).svg) · [Impero bizantino](https://commons.wikimedia.org/wiki/File:Byzantine_imperial_flag,_14th_century,_square.svg)
