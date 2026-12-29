/**
 * Shared component families — Romanian. Mirrors
 * `catalogs/en/shared-components.ts` key for key; see that file for
 * the family map and the raw technical plane (`{{ns.*}}` references,
 * claim/algorithm names, key caps and glyphs, format examples). Mints:
 * variabilă = variable; mediu = environment; colecție = collection;
 * secret = secret; generator = generator; sferă = scope; referință =
 * reference; învechit = stale; captură = capture; doc = dock;
 * fereastră de instrumente = tool window; cuprins = table of contents;
 * parametru = parameter; directivă = directive; simulare / simulat =
 * mock; injectare = inject; eliminare = drop; înlocuire = replace;
 * suprascriere = override (Live). JWT part names (Header / Payload /
 * Signature) and header field names ride raw — RFC vocabulary; the
 * head noun carries them into prose (editorul JWT, valoarea JSON,
 * parametrii URL, directivele CSP). The two peer-execute notices quote
 * the Backup and Sync › Your devices row labels — the ro settings file
 * quotes THESE values verbatim when it lands („Permiteți browserelor
 * acestui dispozitiv să trimită cereri”, „Permiteți altor dispozitive
 * conectate să trimită cereri”, „Copie de rezervă și sincronizare ›
 * Dispozitivele dvs.”).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Editare valoare',
  'shared.templateInput.showValue': 'Afișare valoare',
  'shared.templateInput.hideValue': 'Ascundere valoare',
  'shared.templateInput.clearValue': 'Golire valoare',
  'shared.templateInput.unresolvedDot': 'Conține o variabilă nerezolvată',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Creare variabilă „{name}”',
  'shared.templateInput.createNamedInScope': 'Creare variabilă „{name}” în {scope}',
  'shared.templateInput.noMatches': 'Nicio potrivire',
  'shared.templateInput.footerNavigate': '↑↓ navigare',
  'shared.templateInput.footerSelect': '↵ selectare',
  'shared.templateInput.footerClose': 'esc închidere',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': 'Capturată la rulare',
  'shared.templateInput.totpPreview': 'TOTP {digits} cifre · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits} cifre · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(gol)',
  'shared.templateInput.staleBadge': 'învechită',
  'shared.templateInput.needsRerunBadge': 'necesită rerulare',
  'shared.templateInput.disabledBadge': 'dezactivată',
  // Namespace-scaffold / reserved rows: core mints the English subtitle
  // for its own (locale-free) plane; the UI resolves these keys from the
  // row's kind + scope instead of rendering core's copy.
  'shared.templateInput.scaffold.vault': 'Adăugare secret',
  'shared.templateInput.scaffold.env': 'Adăugare variabilă de mediu',
  'shared.templateInput.scaffold.collection': 'Adăugare variabilă de colecție',
  'shared.templateInput.scaffold.workspace': 'Adăugare variabilă de spațiu de lucru',
  'shared.templateInput.scaffold.dynamic': 'Generatoare încorporate — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': 'Valorile apelului — method, path, headers, …',
  'shared.templateInput.reservedFile': 'Referințele la fișiere vor fi disponibile în curând',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Introduceți valoarea',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'Nicio valoare – segmentul se trimite așa cum este scris',
  'shared.templateInput.pathParam.unresolved':
    'O referință din interior nu are valoare – se trimite așa cum este scrisă',
  'shared.templateInput.pathParam.resolved': 'Înlocuiește segmentul :name la trimitere',
  'shared.templateInput.foundIn': 'Găsită în:',
  'shared.templateInput.scopeFixedTooltip':
    'Sfera este fixată de prefixul {prefix} — editați referința pentru a o schimba.',
  'shared.templateInput.addToScope': 'Adăugare la: {scope}',
  'shared.templateInput.addToPickScope': 'Adăugare la: alegeți sfera',
  'shared.templateInput.resolvedDefault': 'Rezolvată: implicit',
  'shared.templateInput.resolvedDefaultNoEnv': 'Rezolvată: implicit (niciun mediu activ)',
  'shared.templateInput.noActiveEnvHint':
    'Niciun mediu selectat — alegeți unul din comutatorul de medii pentru a adăuga o variabilă de mediu.',
  'shared.templateInput.noCollectionHint':
    'Nicio colecție activă — deschideți o colecție pentru a adăuga o variabilă de colecție.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Mediu · {name}',
  'shared.templateInput.scope.collectionNamed': 'Colecție · {name}',
  'shared.templateInput.scope.workspace': 'Spațiu de lucru',
  'shared.templateInput.scope.stepNamed': 'Pas · {capture}',
  'shared.templateInput.scope.fileNamed': 'Fișier · {name}',
  'shared.templateInput.scope.dynamic': 'Dinamică',
  'shared.templateInput.scope.unresolved': 'Nerezolvată',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Mediu',
  'shared.templateInput.createScope.collection': 'Colecție',
  'shared.templateInput.createScope.workspace': 'Spațiu de lucru',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'niciun mediu activ',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Referință goală',
  'shared.templateInput.unresolved.unknownNamespace': 'Spațiu de nume necunoscut',
  'shared.templateInput.unresolved.dynamic':
    'Nu există niciun generator încorporat cu acest nume. Alegeți unul din lista de sugestii {{dynamic.…}}.',
  'shared.templateInput.unresolved.step': 'Se rezolvă doar cât timp rulează un lanț de flux de lucru Live.',
  'shared.templateInput.unresolved.envNotSet': 'Nu este setată în mediul „{name}”.',
  'shared.templateInput.unresolved.noActiveEnv': 'Niciun mediu activ nu este selectat.',
  'shared.templateInput.unresolved.notDefined': 'Nu este definită în nicio sferă.',
  'shared.templateInput.live.filledBy': 'Completată de:',
  'shared.templateInput.live.step': 'pasul {id}',
  'shared.templateInput.live.noVariable': 'Niciun flux de lucru nu o completează încă.',
  'shared.templateInput.live.notRun': 'Nu a rulat încă.',
  'shared.templateInput.live.notRunInEnvironment': 'Nu a rulat încă în {name}.',
  'shared.templateInput.live.notRunNoEnvironment': 'Nu a rulat încă fără un mediu.',
  'shared.templateInput.live.running': 'Rulează acum.',
  'shared.templateInput.live.failed': 'Ultima rulare a eșuat.',
  'shared.templateInput.live.noValue': 'Ultima rulare nu a găsit nicio valoare pentru această captură.',
  'shared.templateInput.live.variableOff': 'Variabila este oprită.',
  'shared.templateInput.live.workflowOff': 'Fluxul de lucru este oprit.',
  'shared.templateInput.live.workflowUnfinished': 'Fluxul de lucru nu poate rula încă.',
  'shared.templateInput.live.workflowMissing': 'Fluxul de lucru care o completa nu mai există.',
  'shared.templateInput.live.overridden': 'Suprascrisă manual. Valoarea fluxului de lucru nu este folosită.',
  'shared.templateInput.live.override': 'Suprascriere…',
  'shared.templateInput.live.clearOverride': 'Eliminare suprascriere',
  'shared.templateInput.live.runAgain': 'Rulare din nou',
  'shared.templateInput.call.filledByCall': 'Se completează la fiecare apel la care răspunde mockul.',
  'shared.templateInput.call.noMember': 'Nu numește nicio valoare a apelului, așa că rămâne cum este scrisă.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Alegeți o sferă din „Adăugare la”',
  'shared.templateInput.save.totpInVaultEditor': 'Secretele TOTP se editează în editorul Vault',
  'shared.templateInput.save.vaultKindChanged': 'Tipul intrării Vault s-a schimbat între timp',
  'shared.templateInput.save.notEditable': 'Nu poate fi editată',
  'shared.templateInput.save.noActiveEnv': 'Niciun mediu activ',
  'shared.templateInput.save.noCollection': 'Nicio colecție în context',
  'shared.templateInput.save.saved': 'Salvat',
  'shared.templateInput.save.duplicateName': 'O variabilă cu acest nume există deja în această sferă.',
  'shared.templateInput.save.notFound': 'Variabila nu a fost găsită — este posibil să fi fost ștearsă.',
  'shared.templateInput.save.failed': 'Salvarea a eșuat',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Setare ca variabilă',
  'shared.templateInput.setAsNewVariable': 'Setare ca variabilă nouă',
  'shared.templateInput.variableName': 'Numele variabilei',
  'shared.templateInput.variableValue': 'Valoarea variabilei',
  'shared.templateInput.valuePlaceholder': 'Valoare',
  'shared.templateInput.menu.cut': 'Decupare',
  'shared.templateInput.menu.paste': 'Lipire',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Decodat',
  'shared.valueEditors.encodedPreview': 'Previzualizare codată',
  'shared.valueEditors.cannotEncode': 'Nu se poate coda — valoarea editată nu este validă pentru acest tip',
  'shared.valueEditors.encodedCopied': 'Valoarea codată a fost copiată în clipboard',
  'shared.valueEditors.copyFailed': 'Copierea în clipboard a eșuat',
  'shared.valueEditors.openAsDocument': 'Deschidere ca document',
  'shared.valueEditors.decode': 'Decodare',
  'shared.valueEditors.decodeChipView': 'Vizualizare decodată — {title}',
  'shared.valueEditors.decodeChipEdit': 'Decodare și editare — {title}',
  'shared.valueEditors.editJwt': 'Editare JWT',
  'shared.valueEditors.viewJwt': 'Vizualizare JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Valoare decodată',
  'shared.valueEditors.glance.openTab': 'Deschidere în filă nouă',
  'shared.valueEditors.glance.openModal': 'Deschidere ca fereastră modală',
  'shared.valueEditors.glance.moreClaims': 'încă {count}',
  'shared.valueEditors.glance.signatureElided':
    'Semnătura nu este afișată — deschideți documentul sau fereastra modală pentru tokenul complet.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Nume',
  'shared.valueEditors.grid.key': 'Cheie',
  'shared.valueEditors.grid.value': 'Valoare',
  'shared.valueEditors.grid.flag': 'indicator',
  'shared.valueEditors.grid.ariaNamePairs': 'Perechi nume/valoare',
  'shared.valueEditors.grid.ariaKeyPairs': 'Perechi cheie/valoare',
  'shared.valueEditors.grid.ariaRowName': 'Numele rândului {row}',
  'shared.valueEditors.grid.ariaRowKey': 'Cheia rândului {row}',
  'shared.valueEditors.grid.ariaRowValue': 'Valoarea rândului {row}',
  'shared.valueEditors.grid.moveRowUp': 'Mutare rând {row} în sus',
  'shared.valueEditors.grid.moveRowDown': 'Mutare rând {row} în jos',
  'shared.valueEditors.grid.deleteRow': 'Ștergere rând {row}',
  'shared.valueEditors.grid.addRow': 'Adăugare rând',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'Editor JWT',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Modificat',
  'shared.valueEditors.jwt.decodeErrorTitle': 'Tokenul nu a putut fi decodat',
  'shared.valueEditors.jwt.decoded': 'Decodat',
  'shared.valueEditors.jwt.encoded': 'Codat',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Revendicări:',
  'shared.valueEditors.jwt.rawToken': 'Token brut',
  'shared.valueEditors.jwt.pasteOrEdit': 'Lipiți sau editați tokenul brut',
  'shared.valueEditors.jwt.notDecodable': 'Nu este un JWT decodabil',
  'shared.valueEditors.jwt.structure': 'Structură:',
  'shared.valueEditors.jwt.resignWithSecret': 'Resemnare cu secret',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} din antet',
  'shared.valueEditors.jwt.signingSecret': 'Secret de semnare',
  'shared.valueEditors.jwt.secretMemoryNote': 'Păstrat doar în memorie și eliminat la închiderea editorului.',
  'shared.valueEditors.jwt.tokenExpired': 'Token expirat',
  'shared.valueEditors.jwt.tokenNotExpired': 'Token neexpirat',
  'shared.valueEditors.jwt.expiredOn': 'A expirat la {date}',
  'shared.valueEditors.jwt.expiresOn': 'Expiră la {date}',
  'shared.valueEditors.jwt.resigned': 'Token resemnat cu {algorithm}',
  'shared.valueEditors.jwt.resignedDescription':
    'Salvarea scrie tokenul semnat cu secretul dvs. — previzualizarea de mai sus este exact ceea ce se salvează.',
  'shared.valueEditors.jwt.cannotResign': 'Acest algoritm nu poate fi resemnat',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Doar algoritmii HMAC (HS256, HS384, HS512) pot fi resemnați aici. Semnătura originală este păstrată în schimb.',
  'shared.valueEditors.jwt.signError': 'Tokenul nu a putut fi semnat',
  'shared.valueEditors.jwt.signatureInvalid': 'Semnătura nu mai este validă',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    'Semnătura originală este păstrată ca atare, așa că serverele care o verifică vor respinge tokenul editat. Introduceți un secret de semnare pentru a-l resemna.',
  'shared.valueEditors.jwt.copied': 'JWT copiat în clipboard',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'Payload JWT',
  'shared.valueEditors.valueTitle.urlEncoded': 'Valoare codată URL',
  'shared.valueEditors.valueTitle.base64': 'Valoare Base64',
  'shared.valueEditors.valueTitle.hex': 'Valoare codată hexazecimal',
  'shared.valueEditors.valueTitle.timestamp': 'Marcaj de timp Unix',
  'shared.valueEditors.valueTitle.json': 'Valoare JSON',
  'shared.valueEditors.valueTitle.jsonString': 'Șir între ghilimele',
  'shared.valueEditors.valueTitle.dataUri': 'URI de date',
  'shared.valueEditors.valueTitle.cookie': 'Valoare Cookie',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'Dată HTTP',
  'shared.valueEditors.valueTitle.queryString': 'Șir de interogare',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Antet Link',
  'shared.valueEditors.valueTitle.authParams': 'Parametri Authorization',
  'shared.valueEditors.valueTitle.acceptList': 'Listă Accept',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Secret Vault',
  'shared.scopeColors.environment': 'Variabilă de mediu',
  'shared.scopeColors.collection': 'Variabilă de colecție',
  'shared.scopeColors.workspace': 'Variabilă de spațiu de lucru',
  'shared.scopeColors.live': 'Variabilă Live (susținută de un flux de lucru)',
  'shared.scopeColors.step': 'Captură de pas din fluxul de lucru',
  'shared.scopeColors.file': 'Referință la fișier',
  'shared.scopeColors.dynamic': 'Generator dinamic',
  'shared.scopeColors.call': 'Valoare a apelului',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Editare ca JWT',
  'shared.valueEditors.editTooltip.urlEncoded': 'Editare valoare codată URL',
  'shared.valueEditors.editTooltip.base64': 'Editare valoare Base64',
  'shared.valueEditors.editTooltip.hex': 'Editare valoare codată hexazecimal',
  'shared.valueEditors.editTooltip.timestamp': 'Editare marcaj de timp',
  'shared.valueEditors.editTooltip.json': 'Editare ca JSON',
  'shared.valueEditors.editTooltip.jsonString': 'Editare șir între ghilimele',
  'shared.valueEditors.editTooltip.dataUri': 'Editare conținut URI de date',
  'shared.valueEditors.editTooltip.cookie': 'Editare perechi cookie',
  'shared.valueEditors.editTooltip.csp': 'Editare directive CSP',
  'shared.valueEditors.editTooltip.httpDate': 'Editare dată HTTP',
  'shared.valueEditors.editTooltip.queryString': 'Editare perechi de interogare',
  'shared.valueEditors.editTooltip.cacheControl': 'Editare directive de cache',
  'shared.valueEditors.editTooltip.hsts': 'Editare directive HSTS',
  'shared.valueEditors.editTooltip.contentDisposition': 'Editare parametri de dispunere',
  'shared.valueEditors.editTooltip.link': 'Editare linkuri',
  'shared.valueEditors.editTooltip.authParams': 'Editare parametri de autentificare',
  'shared.valueEditors.editTooltip.acceptList': 'Editare listă Accept',

  // ── Default entity names (multi-surface: sidebar create actions +
  //    save-modal prefilled collection create). 'User Templates' is NOT
  //    here — it identity-compares against the background seed and
  //    stays raw everywhere. ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'Colecție nouă de reguli',
  'shared.defaults.newRequestsCollection': 'Colecție nouă de cereri',
  'shared.defaults.newEnvironment': 'Mediu nou',
  'shared.defaults.newSpec': 'Specificație nouă',
  'shared.defaults.newMock': 'Mock nou',

  // ── Rule-type registry (multi-surface: workbench create menus +
  //    overviews + command palette + tool-window info, popup
  //    AddRulePalette). Labels and descriptions single-source every
  //    create/picker menu; type ids and code badges (HDR…) stay raw. ──
  'shared.ruleTypes.header.label': 'Modificare antete',
  'shared.ruleTypes.header.description': 'Adăugare, suprascriere sau eliminare de antete HTTP',
  'shared.ruleTypes.requestBody.label': 'Modificare corp cerere API',
  'shared.ruleTypes.requestBody.description': 'Suprascrie sau transformă corpul cererii API (doar fetch/XHR)',
  'shared.ruleTypes.response.label': 'Modificare răspuns API',
  'shared.ruleTypes.response.description':
    'Simulează sau modifică starea, corpul și antetele răspunsului API (doar fetch/XHR)',
  'shared.ruleTypes.queryParam.label': 'Modificare parametri de interogare',
  'shared.ruleTypes.queryParam.description': 'Adăugare, suprascriere sau eliminare de parametri URL',
  'shared.ruleTypes.inject.label': 'Injectare script/foaie de stil',
  'shared.ruleTypes.inject.description': 'Injectează JavaScript sau CSS în pagini',
  'shared.ruleTypes.ws.label': 'Modificare mesaje WebSocket',
  'shared.ruleTypes.ws.description': 'Înlocuiește, injectează sau elimină cadre WebSocket (doar socketurile paginii)',
  'shared.ruleTypes.sse.label': 'Modificare Server-Sent Events',
  'shared.ruleTypes.sse.description': 'Înlocuiește, injectează sau elimină evenimente SSE (doar fluxurile paginii)',
  'shared.ruleTypes.block.label': 'Blocare cereri',
  'shared.ruleTypes.block.description': 'Împiedică finalizarea cererilor',
  'shared.ruleTypes.redirect.label': 'Redirecționare cereri',
  'shared.ruleTypes.redirect.description': 'Redirecționează către o altă adresă URL',
  'shared.ruleTypes.delay.label': 'Întârziere cereri',
  'shared.ruleTypes.delay.description': 'Adaugă latență cererilor de rețea (doar fetch/XHR)',
  'shared.ruleTypes.auth.label': 'Răspuns la provocarea de autentificare',
  'shared.ruleTypes.auth.description':
    'Furnizează acreditări pentru o provocare de autentificare HTTP/proxy (necesită modul Depanare)',

  // ── Request-kind registry (workbench create menus that author a
  //    request without a destination in hand: tab-strip `+`, editor
  //    empty state). Labels single-source the four protocol rows; the
  //    code badges (HTTP / gRPC / WS / S.IO) stay raw. ──
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry (same surfaces as the rule types).
  //    Template keys, icons, conditions, and form values stay raw data;
  //    embedded code/URLs inside descriptions travel inside the value. ──
  'shared.ruleTemplates.blankRule': 'Regulă goală',

  'shared.ruleTemplates.folder.authentication': 'Autentificare',
  'shared.ruleTemplates.folder.classics': 'Clasice',
  'shared.ruleTemplates.folder.development': 'Dezvoltare',
  'shared.ruleTemplates.folder.mocks': 'Răspunsuri inventate',
  'shared.ruleTemplates.folder.errors': 'Erori',
  'shared.ruleTemplates.folder.realResponses': 'Răspunsuri reale',

  'shared.ruleTemplates.liveBearer.name': 'Token Bearer ținut la zi de un flux de lucru',
  'shared.ruleTemplates.liveBearer.description':
    'Trimite variabila Live accessToken ca token bearer — creați-o și lăsați un flux de lucru să o țină la zi.',
  'shared.ruleTemplates.apiAuth.name': 'Cheie API din vault',
  'shared.ruleTemplates.apiAuth.description':
    'Trimite antetul X-API-Key din vault — creați un secret din vault numit API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Permitere apeluri între origini (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    'Adaugă antetele de răspuns care îi permit unei pagini de la altă origine să apeleze această gazdă.',
  'shared.ruleTemplates.removeCsp.name': 'Eliminare Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description':
    'Elimină ambele antete de răspuns Content-Security-Policy, astfel încât un script injectat să poată rula.',
  'shared.ruleTemplates.envHeader.name': 'Un antet care urmează mediul',
  'shared.ruleTemplates.envHeader.description':
    'Trimite antetul X-Tenant din mediul activ — creați o variabilă de mediu numită TENANT.',
  'shared.ruleTemplates.noCache.name': 'Fără cache în timpul dezvoltării',
  'shared.ruleTemplates.noCache.description':
    'Cere o copie proaspătă la fiecare cerere și îi spune browserului să nu păstreze niciuna.',
  'shared.ruleTemplates.customUa.name': 'User-Agent de mobil',
  'shared.ruleTemplates.customUa.description':
    'Trimite antetul User-Agent al unui browser de telefon, astfel încât site-ul să servească pagina de mobil.',
  'shared.ruleTemplates.restBodyOverride.name': 'Înlocuire corp JSON',
  'shared.ruleTemplates.restBodyOverride.description': 'Înlocuiește corpul cererii cu o notă JSON fixă.',
  'shared.ruleTemplates.graphqlOverride.name': 'Fixare variabile pentru o operație GraphQL',
  'shared.ruleTemplates.graphqlOverride.description':
    'Înlocuiește corpul operației CreateNote; celelalte operații trec neschimbate.',
  'shared.ruleTemplates.bodyAddField.name': 'Adăugare câmp la fiecare POST',
  'shared.ruleTemplates.bodyAddField.description':
    'O funcție scurtă care adaugă un câmp în corpul JSON al fiecărei cereri POST.',
  'shared.ruleTemplates.mock200.name': 'Simulare endpoint care nu există încă',
  'shared.ruleTemplates.mock200.description':
    'Răspunde la /api/notes cu o listă de note; cererea nu părăsește niciodată browserul.',
  'shared.ruleTemplates.mockEmpty.name': 'Listă goală',
  'shared.ruleTemplates.mockEmpty.description': 'Răspunde la /api/notes cu o listă goală, pentru a vedea starea goală.',
  'shared.ruleTemplates.mockGraphql.name': 'Simulare operație GraphQL',
  'shared.ruleTemplates.mockGraphql.description':
    'Răspunde de aici la operația ViewerNotes; celelalte operații ajung la server.',
  'shared.ruleTemplates.mock401.name': 'Deconectat (401)',
  'shared.ruleTemplates.mock401.description':
    'Răspunde la /api/notes cu 401, pentru a vedea ce face pagina când se încheie sesiunea.',
  'shared.ruleTemplates.mock429.name': 'Limită de cereri atinsă (429)',
  'shared.ruleTemplates.mock429.description': 'Răspunde la /api/notes cu 429 și un antet Retry-After de 30 de secunde.',
  'shared.ruleTemplates.mock500.name': 'Eroare de server la cerere',
  'shared.ruleTemplates.mock500.description': 'Răspunde la /api/notes cu 500, pentru a vedea ecranul de eroare.',
  'shared.ruleTemplates.mockDynamic.name': 'Editare răspuns real',
  'shared.ruleTemplates.mockDynamic.description': 'O funcție scurtă care schimbă un câmp din răspunsul JSON real.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'Un răspuns GraphQL cu un câmp în eroare',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'O funcție scurtă care păstrează datele reale și adaugă o intrare în errors.',
  'shared.ruleTemplates.addDebug.name': 'Indicator de depanare pe apelurile API',
  'shared.ruleTemplates.addDebug.description': 'Adaugă debug=true la fiecare apel de sub /api.',
  'shared.ruleTemplates.featureFlag.name': 'Activare indicator de funcționalitate',
  'shared.ruleTemplates.featureFlag.description': 'Adaugă feature=new-editor la adresa fiecărei pagini a site-ului.',
  'shared.ruleTemplates.envRibbon.name': 'Panglică de mediu',
  'shared.ruleTemplates.envRibbon.description':
    'Desenează în partea de sus a paginii o bandă colorată pe care scrie STAGING.',
  'shared.ruleTemplates.seedFlags.name': 'Indicatori de funcționalitate înainte de pornirea aplicației',
  'shared.ruleTemplates.seedFlags.description':
    'Scrie indicatori în localStorage înainte ca scripturile paginii să îi citească.',
  'shared.ruleTemplates.consoleLogger.name': 'Jurnalizare pentru fiecare fetch',
  'shared.ruleTemplates.consoleLogger.description': 'Înregistrează în consolă fiecare apel fetch făcut de pagină.',
  'shared.ruleTemplates.wsInjectOpen.name': 'Un mesaj de la server la deschiderea socketului',
  'shared.ruleTemplates.wsInjectOpen.description':
    'Livrează paginii un mesaj, ca și cum l-ar fi trimis serverul, la deschiderea socketului.',
  'shared.ruleTemplates.wsRewrite.name': 'Rescriere mesaj potrivit',
  'shared.ruleTemplates.wsRewrite.description': 'Înlocuiește fiecare mesaj primit care conține "change":"updated".',
  'shared.ruleTemplates.wsDrop.name': 'Eliminare mesaje potrivite',
  'shared.ruleTemplates.wsDrop.description': 'Elimină fiecare mesaj primit care conține heartbeat.',
  'shared.ruleTemplates.sseInjectOpen.name': 'Un eveniment la deschiderea fluxului',
  'shared.ruleTemplates.sseInjectOpen.description': 'Livrează un eveniment numit notification la deschiderea fluxului.',
  'shared.ruleTemplates.sseRewrite.name': 'Înlocuire date eveniment',
  'shared.ruleTemplates.sseRewrite.description': 'Înlocuiește datele fiecărui eveniment numit update.',
  'shared.ruleTemplates.blockTrackers.name': 'Fără analiză în timpul testării',
  'shared.ruleTemplates.blockTrackers.description':
    'Blochează scripturile și apelurile către două gazde de analiză, astfel încât sesiunile de test să nu intre în cifre.',
  'shared.ruleTemplates.blockDependency.name': 'Întrerupere dependență',
  'shared.ruleTemplates.blockDependency.description':
    'Blochează scripturile de la o gazdă, pentru a vedea cum se descurcă pagina fără ea.',
  'shared.ruleTemplates.redirectDomain.name': 'Pagină de producție, build local',
  'shared.ruleTemplates.redirectDomain.description':
    'Încarcă fișierele /assets ale site-ului de pe serverul de la localhost:5173 — browserul întreabă o dată înainte ca pagina să poată accesa computerul dvs.',
  'shared.ruleTemplates.redirectEnv.name': 'Apeluri API către serverul mediului',
  'shared.ruleTemplates.redirectEnv.description':
    'Trimite apelurile /api către serverul mediului — creați o variabilă de mediu numită API_URL.',
  'shared.ruleTemplates.slowApi.name': 'API lent (2 s)',
  'shared.ruleTemplates.slowApi.description':
    'Adaugă două secunde la fiecare apel de sub /api, pentru a vedea stările de încărcare.',
  'shared.ruleTemplates.authStaging.name': 'Autentificare pe staging din vault',
  'shared.ruleTemplates.authStaging.description':
    'Răspunde la solicitarea de parolă a browserului pe o filă în modul Depanare — creați STAGING_USER în mediu și STAGING_PW în vault.',

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Exemplu cu notițe',
  'shared.sampleCollection.folder.http': 'Notițe prin HTTP',
  'shared.sampleCollection.folder.graphql': 'Notițe prin GraphQL',
  'shared.sampleCollection.signIn.name': 'Autentificare',
  'shared.sampleCollection.signIn.description':
    'Schimbă cheia API din vault pe un token. Fluxul de lucru „{workflow}” trimite această cerere și completează variabila Live accessToken, pe care o trimit celelalte cereri. Mockul venit cu această colecție răspunde la cererile ei HTTP și la prima ei interogare GraphQL după ce este pornit. Celelalte cereri au nevoie de propriul server, setat ca baseUrl în colecție.',
  'shared.sampleCollection.listNotes.name': 'Listare notițe',
  'shared.sampleCollection.readNote.name': 'Citire notiță',
  'shared.sampleCollection.createNote.name': 'Creare notiță',
  'shared.sampleCollection.viewerNotes.name': 'Utilizatorul autentificat și notițele lui',
  'shared.sampleCollection.noteCreated.name': 'O notiță este creată',
  'shared.sampleCollection.noteEvents.name': 'Evenimente pentru notițe',
  'shared.sampleCollection.subscribe.name': 'Urmărirea unei etichete',
  'shared.sampleCollection.joinRoom.name': 'Intrare într-o cameră',
  'shared.sampleCollection.noteTopics.name': 'Evenimente pentru notițe, pe subiecte',
  'shared.sampleCollection.noteUpdated.name': 'O notiță este modificată',
  'shared.sampleCollection.folder.workflow': 'Note într-un flux de lucru',
  'shared.sampleCollection.createNoteStep.name': 'Creare notă de recitit',
  'shared.sampleCollection.readCreatedNote.name': 'Citire notă creată',
  'shared.sampleCollection.inWorkflow.description':
    'Citește ce au capturat pașii dinaintea sa, deci se trimite ca pas al unui flux de lucru, nu singură.',
  'shared.sampleCollection.example.name': 'Creați o notă, apoi recitiți-o',
  'shared.sampleCollection.workflow.name': 'Ține tokenul la zi',
  'shared.sampleCollection.mock.answer.token': 'Token',
  'shared.sampleCollection.mock.answer.noApiKey': 'Fără cheie API',
  'shared.sampleCollection.mock.answer.viewerNotes': 'Utilizatorul și notițele lui',
  'shared.sampleCollection.mock.answer.otherOperation': 'Orice altă operație',
  'shared.sampleCollection.add': 'Adăugați colecția exemplu',
  'shared.sampleCollection.menu': 'Colecție exemplu',
  'shared.sampleCollection.added':
    '„{name}” a fost adăugată cu specificația ei Protobuf și mockul ei — porniți mockul înainte de a trimite.',
  'shared.sampleCollection.addedWithKey':
    '„{name}” a fost adăugată cu specificația ei Protobuf, mockul ei și un API_KEY de exemplu în vault — porniți mockul înainte de a trimite.',
  'shared.sampleCollection.addedWithWorkflow':
    '„{name}” a fost adăugată cu specificația ei Protobuf, mockul ei, fluxul de lucru „{workflow}” și variabila Live accessToken — porniți mockul înainte de a trimite.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    '„{name}” a fost adăugată cu specificația ei Protobuf, mockul ei, fluxul de lucru „{workflow}”, variabila Live accessToken și un API_KEY de exemplu în vault — porniți mockul înainte de a trimite.',
  'shared.sampleCollection.partial': '„{name}” a fost adăugată cu lacune — create: {created}, eșuate: {failed}.',
  'shared.sampleCollection.failed': 'Colecția exemplu nu a putut fi adăugată.',

  // ── Dock-layout chrome (shared shell: workbench + devtools panel).
  //    Slot labels feed the Move-to submenu, drop-zone overlays, and
  //    the restore rows on both surfaces. ────────────────────────────
  'shared.dock.slot.leftTop': 'Stânga sus',
  'shared.dock.slot.leftBottom': 'Stânga jos',
  'shared.dock.slot.rightTop': 'Dreapta sus',
  'shared.dock.slot.rightBottom': 'Dreapta jos',
  'shared.dock.slot.bottomLeft': 'Jos stânga',
  'shared.dock.slot.bottomRight': 'Jos dreapta',
  // Stacked (rows) bottom-split names for the same two slots.
  'shared.dock.slot.bottomTop': 'Jos, partea superioară',
  'shared.dock.slot.bottomBottom': 'Jos, partea inferioară',
  'shared.dock.hide': 'Ascundere',
  'shared.dock.moveTo': 'Mutare în',
  'shared.dock.currentSlot': 'poziția curentă',
  'shared.dock.showToolWindowNames': 'Afișare nume ferestre de instrumente',
  'shared.dock.hideThisDock': 'Ascundere doc',
  'shared.dock.closeDock': 'Închidere doc',
  'shared.dock.panelOptions': 'Opțiuni panou',
  'shared.dock.hidePanel': 'Ascundere panou',

  // ── Docs panel chrome (shared reader: workbench + devtools panel).
  //    Registry titles/summaries resolve per-surface via the
  //    raw-or-key DocSection idiom; these are the reader's own
  //    labels. Key caps / chords (↑↓ ↵ esc ← →) stay raw. ─────────────
  'shared.docs.title': 'Documentație',
  'shared.docs.back': 'Înapoi',
  'shared.docs.searchPlaceholder': 'Căutare în documentație',
  'shared.docs.noAnswers': 'Nimic nu corespunde cu „{term}”.',
  'shared.docs.insideAPage': 'În interiorul unei pagini',
  'shared.docs.partIn': 'în {page}',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} pagină',
      few: '{count} pagini',
      other: '{count} de pagini',
    }),
  'shared.docs.newArea': 'nou',
  'shared.docs.previous': 'Anterior',
  'shared.docs.next': 'Următor',
  'shared.docs.previousPage': 'Anterior: {title}',
  'shared.docs.nextPage': 'Următor: {title}',

  // ── Docs section primitives (shared: workbench + devtools panel).
  //    Callout kind labels, the Example block's structural labels, the
  //    surface-context banner, and the in-section TOC header. The DNR
  //    engine tag, BrowserTag versions, and every SVG-internal label
  //    (incl. the surface-glyph <title>s) stay raw. ────────────────────
  'shared.docs.callout.note': 'Notă',
  'shared.docs.callout.warning': 'Avertisment',
  'shared.docs.callout.tip': 'Sfat',
  'shared.docs.callout.limitation': 'Limitare',
  'shared.docs.example.rule': 'Regulă:',
  'shared.docs.example.before': 'Înainte:',
  'shared.docs.example.after': 'După:',
  'shared.docs.example.appliesTo': 'Se aplică la:',
  'shared.docs.example.wontApply': 'Nu se aplică la:',
  'shared.docs.example.suggestion': 'Sugestie:',
  'shared.docs.onThisPage': 'Pe această pagină',
  'shared.docs.copyCode': 'Copiere cod',
  'shared.docs.surfaces.header': 'Unde veți vedea acest lucru',
  'shared.docs.surfaces.popup': 'Popup',
  'shared.docs.surfaces.sidePanel': 'Panou lateral',
  'shared.docs.surfaces.workbench': 'Workbench',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'Bazat pe script',

  // ── Split-layout orientation (shared/split-layout) — overflow-menu
  //    entries for the two-pane split direction. ─────────────────────
  'shared.splitLayout.horizontal': 'Aspect orizontal — unul lângă altul',
  'shared.splitLayout.vertical': 'Aspect vertical — unul sub altul',

  // ── Desktop teaser (shared/desktop-teaser) — placeholder body for
  //    capability-gated features on browser hosts: per-feature
  //    explainer + the download CTA. ──────────────────────────────────
  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': 'Afișare încă {count} mai vechi',
  // Compose-editor toolbar wrap toggle — shared by every request
  // editor's Monaco compose surface.
  'shared.codeEditor.wrap': 'Încadrare',
  'shared.codeEditor.find': 'Căutare',
  'shared.codeEditor.replace': 'Înlocuire',
  'shared.codeEditor.format': 'Formatare',
  'shared.codeEditor.formatUnavailableTitle': 'Niciun formator pentru acest format',
  'shared.codeEditor.formatUnavailableHint': 'Alege un format structurat, precum JSON, apoi formatează din nou.',
  'shared.codeEditor.formatNotDetectedHint':
    'Mesajul nu este JSON. Alege un format structurat, precum JSON, pentru a-l formata.',
  // The Format action's refusal alert title — the parse error's
  // own text rides the description verbatim.
  'shared.codeEditor.formatError': 'Nu se poate formata — eroare de parsare',
  // The compose toolbars' "Editor" dropdown — live display knobs,
  // grouped by scope (the pane-local Wrap vs the global editor.*
  // settings the Settings page also edits).
  'shared.editorMenu.label': 'Editor',
  'shared.editorMenu.viewerLabel': 'Vizualizator',
  'shared.editorMenu.tooltip': 'Opțiuni de afișare',
  'shared.editorMenu.settings': 'Setări',
  'shared.editorMenu.thisEditor': 'Acest editor',
  'shared.editorMenu.thisViewer': 'Acest vizualizator',
  'shared.editorMenu.allEditors': 'Toate editoarele',
  'shared.editorMenu.lineNumbers': 'Numere de linie',
  'shared.editorMenu.whitespace': 'Spații albe',
  'shared.editorMenu.lineEnds': 'Terminații de linie',
  'shared.editorMenu.stickyScroll': 'Derulare fixă',
  'shared.timelineGroup.showNewestOnly': 'Afișare doar a celor mai noi {count}',
  // Peer-execute refusal notice — the host-aware reading of the wire's
  // two-tier opt-in refusal (the quoted phrases are the settings rows'
  // own labels, verbatim).
  'shared.peerExecute.localDisabled':
    'Trimiterea din browserele acestui dispozitiv este dezactivată în aplicația desktop. Activați „Permiteți browserelor acestui dispozitiv să trimită cereri” în Copie de rezervă și sincronizare › Dispozitivele dvs.',
  'shared.peerExecute.remoteDisabled':
    'Trimiterea de pe alte dispozitive este dezactivată pe gazda conectată. Activați „Permiteți altor dispozitive conectate să trimită cereri” în Copie de rezervă și sincronizare › Dispozitivele dvs. de pe acel computer.',
  'shared.peerExecute.enableCta': 'Activare în aplicația desktop',
  'shared.peerExecute.serverDisabled':
    'Rularea cererilor pentru dispozitivele conectate este dezactivată pe {place}. Un administrator o poate activa în Administrare › Server.',
  'shared.peerExecute.openServerAdmin': 'Deschidere Administrare',
  'shared.peerExecute.openPlace': 'Deschidere {place}',
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Unde rulează această solicitare',
  'shared.executionPlace.tip.localBrowser': 'Rulează local: în această extensie de browser',
  'shared.executionPlace.tip.localDesktop': 'Rulează local: în aplicația desktop',
  'shared.executionPlace.tip.remoteServer': 'Rulează la distanță: pe {place}',
  'shared.executionPlace.tip.needsPlace': 'Nu poate rula aici: necesită aplicația desktop sau un server',
  'shared.executionPlace.tip.notForwarded': 'Indisponibil încă pe {place}',
  'shared.executionPlace.tip.unavailable': 'Indisponibil aici',
  'shared.executionPlace.tip.cannotRunOn': 'Indisponibil încă: {place}',
  'shared.executionPlace.tip.serverOff': 'Nu pe un server: dezactivat în Setări',
  'shared.executionPlace.role.here': 'acest dispozitiv',
  'shared.executionPlace.role.desktopApp': 'aplicația desktop',
  'shared.executionPlace.role.server': 'server',
  'shared.executionPlace.reason.runsHere': 'Rulează în această aplicație, pe acest computer.',
  'shared.executionPlace.reason.runsHereBrowser': 'Rulează în extensie, pe acest computer.',
  'shared.executionPlace.reason.runsHerePageRealm': 'Rulează în extensie prin socketul browserului, pe acest computer.',
  'shared.executionPlace.reason.contextSend':
    'Trimisă de backend-ul conectat {place} și rezolvată acolo. Destinația vede adresa și locația de rețea a acelei mașini.',
  'shared.executionPlace.reason.companionRequired':
    'Conectați aplicația desktop pentru a invoca — compunerea și salvarea funcționează aici.',
  'shared.executionPlace.reason.tcpScheme':
    'Adresele mqtt:// și mqtts:// deschid un socket TCP brut, pe care browserul nu îl poate deschide. Deschideți această solicitare în aplicația desktop sau treceți la ws:// ori wss:// pentru a vă conecta aici.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Sesiunile nu sunt încă redirecționate către {place}.',
  'shared.executionPlace.reason.noRuntime': 'Acest tip de solicitare rulează în aplicația desktop sau pe un server.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'Rulează în aplicația desktop. Acest browser completează mai întâi cererea, apoi o predă aplicației desktop de pe acest computer, care deschide conexiunea.',
  'shared.executionPlace.reason.delegatedServer':
    'Rulează pe {place}. Cererea este completată mai întâi aici, inclusiv variabilele și secretele, apoi trimisă către {place}, care deschide conexiunea.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Rulează pe {place}. Cererea este completată mai întâi aici, inclusiv variabilele și secretele – printre ele {count} valoare dintr-un manager de secrete –, apoi trimisă către {place}, care deschide conexiunea.',
        few: 'Rulează pe {place}. Cererea este completată mai întâi aici, inclusiv variabilele și secretele – printre ele {count} valori din managerii de secrete –, apoi trimisă către {place}, care deschide conexiunea.',
        other:
          'Rulează pe {place}. Cererea este completată mai întâi aici, inclusiv variabilele și secretele – printre ele {count} de valori din managerii de secrete –, apoi trimisă către {place}, care deschide conexiunea.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Rulează cererea pe',
  'shared.executionPlace.roster.browser': 'Extensie de browser',
  'shared.executionPlace.roster.desktopApp': 'Aplicația desktop',
  'shared.executionPlace.roster.server': 'Server',
  'shared.executionPlace.roster.reason.kindNotHere': 'Acest tip de solicitare nu poate rula în browser',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'Nu rulează',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Neasociată',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'Neinstalată',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Se conectează…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'Neconectată',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Actualizați pentru a rula mockuri',
  'shared.executionPlace.roster.reason.noServer': 'Disponibil într-un spațiu de lucru pe server',
  'shared.executionPlace.roster.reason.serverNotConnected': 'Neconectat',
  'shared.executionPlace.roster.reason.notForwarded': 'Indisponibil încă aici',
  'shared.executionPlace.roster.reason.inExtension': 'Disponibil în extensia de browser',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Disponibil în aplicația desktop',
  'shared.executionPlace.roster.install': 'Instalare',
  'shared.executionPlace.roster.openSync': 'Deschidere Copie de rezervă și sincronizare',
  'shared.executionPlace.roster.reset': 'Revenire la Automat',
  'shared.executionPlace.roster.seeDocs': 'Vezi documentația',
  'shared.executionPlace.roster.reason.serverOff': 'Dezactivat în Setări',
  'shared.executionPlace.roster.openSettings': 'Deschidere Setări',
  'shared.executionPlace.hint.cannotRunHere':
    'Această solicitare nu poate rula în browser. Rulați-o în aplicația desktop sau pe un server.',
  'shared.executionPlace.hint.choose': 'Alegere loc de rulare',
  'shared.executionPlace.hint.setTo': 'Această cerere este setată să ruleze pe {place}.',
  'shared.executionPlace.knob.cookieJar': 'depozitul cookie',
  'shared.executionPlace.knobsNotApplied': 'Nu se aplică pe {place}: {knobs}.',
  'shared.executionPlace.reason.serverOff':
    'Rularea cererilor pe un server este dezactivată în Setările acestui dispozitiv.',
  'shared.executionPlace.reason.preferenceUnavailable':
    'Locul de rulare setat pentru această solicitare este {place}, indisponibil de aici deocamdată.',
  'shared.executionPlace.mock.picker.title': 'Rulează mockul pe',
  'shared.executionPlace.mock.tip.needsPlace': 'Nu poate rula aici: necesită aplicația desktop',
  'shared.executionPlace.mock.reason.companionRequired':
    'Conectați aplicația desktop pentru a porni acest mock — editarea și salvarea funcționează aici.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Actualizați aplicația desktop pentru a porni acest mock — editarea și salvarea funcționează aici.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'Rulează în aplicația desktop. Acest browser îi predă mockul și valorile pe care le numește, iar aplicația desktop de pe acest computer răspunde la apeluri.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'Nicio adresă pentru mockuri',
  'shared.executionPlace.mock.reason.delegatedServer':
    'Rulează pe {place}. Acest browser predă mockul și valorile pe care le numește, inclusiv secretele, iar apelurile primesc răspuns acolo.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'Rulează pe {place}. Aplicația desktop predă mockul și valorile pe care le numește, inclusiv secretele, iar apelurile primesc răspuns acolo.',
  'shared.executionPlace.mock.hint.setTo': 'Acest mock este setat să ruleze pe {place}.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'Locul de rulare setat pentru acest mock este {place}, indisponibil de aici deocamdată.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'Un mock nu poate rula în browser',
  'shared.executionPlace.mock.hint.cannotRunHere': 'Un mock nu poate rula în browser. Rulați-l în aplicația desktop.',
  'shared.executionPlace.workflow.picker.title': 'Rulează fluxul de lucru pe',
  'shared.executionPlace.workflow.roster.reason.kindNotHere':
    'Un pas al acestui flux de lucru nu poate rula în browser',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'Acest flux de lucru conține un pas care nu poate rula în browser. Rulați-l în aplicația desktop sau pe un server.',
  'shared.executionPlace.workflow.hint.setTo': 'Acest flux de lucru este setat să ruleze pe {place}.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'Locul de rulare setat pentru acest flux de lucru este {place}, indisponibil de aici deocamdată.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'Rulează în aplicația desktop. Acest browser completează mai întâi fiecare pas, apoi îl predă aplicației desktop de pe acest computer, care deschide conexiunea.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'Rulează pe {place}. Fiecare pas este completat mai întâi aici, inclusiv variabilele și secretele, apoi trimis către {place}, care deschide conexiunea.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Rulează pe {place}. Fiecare pas este completat mai întâi aici, inclusiv variabilele și secretele – printre ele {count} valoare dintr-un manager de secrete –, apoi trimis către {place}, care deschide conexiunea.',
        few: 'Rulează pe {place}. Fiecare pas este completat mai întâi aici, inclusiv variabilele și secretele – printre ele {count} valori din managerii de secrete –, apoi trimis către {place}, care deschide conexiunea.',
        other:
          'Rulează pe {place}. Fiecare pas este completat mai întâi aici, inclusiv variabilele și secretele – printre ele {count} de valori din managerii de secrete –, apoi trimis către {place}, care deschide conexiunea.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'Un pas Ascultare al acestui flux de lucru deschide un socket TCP brut (mqtt:// sau mqtts://), pe care browserul nu îl poate deschide. Conectați aplicația desktop sau un server pentru a-l rula.',
  'shared.desktopTeaser.cta': 'Descărcare aplicație desktop',
  'shared.desktopTeaser.openApp': 'Deschidere în aplicația desktop',
  'shared.desktopTeaser.launchApp': 'Deschidere aplicație desktop',
  'shared.desktopTeaser.otherPlatforms': 'Alte platforme și canale',
  'shared.desktopTeaser.badge': 'Aplicația desktop',
  'shared.desktopTeaser.terminal.title': 'Terminal integrat',
  'shared.desktopTeaser.terminal.body':
    'Deschideți un terminal real în spațiul dvs. de lucru — propriul shell, rulând local chiar lângă regulile și cererile dvs.',
  'shared.desktopTeaser.git.title': 'Istoric Git',
  'shared.desktopTeaser.git.body':
    'Parcurgeți cronologia commit-urilor spațiului dvs. de lucru, cu detalii per commit și diferențe pe fișiere.',
  'shared.desktopTeaser.commit.title': 'Commit',
  'shared.desktopTeaser.commit.body':
    'Revizuiți și comiteți modificările spațiului dvs. de lucru — un arbore de fișiere bifabil, cu diferențe pe fișier și o casetă pentru mesajul de commit.',
  'shared.desktopTeaser.proxy.title': 'Proxy de captură',
  'shared.desktopTeaser.proxy.body':
    'Capturați traficul HTTP(S) în timp real cu proxy-ul încorporat și inspectați fiecare cerere pe măsură ce are loc.',
  'shared.desktopTeaser.mcp.title': 'AI · Server MCP',
  'shared.desktopTeaser.mcp.body': 'Conectați asistenți AI la spațiile dvs. de lucru prin serverul MCP încorporat.',
  'shared.desktopTeaser.liveNetwork.title': 'Rețea Live',
  'shared.desktopTeaser.liveNetwork.body':
    'Urmăriți în timp real traficul unei file de browser în aplicația desktop, transmis din extensie — fără DevTools.',
  'shared.desktopTeaser.secretManagers.title': 'Manageri de secrete',
  'shared.desktopTeaser.secretManagers.body':
    'Păstrați credențialele în managerul de secrete și referențiați-le din Vault. Aplicația desktop deține conexiunile și le rezolvă pentru acest browser pe acest computer.',
  'shared.desktopTeaser.activityMonitor.title': 'Monitor de activitate',
  'shared.desktopTeaser.activityMonitor.body':
    'Vedeți ce rulează aplicația desktop și cât costă fiecare parte — procesele ei cu CPU-ul și memoria lor, în timp real.',
  'shared.desktopTeaser.serverAdmin.title': 'Administrare',
  'shared.desktopTeaser.serverAdmin.body':
    'Gestionați utilizatorii, dispozitivele asociate și accesul la spațiile de lucru din consola ' +
    'de administrare livrată cu aplicația desktop.',
  'shared.desktopTeaser.license.title': 'Licență',
  'shared.desktopTeaser.license.body':
    'Un server admite gratuit primele 6 persoane, iar o licență adaugă locuri pentru o echipă mai mare. Aplicația desktop rulează un server propriu și îi gestionează locurile și licența.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Activat',
  'shared.settingsRows.disabled': 'Dezactivat',
  'shared.settingsRows.reset': 'Resetare {label} la valoarea implicită',
} as const satisfies Catalog;
