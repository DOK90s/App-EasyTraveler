# Serata dall’aeroporto

Dalla Home prova «Giorno 29 aeroporto di Edimburgo alle 18:30 con zaini, qualcosa di tranquillo». Servono una data univoca nella tappa e, per confermare, un alloggio confermato. Se mancano le date dell’alloggio controlla la corrispondenza manualmente. Il testo resta in memoria. Le voci confermate entrano nel normale archivio personale, inclusi eventuali backup scelti dall’utente.

Le durate iniziali sono spazi riservati in agenda, senza dati di percorrenza. La bozza copre una sola serata fino a prima di mezzanotte. Le correzioni usano gli esempi mostrati, anche in combinazione. Dopo la conferma le voci sono modificabili singolarmente in Agenda. Gli impegni senza durata sono controllati come punti temporali. Il residuo usa il budget locale e una stima manuale di soli extra. L’utente deve escludere importi già contabilizzati.

## Fonti candidate

Le richieste dal Cloud verso [Edinburgh Trams](https://edinburghtrams.com/stop/airport), [Lothian](https://www.lothianbuses.com/airport/) e [Transport Scotland](https://www.transport.gov.scot/) sono state bloccate. Non sono stati verificati servizi, tariffe, licenze di riuso o date di aggiornamento. Anche le verifiche di [OpenStreetMap](https://www.openstreetmap.org/copyright) per luoghi e ristoranti, della [policy Nominatim](https://operations.osmfoundation.org/policies/nominatim/) per geocodifica e di [OSRM](https://project-osrm.org/) per percorsi non sono riuscite. Nessuna integrazione online in questo modulo. La mappa mostra la sequenza logica, senza coordinate.

## Prove

Eseguire `node --test tests/*.cjs` e, con Playwright e Chromium disponibili, avviare `python3 -m http.server 8111` nella radice e lanciare `node tests/evening-browser.js`. Il browser usa un profilo isolato con dati sintetici e rete disattivata dopo l’installazione del service worker. Per le catture la barra di navigazione diventa statica per evitare che copra il contenuto. Le immagini mostrano la revisione con 15 minuti di ritardo, pioggia e 35 euro di extra ipotetici.

[Anteprima](agenda.png) · [Mappa](mappa.png)

## Consumo dati

In Assistente → Luoghi o Meteo cerca una città e scegli il risultato per salvare la copia della tappa. Ogni richiesta richiede conferma. La stima di 0,01 MB indica l'ordine di grandezza di un breve JSON, senza intestazioni né costi di connessione. I 16,5 MB del lettore corrispondono alla somma dei file del pacchetto completo prima della compressione HTTP. Non è un contatore del traffico. La scelta vale per la singola operazione. Installazione e aggiornamenti della PWA, backup e pagine esterne restano separati.

Aspetta il Wi-Fi salva un promemoria locale. Nessun controllo in background, nessun invio al cambio di rete. Tornare alla stessa funzione e confermare quando la connessione è adatta. Continua offline annulla la richiesta. L'orario di download indica quando la copia è stata acquisita. La data effettiva di aggiornamento del fornitore può essere ignota.

Con il server locale attivo eseguire anche `node tests/data-browser.js`. Il test simula le risposte dei servizi e lo stato della cache OCR.

## Ricerca e coordinate

Nell’anteprima aprire **Ristoranti, mappa e percorsi**. La città viene cercata su Open-Meteo / GeoNames. Una seconda conferma invia il centro selezionato a Overpass (OpenStreetMap) per un massimo complessivo di 300 elementi tra locali entro 900 m e aeroporti entro 35 km. Gli orari sono i tag originali, senza calcolo delle aperture. Un piccolo classificatore Naive Bayes addestrato su esempi italiani inclusi nell’app ordina le categorie caffè, ristorante e pasto veloce. Non interpreta liberamente una conversazione, non verifica prezzi e non interroga il web generico.

La copia della zona è locale ed eliminabile. Il grafico geografico proietta le coordinate su un piano locale senza sfondo cartografico. Le coordinate mancanti sono omesse. Per l’alloggio scegliere manualmente un punto, che può essere un incrocio vicino. La richiesta separata a OSRM invia solo le coordinate elencate. OSRM restituisce un itinerario in auto e una stima senza traffico. Nessuna modifica dell’Agenda. Il percorso è temporaneo. Le dimensioni indicate sono stime orientative, senza garanzia né limite di traffico. I server pubblici possono applicare limiti, bloccare CORS o essere indisponibili. Prima dell’uso commerciale rivalutare licenze e condizioni dei provider. Nessuna tariffa o corsa in tempo reale è importata.

Con il server su 8111 eseguire `node tests/geo-browser.js` per il flusso con dati simulati. Per la prova WebKitGTK eseguire `python3 tests/webkit-smoke.py` dalla radice e aprire http://127.0.0.1:8137/check in un profilo privato vuoto. Controllare nel log la richiesta /result?PASS. La prova copre l’arrivo, l’alloggio, il rinvio Wi-Fi e la conferma in Agenda. Non è una prova di Safari iOS.

## Modello generativo facoltativo

Dopo la ricerca di zona aprire **AI locale facoltativa**. Qwen3-0.6B sceglie un identificatore tra i primi nove locali elencati. Il modello lavora sulla preferenza e su nome, cucina e tipo di locale. L’app mostra esclusivamente il record corrispondente. Non è una chat generativa generale, non verifica prezzi e non modifica il viaggio. La ricerca web è limitata ai servizi espliciti del planner. L’ordinamento leggero resta disponibile senza modello.

La prima attivazione richiede il consenso al download di circa 408 MB (modello Unsloth GGUF 396.705.472 byte e motore wllama). È possibile fornire il file locale della stessa revisione. Il motore resta necessario. Richiede service worker attivo, memoria e spazio sufficienti. Safari può eliminare la cache o terminare la pagina per uso di memoria. La cache è separata dai dati di viaggio. Il pulsante di rimozione elimina il pacchetto AI.

Test Chromium con file locale verificato tramite digest e consegna HTTP del modello simulata: `QWEN_FILE=/percorso/Qwen3-0.6B-Q4_K_M.gguf node tests/guide-browser.js`. Il test usa un profilo temporaneo, esegue inferenza reale due volte, la seconda senza rete. Modello di prova ottenuto dai cinque frammenti npm tripilot-model-qwen-part-1 … 5 versione 0.1.0-alpha.1. Riferimento e digest in local-guide.js. Licenze in vendor/wllama e vendor/LICENSE-Apache-2.0.txt.

## Verifica dei servizi reali

Con il server di prova su localhost:8111, `node tests/live-browser.js` esegue cinque richieste esplicite da Chromium, usando il nome Edimburgo e coordinate pubbliche di prova. Richiede accesso a Open-Meteo, Wikipedia, Overpass e OSRM. Non usa risposte simulate, chiavi o prenotazioni. Un errore di rete produce FAIL anche quando l’app dispone di una copia locale. Il controllo non verifica tariffe o corse live. La ricerca di zona riserva 285 risultati ai locali e 15 agli aeroporti.

## Beta privata e GitHub Actions

Il workflow EasyTraveler beta usa un runner standard ubuntu-latest solo sul branch feature/easytraveler-v5.8 di un repository pubblico. Non pubblica il sito e non usa segreti. Se GitHub blocca l’avvio per motivi amministrativi, nessun test di quel job è eseguito.

Per preparare la beta creare una cartella dist vuota fuori dal repository ed eseguire `python3 tests/beta-build.py /percorso/dist`. Il pacchetto contiene un pannello di prova separato e blocca le connessioni al backend di produzione. La beta è destinata a dati fittizi, con origine distinta dalla PWA principale. Su Safari aprire il pannello EasyTraveler Beta, creare il viaggio di prova, rivedere la proposta e confermare. Provare la riapertura in modalità aereo dopo avere verificato la cache. Il pulsante di diagnostica contatta i cinque servizi pubblici dal dispositivo ed espone i risultati soltanto nella pagina. Non prova le tariffe. Per i prezzi confrontare direttamente i siti ufficiali di Edinburgh Trams e Lothian Buses e registrare la fonte con data e ora in Trasporti.

## Controlli di affidabilità

Eseguire anche `node tests/resilience-browser.js` e `node tests/beta-panel-browser.js` sul server locale. Il primo verifica HTTP 429 simulato, offline e prezzo manuale con link e data. Il secondo esegue il pannello della beta con servizi simulati e controlla che vengano ripetute solo le richieste fallite. Il test geo simula anche HTTP 503. Le copie conservate riportano la località e l'ora di scaricamento. Una ricerca di città resta temporanea. In mancanza di dati si può continuare con il planner locale. Se il percorso fallisce resta il tratteggio tra i punti. Cambiare coordinate invalida il disegno.

La data della tariffa è dichiarata da chi la inserisce, nell'ora locale del dispositivo. In assenza della data si usa il momento dell'inserimento. I link dei gestori sono riferimenti da consultare online. Nessuna tariffa viene importata, convertita o sottratta dal budget. La diagnosi distingue una risposta HTTP dal mancato collegamento. Il browser da solo non consente di attribuire con certezza un errore generico a CORS, rete, proxy o disponibilità del servizio.
