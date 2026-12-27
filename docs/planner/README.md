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
