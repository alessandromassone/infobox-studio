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

## Progetti

Da **Projects** scegliere un tipo sotto **New project** per partire da una scheda vuota. **Open project** mostra il lavoro già iniziato. **Open** riapre il progetto disponibile sul dispositivo e **Open a copy** apre una scheda condivisa come copia modificabile. L’editor salva automaticamente e indica quando la scheda è pubblica.

Le modifiche vengono salvate in Supabase e nel browser. Su uno stesso browser, aprire di nuovo una propria scheda continua ad aggiornare il suo progetto condiviso. Quando due versioni entrano in conflitto, **Make a copy** permette di conservare il proprio lavoro in un progetto distinto. I lavori precedenti rimangono accessibili dalla schermata **Projects** sul browser in cui erano stati salvati.

In **Project options**, **Download backup** esporta un JSON modificabile. **Import backup** lo riapre dalla schermata **Projects**. Quando entrambi i salvataggi falliscono, l’editor propone subito il download del backup. Le schede oltre il limite di 3 MiB si possono conservare nel browser e trasferire come file.

Per un altro ambiente applicare la [migrazione della libreria condivisa](supabase/migrations/20261215140000_create_shared_infobox_drafts.sql) e impostare `SUPABASE_URL` e `SUPABASE_SECRET_KEY` sul server. L’app può recuperare progetti sincronizzati con la [libreria precedente](supabase/migrations/20261215120000_create_projects.sql) se nel browser è ancora attiva la sessione originale e sono impostate le variabili pubbliche dello stesso Supabase.

## Esportazione

**Download PDF** esporta la scheda a pagina singola, con altezza proporzionale e larghezza predefinita di 90 mm. Il menu permette di cambiare la larghezza, scaricare un JPEG o usare la finestra di stampa del browser. Il PDF conserva il testo come testo e incorpora i font dove il motore di stampa lo consente. La risoluzione di stampa delle fotografie dipende dall’immagine originale e dalla larghezza impostata.

Le immagini da URL devono permettere al browser di scaricarle. Se il sito remoto limita il download, caricare un file dal dispositivo oppure usare **Print from browser**.

## Google Docs e Claude

1. Collegare [Google Drive](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors) a Claude. Nella pagina **Connectors**, aggiungere [il connettore personalizzato](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) **Infobox Studio**, con URL `https://infobox-studio.vercel.app/mcp` e metodo **No sign-in**. Nei piani Team o Enterprise, l’aggiunta avviene dalle impostazioni dell’organizzazione.
2. Dare a Claude il link del Google Doc e chiedere di creare una scheda con Infobox Studio. Per esempio, «Leggi questo documento, crea un'infobox di battaglia con Infobox Studio, lascia vuoti i dati che mancano e dammi il link della bozza».
3. Aprire il link. La scheda è disponibile in **Projects**. Le modifiche vengono salvate automaticamente e **Download PDF** esporta la grafica con testo vettoriale.

Il connettore MCP usa Streamable HTTP. `get_infobox_schema` descrive i campi per `biography`, `election` o `battle`. `create_infobox_draft` accetta `{ document: { kind, title, ... } }` e restituisce `url`, `expiresAt`, `kind` e `title`. Per le immagini si usano URL HTTPS diretti, come quelli forniti nel documento, o risorse locali `/presets/`.

Chiunque abbia il link della bozza può importarla per 24 ore. Supabase conserva i campi estratti in una tabella dedicata alle bozze temporanee. Le bozze scadute diventano inaccessibili e vengono rimosse alla creazione di una nuova bozza. Per configurare un altro ambiente applicare la [migrazione del connettore](supabase/migrations/20261215130000_create_connector_drafts.sql) e impostare `SUPABASE_URL` e `SUPABASE_SECRET_KEY` sul server. Impostare anche `INFOBOX_ORIGIN` per un deployment su un dominio diverso. Vite espone lo stesso endpoint MCP in locale su `http://localhost:5173/mcp` quando usa la porta predefinita. I test del protocollo si eseguono con `npm test`.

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
