/**
 * Daemon-admin family — Romanian. Mirrors
 * `catalogs/en/workbench-server-admin.ts` key for key. Raw by design
 * inside keyed sentences: capability ids (`daemon.admin`), admission
 * status enum values and audit `reason` strings ({status} / {reason}
 * holes carry server data), license ids ({id}), the `oh-license.` key
 * prefix, `IdP` / `SSO` / `JSONL` / `Git` vocabulary with head nouns
 * (Sesiuni SSO, autentificare SSO, Export JSONL, e-mail Git), and the
 * ` · ` separator glyphs. Quotes the shipped ro mints: Administrare
 * server / pista de audit = the audit trail (workbench-chrome's tool
 * window info), Administrator / Operator de server / Membru /
 * proprietar al spațiului de lucru / acordare de acces = grant /
 * furnizorul de identitate / cont de serviciu (the members placeholder
 * — workbench-chrome-workspace), loc = seat / nivel = tier / nivelul
 * gratuit / revocare = revoke / emitere = mint / Dispozitive asociate /
 * Sesiuni SSO (settings panes), note de lansare, Conectare = sign in,
 * Reîmprospătare. MINTS: admitere = admission (a device / user is
 * admitted — admis); loc individual = individual seat; rezervă de
 * locuri = the seat pool (pull stays the git verb, raw); absorbire =
 * absorb; Observator / Editor / Proprietar = the grant roles;
 * utilizator din director = directory user; Actor = actor (the audit
 * column — inițiator stays the request referent); Permis / Refuzat =
 * allow / deny (the audit events and the decision filter); doar
 * operatorul = operator only; planul de administrare = admin plane;
 * poarta web = the web gate (web quotes it); dezactivare = deactivate;
 * capacitate = capability; nivelul individual / de echipă = the solo /
 * team tier; build raw (build-ul). `{name}` holes ride the en aside
 * dash (`Setare parolă — {name}`); `{id}` takes a parenthesis;
 * `{limit}` / `{date}` / `{status}` take head nouns or a colon frame
 * (conturi de serviciu: {limit}; Dezactivat la {date}; are starea:
 * {status}).
 */

import type { Catalog } from '../../types';

export const workbenchServerAdmin = {
  // ── Console shell ──────────────────────────────────────────────────
  'workbench.serverAdmin.title': 'Administrare server',
  'workbench.serverAdmin.intro':
    'Utilizatorii din director se conectează cu un token legat sau prin SSO și văd exact spațiile de lucru acordate aici. Dezactivarea revocă tokenurile utilizatorului și îl deconectează imediat.',
  'workbench.serverAdmin.deniedDescription': 'Administrarea acestui server necesită capacitatea daemon.admin.',
  'workbench.serverAdmin.cancel': 'Anulare',

  // ── Server admin panel (the administration nav — one row per
  //    domain, each opening its own slim tab) ─────────────────────────
  'workbench.serverAdmin.panel.members': 'Membri',
  'workbench.serverAdmin.panel.access': 'Acces',
  'workbench.serverAdmin.panel.roles': 'Roluri și permisiuni',
  'workbench.serverAdmin.panel.users': 'Utilizatori',
  'workbench.serverAdmin.panel.usersHint': 'Director, roluri și acces la spațiile de lucru',
  'workbench.serverAdmin.panel.devices': 'Dispozitive asociate',
  'workbench.serverAdmin.panel.devicesHint': 'Tokenuri, asociere și sesiuni conectate',
  'workbench.serverAdmin.panel.git': 'Git',
  'workbench.serverAdmin.panel.gitHint': 'Legarea spațiilor de lucru de depozite',
  'workbench.serverAdmin.panel.mocks': 'Mockuri',
  'workbench.serverAdmin.panel.mocksHint': 'Vizualizarea și oprirea mockurilor care rulează pe acest server',
  'workbench.serverAdmin.panel.audit': 'Audit',
  'workbench.serverAdmin.panel.auditHint': 'Interogarea pistei de audit',
  'workbench.serverAdmin.panel.server': 'Server',
  'workbench.serverAdmin.panel.serverHint': 'Cereri și mockuri de la dispozitive, build, versiune și note de lansare',
  'workbench.serverAdmin.nav.workspaceGroup': 'Spațiu de lucru',
  'workbench.serverAdmin.nav.organizationGroup': 'Organizație',
  'workbench.serverAdmin.members.description': 'Cine este în acest spațiu de lucru și ce rol are fiecare.',
  'workbench.serverAdmin.members.searchPlaceholder': 'Căutare membri',
  'workbench.serverAdmin.members.addMember': 'Adăugare membru',
  'workbench.serverAdmin.members.columnMember': 'Membru',
  'workbench.serverAdmin.members.columnRole': 'Rol',
  'workbench.serverAdmin.members.noMatch': 'Niciun membru nu corespunde.',
  'workbench.serverAdmin.members.personLabel': 'Persoană sau cont de serviciu',
  'workbench.serverAdmin.members.personPlaceholder': 'Căutați printre persoanele de pe acest server…',
  'workbench.serverAdmin.members.editorSays':
    'Vede și modifică ce conține spațiul de lucru; nu poate modifica membrii și nici cine îl vede.',
  'workbench.serverAdmin.members.viewerSays': 'Vede tot ce este în spațiul de lucru și nu modifică nimic.',
  'workbench.serverAdmin.members.notOnServer':
    'Cine nu este încă pe acest server se adaugă mai întâi în Organizație › Utilizatori.',
  'workbench.serverAdmin.access.description': 'Cine poate vedea acest spațiu de lucru, pe lângă membrii săi.',
  'workbench.serverAdmin.roles.description': 'Ce poate face fiecare rol în spațiul de lucru și pe serverul lui.',
  'workbench.serverAdmin.access.readOnlyHint': 'Doar un proprietar al spațiului de lucru poate modifica cine îl vede.',
  'workbench.serverAdmin.access.whoTitle': 'Cine îl poate vedea',
  'workbench.serverAdmin.access.publicLinksOff': 'Linkurile publice sunt oprite pe acest server.',
  'workbench.serverAdmin.access.linkNone': 'Niciun link',
  'workbench.serverAdmin.access.linkNoneSays': 'Un spațiu de lucru care nu este public nu are link.',
  'workbench.serverAdmin.access.linkNotShared': 'Nepartajat încă',
  'workbench.serverAdmin.access.linkShared': 'Partajat',
  'workbench.serverAdmin.gate.unlockHeading': 'Ce veți debloca',

  // ── Release-notes card ─────────────────────────────────────────────
  'workbench.serverAdmin.server.description':
    'Ce pot face pe acest server dispozitivele care i s-au alăturat, build-ul pe care îl rulează și ce a fost livrat în el.',
  'workbench.serverAdmin.build.sectionTitle': 'Build',
  'workbench.serverAdmin.build.versionLabel': 'Versiune',
  'workbench.serverAdmin.build.versionUnknown': 'Necunoscută',
  'workbench.serverAdmin.notes.sectionTitle': 'Note de lansare',
  'workbench.serverAdmin.notes.empty': 'Acest build nu include note de lansare.',
  'workbench.serverAdmin.requests.sectionTitle': 'Cereri și mockuri de la dispozitive',
  'workbench.serverAdmin.requests.allowLabel':
    'Permiteți dispozitivelor conectate să ruleze cereri și mockuri pe acest server',
  'workbench.serverAdmin.requests.allowDescription':
    'O cerere trimisă de pe un dispozitiv alăturat este completată mai întâi acolo, apoi acest server deschide conexiunea cu propriul acces la rețea și propria adresă; un mock este predat împreună cu valorile pe care le numește, iar acest server îi răspunde la apeluri. Activat implicit; ambele au nevoie în continuare de acces de scriere la spațiul de lucru. Dezactivat, ambele sunt refuzate până la reactivare.',
  'workbench.serverAdmin.requests.pictureAllowed': 'Pe un dispozitiv alăturat, o cerere alege unde rulează',
  'workbench.serverAdmin.requests.pictureRefused': 'Pe un dispozitiv alăturat, o trimitere către acest server spune',
  'workbench.serverAdmin.requests.enabledDone': 'Cererile și mockurile de la dispozitive au fost activate.',
  'workbench.serverAdmin.requests.disabledDone': 'Cererile și mockurile de la dispozitive au fost dezactivate.',
  'workbench.serverAdmin.requests.updateFailed': 'Schimbarea setării a eșuat: {message}',
  // The server's address for mocks, read-only: the server's config states it.
  // `{setting}` and `{variable}` are its names there, written as they are.
  'workbench.serverAdmin.mocksAddress.sectionTitle': 'Adresă pentru mockuri',
  'workbench.serverAdmin.mocksAddress.none': 'Niciuna indicată',
  'workbench.serverAdmin.mocksAddress.statedSays':
    'Indicată în configurația serverului, ca {setting}. O modificare acolo necesită o repornire.',
  'workbench.serverAdmin.mocksAddress.noneSays':
    'Acest server nu primește niciun mock. Indicați una în configurația lui ca {setting} sau ca {variable}, apoi reporniți-l.',
  'workbench.serverAdmin.mocksAddress.workedOutSays':
    'Nu este indicată niciuna: un server care răspunde doar acestui computer își servește mockurile pe acest port.',
  'workbench.serverAdmin.mocksAddress.picture': 'Pe un dispozitiv alăturat, un mock alege unde rulează',
  'workbench.serverAdmin.mocks.description':
    'Mockurile care rulează pe acest server, indiferent de spațiul de lucru din care fac parte.',
  'workbench.serverAdmin.mocks.searchPlaceholder': 'Căutare mockuri după nume, spațiu de lucru sau adresă',
  'workbench.serverAdmin.mocks.columnMock': 'Mock',
  'workbench.serverAdmin.mocks.columnAddress': 'Adresă',
  'workbench.serverAdmin.mocks.columnValues': 'Valori de la',
  'workbench.serverAdmin.mocks.columnStarted': 'Pornit',
  'workbench.serverAdmin.mocks.columnCalls': 'Apeluri',
  'workbench.serverAdmin.mocks.addressWithheld': 'Vizibilă pentru membrii {workspace}',
  'workbench.serverAdmin.mocks.empty': 'Nu rulează niciun mock',
  'workbench.serverAdmin.mocks.emptyHint': 'Un mock pornit de un membru pe acest server apare aici.',
  'workbench.serverAdmin.mocks.noAddress': 'Acest server nu are nicio adresă pentru mockuri',
  'workbench.serverAdmin.mocks.noAddressHint':
    'Nu primește niciun mock până când nu este indicată una în configurația lui. Administrare › Server arată cum.',
  'workbench.serverAdmin.mocks.noMatch': 'Niciun mock nu corespunde.',
  'workbench.serverAdmin.mocks.stopConfirmTitle': 'Opriți acest mock?',
  'workbench.serverAdmin.mocks.stopConfirmBody':
    'Adresa lui nu mai răspunde până când un membru al {workspace} îl pornește din nou.',
  'workbench.serverAdmin.mocks.stopped': '{name} a fost oprit.',
  'workbench.serverAdmin.mocks.stopFailed': 'Mockul nu a putut fi oprit: {message}',

  // ── Users section ──────────────────────────────────────────────────
  'workbench.serverAdmin.users.sectionTitle': 'Utilizatori',
  'workbench.serverAdmin.users.nameRequired': 'Numele este obligatoriu',
  'workbench.serverAdmin.users.workspaceRequired': 'Acordați cel puțin un spațiu de lucru',
  'workbench.serverAdmin.users.emailPlaceholder': 'E-mail',
  'workbench.serverAdmin.users.emailRequired': 'E-mailul este obligatoriu. Utilizatorii se autentifică cu el.',
  'workbench.serverAdmin.users.emailInvalid': 'Introduceți o adresă de e-mail validă',
  'workbench.serverAdmin.users.initialPasswordPlaceholder': 'Parolă inițială (opțional)',
  'workbench.serverAdmin.users.passwordTooShort': 'Parola trebuie să aibă cel puțin 8 caractere',
  'workbench.serverAdmin.users.seatKeyPlaceholder': 'Cheie de loc individual (oh-license.…)',
  'workbench.serverAdmin.users.addUser': 'Adăugare utilizator',
  'workbench.serverAdmin.users.kindUser': 'Utilizator',
  'workbench.serverAdmin.users.kindService': 'Cont de serviciu',
  'workbench.serverAdmin.users.serviceExplainer':
    'Un cont de serviciu deține acordări de acces la spații de lucru și tokenuri legate pentru automatizare — nu se poate conecta niciodată și nu ocupă niciun loc. Generați-i tokenul pe pagina Dispozitive asociate.',
  'workbench.serverAdmin.users.serviceNamePlaceholder': 'Nume cont de serviciu (de ex. CI deploy)',
  'workbench.serverAdmin.users.addService': 'Adăugare cont de serviciu',
  'workbench.serverAdmin.users.serviceLimit':
    'Planul gratuit permite un număr limitat de conturi de serviciu: {limit}; orice licență plătită elimină limita.',
  'workbench.serverAdmin.users.licensesSoldAt': 'Licențele se vând la',
  'workbench.serverAdmin.users.neverSeenService': 'nefolosit niciodată',
  'workbench.serverAdmin.users.seatLimit':
    'Acest server a atins limita de locuri. Adăugați locuri la licența de echipă sau lipiți mai sus cheia de loc individual a utilizatorului care se alătură — îl admite fără a folosi un loc din rezervă.',
  'workbench.serverAdmin.users.seatsSoldAt': 'Locurile individuale se vând la',
  'workbench.serverAdmin.users.emptyDirectory': 'Niciun utilizator în director încă',
  'workbench.serverAdmin.users.emptyDirectoryHint':
    'Serverul rulează la nivelul individual. Adăugați un utilizator pentru a deschide nivelul de echipă.',
  'workbench.serverAdmin.users.deactivatedOn': 'Dezactivat la {date}',
  'workbench.serverAdmin.users.addedOn': 'adăugat la {date}',
  'workbench.serverAdmin.users.lastSeenOn': 'văzut ultima dată la {date}',
  'workbench.serverAdmin.users.neverSeen': 'neconectat niciodată',
  'workbench.serverAdmin.users.loadFailed': 'Încărcarea directorului de utilizatori a eșuat: {message}',
  'workbench.serverAdmin.users.addFailed': 'Adăugarea utilizatorului a eșuat: {message}',
  'workbench.serverAdmin.users.description':
    'Cine se poate conecta la această organizație și ce poate deschide fiecare.',
  'workbench.serverAdmin.users.searchPlaceholder': 'Căutare după nume sau e-mail',
  'workbench.serverAdmin.users.shownPeople': 'Persoane',
  'workbench.serverAdmin.users.shownServices': 'Conturi de serviciu',
  'workbench.serverAdmin.users.shownDeactivated': 'Dezactivați',
  'workbench.serverAdmin.users.columnUser': 'Utilizator',
  'workbench.serverAdmin.users.youMark': 'Tu',
  'workbench.serverAdmin.users.columnAccess': 'Acces la spații de lucru',
  'workbench.serverAdmin.users.columnLastSeen': 'Ultima vizită',
  'workbench.serverAdmin.users.deactivatedTag': 'Dezactivat',
  'workbench.serverAdmin.users.signsInWithToken': 'Se conectează cu un token',
  'workbench.serverAdmin.users.noEmail': 'Fără e-mail',
  'workbench.serverAdmin.users.noMatch': 'Niciun utilizator nu corespunde.',
  'workbench.serverAdmin.users.nameLabel': 'Nume',
  'workbench.serverAdmin.users.emailHint': 'Cu el se conectează.',
  'workbench.serverAdmin.users.accessHint': 'Alte spații de lucru pot fi adăugate ulterior.',
  'workbench.serverAdmin.users.signInTitle': 'Conectare',
  'workbench.serverAdmin.users.none': 'Nesetat',
  'workbench.serverAdmin.users.saved': 'Modificări salvate.',
  'workbench.serverAdmin.users.saveFailed': 'Unele modificări nu au fost salvate: {message}',

  // ── Personal-seat admission tag ────────────────────────────────────
  'workbench.serverAdmin.seat.tag': 'Loc individual',
  'workbench.serverAdmin.seat.healthyTooltip':
    'Admis prin propriul loc individual ({id}) — nu se contorizează în rezerva acestui server.',
  'workbench.serverAdmin.seat.lapsedTooltip':
    'Locul individual ({id}) are starea: {status}. Rămâne conectat — o expirare nu evacuează niciodată — dar locul nu se mai reînnoiește.',
  'workbench.serverAdmin.seat.absorbTitle': 'Absorbiți acest loc în rezervă?',
  'workbench.serverAdmin.seat.absorbDescription':
    'Utilizatorul devine un loc obișnuit din rezervă, iar licența sa individuală nu se mai reînnoiește aici. Această acțiune nu poate fi anulată.',
  'workbench.serverAdmin.seat.absorbOk': 'Absorbire',
  'workbench.serverAdmin.seat.absorbCta': 'Absorbire în rezervă',
  'workbench.serverAdmin.seat.absorbed': 'Loc absorbit în rezervă.',
  'workbench.serverAdmin.seat.absorbFailed': 'Absorbirea locului a eșuat: {message}',

  // ── Deactivation ───────────────────────────────────────────────────
  'workbench.serverAdmin.deactivate.title': 'Dezactivați acest utilizator?',
  'workbench.serverAdmin.deactivate.description':
    'Tokenurile sale sunt revocate, iar conexiunile active sunt închise. Readmiteți-l mai târziu adăugând din nou aceeași adresă de e-mail.',
  'workbench.serverAdmin.deactivate.cta': 'Dezactivare',
  'workbench.serverAdmin.deactivate.done':
    'Utilizator dezactivat. Tokenurile sale au fost revocate, iar conexiunile active închise.',
  'workbench.serverAdmin.deactivate.failed': 'Dezactivarea a eșuat: {message}',

  // ── Grants editor ──────────────────────────────────────────────────
  'workbench.serverAdmin.grants.roleViewer': 'Observator',
  'workbench.serverAdmin.grants.roleEditor': 'Editor',
  'workbench.serverAdmin.grants.roleOwner': 'Proprietar',
  'workbench.serverAdmin.grants.none': 'Niciun acces la spații de lucru încă.',
  'workbench.serverAdmin.grants.idpTooltip':
    'Acordat prin maparea furnizorului de identitate. Revocarea ține doar până când următoarea autentificare SSO o reaplică.',
  'workbench.serverAdmin.grants.workspacePlaceholder': 'Spațiu de lucru',
  'workbench.serverAdmin.grants.everyWorkspace': 'Acordat pe fiecare spațiu de lucru.',
  'workbench.serverAdmin.grants.grantFailed': 'Acordarea a eșuat: {message}',
  'workbench.serverAdmin.grants.revokeFailed': 'Revocarea acordării a eșuat: {message}',
  'workbench.serverAdmin.grants.remove': 'Eliminare',
  'workbench.serverAdmin.grants.undo': 'Anulare',
  'workbench.serverAdmin.grants.addPlaceholder': 'Adăugare la un spațiu de lucru',
  'workbench.serverAdmin.grants.add': 'Adăugare',

  // ── Password modal ─────────────────────────────────────────────────
  'workbench.serverAdmin.password.setTitle': 'Setare parolă — {name}',
  'workbench.serverAdmin.password.resetTitle': 'Resetare parolă — {name}',
  'workbench.serverAdmin.password.explainer':
    'Utilizatorul se conectează cu adresa de e-mail și această parolă la poarta web a serverului. Transmiteți-i-o direct — este stocată ca hash pe server și nu poate fi citită înapoi.',
  'workbench.serverAdmin.password.placeholder': 'Parolă nouă (minimum 8 caractere)',
  'workbench.serverAdmin.password.setCta': 'Setare parolă',
  'workbench.serverAdmin.password.resetCta': 'Resetare parolă',
  'workbench.serverAdmin.password.removeCta': 'Eliminare parolă',
  'workbench.serverAdmin.password.setDone': 'Parolă setată.',
  'workbench.serverAdmin.password.removedDone': 'Parolă eliminată.',
  'workbench.serverAdmin.password.updateFailed': 'Actualizarea parolei a eșuat: {message}',
  'workbench.serverAdmin.password.needsEmail': 'Setați mai întâi un e-mail — utilizatorii se autentifică cu el.',
  'workbench.serverAdmin.password.label': 'Parolă',
  'workbench.serverAdmin.password.isSet': 'Setată',

  // ── Email modal (the client sign-in plan D5) ────────────────────────
  'workbench.serverAdmin.email.setTitle': 'Setare e-mail — {name}',
  'workbench.serverAdmin.email.explainer':
    'Utilizatorii se autentifică cu e-mailul lor — pe pagina serverului și din fiecare client. Fără e-mail, acest utilizator nu se poate autentifica pe nicio cale.',
  'workbench.serverAdmin.email.setCta': 'Setare e-mail',
  'workbench.serverAdmin.email.setDone': 'E-mail setat.',
  'workbench.serverAdmin.email.updateFailed': 'Setarea e-mailului a eșuat: {message}',

  // ── Git email modal ────────────────────────────────────────────────
  'workbench.serverAdmin.gitEmail.setTitle': 'Setare e-mail Git — {name}',
  'workbench.serverAdmin.gitEmail.changeTitle': 'Schimbare e-mail Git — {name}',
  'workbench.serverAdmin.gitEmail.explainer':
    'Commit-urile care poartă munca acestui utilizator sunt semnate cu această adresă, ca să se lege de profilul său de pe gazda Git. Fără una, se folosește adresa din director, apoi o adresă noreply.',
  'workbench.serverAdmin.gitEmail.placeholder': 'e-mail autor commit',
  'workbench.serverAdmin.gitEmail.setCta': 'Setare e-mail Git',
  'workbench.serverAdmin.gitEmail.changeCta': 'Schimbare e-mail Git',
  'workbench.serverAdmin.gitEmail.removeCta': 'Eliminare suprascriere',
  'workbench.serverAdmin.gitEmail.setDone': 'E-mail Git setat.',
  'workbench.serverAdmin.gitEmail.removedDone': 'Suprascrierea e-mailului Git a fost eliminată.',
  'workbench.serverAdmin.gitEmail.updateFailed': 'Actualizarea e-mailului Git a eșuat: {message}',
  'workbench.serverAdmin.gitEmail.label': 'E-mail Git',
  'workbench.serverAdmin.gitEmail.sameAsEmail': 'Același ca e-mailul',

  // ── Functional roles ───────────────────────────────────────────────
  'workbench.serverAdmin.roles.daemonAdmin': 'Administrator',
  'workbench.serverAdmin.roles.createWorkspaces': 'Creare spații de lucru',
  'workbench.serverAdmin.roles.daemonAdminGranted': 'Acum este administrator.',
  'workbench.serverAdmin.roles.daemonAdminRevoked': 'Rolul de administrator a fost revocat.',
  'workbench.serverAdmin.roles.createWorkspacesGranted': 'Acum poate crea spații de lucru.',
  'workbench.serverAdmin.roles.createWorkspacesRevoked': 'Nu mai poate crea spații de lucru.',
  'workbench.serverAdmin.roles.lastAdmin':
    'acesta este singurul administrator — faceți mai întâi pe altcineva administrator',
  'workbench.serverAdmin.roles.updateFailed': 'Schimbarea rolului a eșuat: {message}',
  'workbench.serverAdmin.roles.daemonAdminSays':
    'Gestionează utilizatorii, dispozitivele și rapoartele. Singur, nu deschide niciun spațiu de lucru.',
  'workbench.serverAdmin.roles.createWorkspacesSays': 'Poate crea spații de lucru noi în această organizație.',

  // ── Git section ────────────────────────────────────────────────────
  'workbench.serverAdmin.git.sectionTitle': 'Git',
  'workbench.serverAdmin.git.workspaceLabel': 'Spațiu de lucru',
  'workbench.serverAdmin.git.description':
    'Fiecare spațiu de lucru de pe acest server și folderul în care i se face commit muncii. Căile sunt pe discul serverului.',
  'workbench.serverAdmin.git.searchPlaceholder': 'Căutare spații de lucru',
  'workbench.serverAdmin.git.noMatch': 'Niciun spațiu de lucru nu corespunde.',
  'workbench.serverAdmin.git.empty': 'Acest server nu are încă niciun spațiu de lucru',
  'workbench.serverAdmin.git.columnBranch': 'Ramură',
  'workbench.serverAdmin.git.columnChanges': 'Modificări',
  'workbench.serverAdmin.git.columnRemote': 'La distanță',
  'workbench.serverAdmin.git.columnLastCommit': 'Ultimul commit',
  'workbench.serverAdmin.git.noFolder': 'Fără folder',
  'workbench.serverAdmin.git.withFolder': 'Cu folder',
  'workbench.serverAdmin.git.detached': 'Detașat',
  'workbench.serverAdmin.git.clean': 'Curat',
  'workbench.serverAdmin.git.uncommitted': '{count} fără commit',
  'workbench.serverAdmin.git.uncommittedChanges': 'Modificări fără commit',
  'workbench.serverAdmin.git.inSync': 'Sincronizat',
  'workbench.serverAdmin.git.ahead': 'Înainte cu {count}',
  'workbench.serverAdmin.git.behind': 'În urmă cu {count}',
  'workbench.serverAdmin.git.filterAhead': 'Înainte',
  'workbench.serverAdmin.git.filterBehind': 'În urmă',
  'workbench.serverAdmin.git.noRemote': 'Fără ramură la distanță',
  'workbench.serverAdmin.git.noCommits': 'Niciun commit încă',
  'workbench.serverAdmin.git.recentCommits': 'Commituri recente',
  'workbench.serverAdmin.git.onBranch': 'Pe ramura',
  'workbench.serverAdmin.git.pickBranch': 'Alege o ramură',
  'workbench.serverAdmin.git.showMore': 'Arată mai multe',
  'workbench.serverAdmin.git.showFewer': 'Arată mai puține',

  // ── Audit reports ──────────────────────────────────────────────────
  'workbench.serverAdmin.audit.description':
    'Fiecare decizie de permisiune luată de acest server și fiecare admitere de dispozitiv, cele mai noi primele.',
  'workbench.serverAdmin.audit.capAdmission': 'Admitere (conectare)',
  'workbench.serverAdmin.audit.capAdminPlane': 'Planul de administrare',
  'workbench.serverAdmin.audit.capOperatorPlane': 'Doar operatorul',
  'workbench.serverAdmin.audit.capSsoGrant': 'Acordare SSO (mapare)',
  'workbench.serverAdmin.audit.capSsoRevoke': 'Revocare SSO (mapare)',
  'workbench.serverAdmin.audit.capSsoAdmin': 'Administrator SSO (declarat)',
  'workbench.serverAdmin.audit.capDeviceLogin': 'Conectare dispozitiv (aprobată)',
  'workbench.serverAdmin.audit.capWorkspaceRead': 'Citire spațiu de lucru',
  'workbench.serverAdmin.audit.capWorkspaceWrite': 'Scriere spațiu de lucru',
  'workbench.serverAdmin.audit.capWorkspaceList': 'Listare spații de lucru',
  'workbench.serverAdmin.audit.searchPlaceholder': 'Caută în tot jurnalul',
  'workbench.serverAdmin.audit.rangeLastHour': 'Ultima oră',
  'workbench.serverAdmin.audit.rangeLast24Hours': 'Ultimele 24 de ore',
  'workbench.serverAdmin.audit.rangeLast7Days': 'Ultimele 7 zile',
  'workbench.serverAdmin.audit.rangeLast30Days': 'Ultimele 30 de zile',
  'workbench.serverAdmin.audit.colWhen': 'Când',
  'workbench.serverAdmin.audit.colOutcome': 'Rezultat',
  'workbench.serverAdmin.audit.colEvent': 'Eveniment',
  'workbench.serverAdmin.audit.colCapability': 'Capacitate',
  'workbench.serverAdmin.audit.colWorkspace': 'Spațiu de lucru',
  'workbench.serverAdmin.audit.outcomeAllowed': 'Permis',
  'workbench.serverAdmin.audit.outcomeDenied': 'Refuzat',
  'workbench.serverAdmin.audit.reasonNoCurrentUser': 'Nimeni nu era conectat',
  'workbench.serverAdmin.audit.reasonWorkspaceIdRequired': 'Nu a fost indicat niciun spațiu de lucru',
  'workbench.serverAdmin.audit.reasonNoWorkspaceRole': 'Nu este membru al spațiului de lucru',
  'workbench.serverAdmin.audit.reasonInsufficientRole': 'Rolul său nu permite acest lucru',
  'workbench.serverAdmin.audit.reasonWorkspaceCreateNotGranted': 'Nu poate crea spații de lucru',
  'workbench.serverAdmin.audit.reasonNotAdmin': 'Nu este administrator al serverului',
  'workbench.serverAdmin.audit.reasonNotOperator': 'Doar operatorul serverului poate face acest lucru',
  'workbench.serverAdmin.audit.reasonUnknownCapability': 'Serverul nu cunoaște această permisiune',
  'workbench.serverAdmin.audit.reasonAuthRequired': 'Neconectat',
  'workbench.serverAdmin.audit.reasonSeatLimit': 'Serverul a atins limita de locuri',
  'workbench.serverAdmin.audit.reasonServiceLimit': 'Serverul a atins limita de conturi de serviciu',
  'workbench.serverAdmin.audit.reasonPersonalSeatsDisabled': 'Locurile individuale sunt dezactivate',
  'workbench.serverAdmin.audit.reasonPersonalLicenseInvalid': 'Cheia sa de loc individual nu este validă',
  'workbench.serverAdmin.audit.reasonPersonalLicenseMismatch': 'Cheia sa de loc individual aparține altcuiva',
  'workbench.serverAdmin.audit.reasonPersonalLicenseNoIdentity': 'Cheia sa de loc individual nu numește pe nimeni',
  'workbench.serverAdmin.audit.openAsked': 'Ce s-a cerut',
  'workbench.serverAdmin.audit.openWho': 'Cine, unde și când',
  'workbench.serverAdmin.audit.openLine': 'Rândul așa cum îl scrie exportul',
  'workbench.serverAdmin.audit.factPermission': 'Permisiune',
  'workbench.serverAdmin.audit.factReason': 'Motiv',
  'workbench.serverAdmin.audit.factUserId': 'ID utilizator',
  'workbench.serverAdmin.audit.factWorkspaceId': 'ID spațiu de lucru',
  'workbench.serverAdmin.audit.noSuchUser': 'Niciun astfel de utilizator în director',
  'workbench.serverAdmin.audit.refresh': 'Reîmprospătare',
  'workbench.serverAdmin.audit.exportJsonl': 'Export JSONL',
  'workbench.serverAdmin.audit.empty': 'Niciun rând de audit încă',
  'workbench.serverAdmin.audit.noMatch': 'Niciun rând de audit nu se potrivește.',
  'workbench.serverAdmin.audit.readingOlder': 'Se citesc rândurile mai vechi…',
  'workbench.serverAdmin.audit.endOfLog': 'Sfârșitul jurnalului',

  // ── What narrows a list, on every Administration page that is one ──
  'workbench.serverAdmin.list.countShown': '{shown} din {total}',
  'workbench.serverAdmin.list.countAndMore': '{count}+',
  'workbench.serverAdmin.list.filterBy': 'Filtru: {column}',
  'workbench.serverAdmin.list.clear': 'Golește',
  'workbench.serverAdmin.list.clearFilters': 'Golește filtrele',
  'workbench.serverAdmin.list.last24Hours': 'Ultimele 24 de ore',
  'workbench.serverAdmin.list.last7Days': 'Ultimele 7 zile',
  'workbench.serverAdmin.list.over30Days': 'Acum peste 30 de zile',
  'workbench.serverAdmin.list.never': 'Niciodată',
  'workbench.serverAdmin.list.unknownType': 'Necunoscut',
  'workbench.serverAdmin.list.noAccess': 'Fără acces',

  // ── Paired devices page ────────────────────────────────────────────
  'workbench.serverAdmin.devices.searchPlaceholder': 'Căutare după etichetă sau utilizator',
  'workbench.serverAdmin.devices.groupDevices': 'Dispozitive',
  'workbench.serverAdmin.devices.groupSessions': 'Sesiuni de conectare',
  'workbench.serverAdmin.devices.countEnded': 'Revocate sau expirate',
  'workbench.serverAdmin.devices.devicesHint': 'Fiecare se conectează cu un token de acces propriu.',
  'workbench.serverAdmin.devices.sessionsHint':
    'O conectare deschide o sesiune; aceasta se încheie singură sau când este revocată.',
  'workbench.serverAdmin.devices.endedHint': 'Nu se mai pot conecta; sunt păstrate pentru evidență.',
  'workbench.serverAdmin.devices.columnDevice': 'Dispozitiv',
  'workbench.serverAdmin.devices.columnStatus': 'Stare',
  'workbench.serverAdmin.devices.columnLastUsed': 'Ultima utilizare',
  'workbench.serverAdmin.devices.stateConnected': 'Conectat',
  'workbench.serverAdmin.devices.stateNotConnected': 'Neconectat',
  'workbench.serverAdmin.devices.stateRevoked': 'Revocat',
  'workbench.serverAdmin.devices.stateExpired': 'Expirat',
  'workbench.serverAdmin.devices.neverUsed': 'Nefolosit niciodată',
  'workbench.serverAdmin.devices.neverSeen': 'Nevăzută niciodată',
  'workbench.serverAdmin.devices.noUser': 'Niciun utilizator',
  'workbench.serverAdmin.devices.noLabel': 'Fără etichetă',
  'workbench.serverAdmin.devices.kind.extension': 'Extensie de browser',
  'workbench.serverAdmin.devices.kind.desktop': 'Aplicația desktop',
  'workbench.serverAdmin.devices.kind.web': 'Filă de browser',
  'workbench.serverAdmin.devices.kind.cli': 'Linie de comandă',
  'workbench.serverAdmin.devices.kind.daemon': 'Server',
  'workbench.serverAdmin.devices.kind.agent': 'Agent',
  'workbench.serverAdmin.devices.runsOn': '{what} pe {os}',
  'workbench.serverAdmin.devices.factLabel': 'Etichetă',
  'workbench.serverAdmin.devices.factId': 'ID',
  'workbench.serverAdmin.devices.empty': 'Niciun dispozitiv încă',
  'workbench.serverAdmin.devices.emptyHint':
    'Generați un token și lipiți-l într-un dispozitiv sau asociați un dispozitiv și puneți-l să introducă codul.',
  'workbench.serverAdmin.devices.emptySessions': 'Nicio sesiune de conectare nu este deschisă',
  'workbench.serverAdmin.devices.emptyEnded': 'Nimic nu a fost revocat și nimic nu a expirat',
  'workbench.serverAdmin.devices.noMatch': 'Niciun dispozitiv și nicio sesiune nu corespunde.',
  'workbench.serverAdmin.devices.generateSays':
    'Un token este un secret pe care îl lipiți chiar dvs. într-un dispozitiv sau îl dați unui script. Este afișat o singură dată.',
  'workbench.serverAdmin.devices.generateNamePlaceholder': 'de ex. CI deploy',
  'workbench.serverAdmin.devices.advanced': 'Avansat',
  'workbench.serverAdmin.devices.new.ownerLabel': 'Pentru cine este?',
  'workbench.serverAdmin.devices.new.ownerRequired': 'Alegeți pentru cine este.',
  'workbench.serverAdmin.devices.new.ownerPeople': 'Persoane',
  'workbench.serverAdmin.devices.new.ownerServices': 'Conturi de serviciu',
  'workbench.serverAdmin.devices.new.ownerNobodyGroup': 'Nimeni',
  'workbench.serverAdmin.devices.new.ownerNobody': 'Nimeni — serverul însuși',
  'workbench.serverAdmin.devices.new.ownerSaysUser': 'Se conectează ca {name} și poate face ce poate {name}.',
  'workbench.serverAdmin.devices.new.ownerSaysNobody':
    'Se conectează ca serverul însuși și poate face tot ce poate un administrator.',
  'workbench.serverAdmin.devices.new.nameLabel': 'Nume',
  'workbench.serverAdmin.devices.new.nameRequired': 'Dați-i un nume.',
  'workbench.serverAdmin.devices.new.nameHint': 'Lista îl afișează cu acest nume.',
  'workbench.serverAdmin.devices.new.kindLabel': 'Ce conectați?',
  'workbench.serverAdmin.devices.new.kindRequired': 'Alegeți ce conectați.',
  'workbench.serverAdmin.devices.new.kindCli': 'Linie de comandă sau script',
  'workbench.serverAdmin.devices.new.kindSays.browsers': 'Chrome, Edge, Firefox sau Safari',
  'workbench.serverAdmin.devices.new.kindSays.systems': 'macOS, Windows sau Linux',
  'workbench.serverAdmin.devices.new.kindSays.desktop': 'O aplicație pe un calculator',
  'workbench.serverAdmin.devices.new.kindSays.extension': 'O aplicație într-un browser',
  'workbench.serverAdmin.devices.new.kindSays.cli': 'Un script, o sarcină sau un terminal',
  'workbench.serverAdmin.devices.new.ownerSearch': 'Căutați persoane și conturi de serviciu',
  'workbench.serverAdmin.devices.new.ownerNoMatch': 'Nicio potrivire.',
  'workbench.serverAdmin.devices.new.ownerNobodyUnder': 'Fără utilizator: tot ce poate un administrator',
  'workbench.serverAdmin.devices.new.ownerChange': 'Schimbați',
  'workbench.serverAdmin.devices.pair.says':
    'Dispozitivul primește un cod de 6 cifre de tastat. Niciun token nu trece prin mâinile dvs.',
  'workbench.serverAdmin.devices.pair.namePlaceholder': 'de ex. Laptopul lui Jane',
  'workbench.serverAdmin.devices.pair.start': 'Obțineți un cod',
  'workbench.serverAdmin.devices.pair.waiting': 'Se așteaptă ca dispozitivul să folosească codul…',
  'workbench.serverAdmin.devices.pair.otherAddresses': 'Alte adrese ale acestui server',
  'workbench.serverAdmin.devices.pair.thisComputer': 'acest computer',
  'workbench.serverAdmin.devices.pair.linkSays':
    'Dispozitivul nu are câmp pentru cod? Deschideți acest link pe el. Pagina lui dă un token de lipit.',
  'workbench.serverAdmin.devices.pair.pairedTitle': '{name} este asociat',
  'workbench.serverAdmin.devices.pair.pairedSays': 'Este acum în listă și se conectează singur.',
  'workbench.serverAdmin.devices.pair.expiredTitle': 'Codul a expirat',
  'workbench.serverAdmin.devices.pair.expiredSays': 'Nu s-a asociat nimic. Un cod nou este valabil 5 minute.',
  'workbench.serverAdmin.devices.pair.again': 'Obțineți un cod nou',
  'workbench.serverAdmin.devices.steps.settings': 'Setări',
  'workbench.serverAdmin.devices.steps.address.lead': 'În',
  'workbench.serverAdmin.devices.steps.address.tail': 'tastați această adresă:',
  'workbench.serverAdmin.devices.steps.code.lead': 'Alegeți',
  'workbench.serverAdmin.devices.steps.code.tail': 'și tastați acest cod:',
  'workbench.serverAdmin.devices.steps.token.lead': 'Alegeți',
  'workbench.serverAdmin.devices.steps.token.tail': 'și lipiți tokenul.',
  'workbench.serverAdmin.devices.steps.command': 'Pe mașina pe care rulează scriptul, rulați o dată:',
  'workbench.serverAdmin.devices.steps.commandOr': 'Sau păstrați tokenul în OH_TOKEN acolo unde rulează scriptul.',
  'workbench.serverAdmin.devices.summary.forUser': '{kind} · pentru {name}',
  'workbench.serverAdmin.devices.summary.forNobody': '{kind} · pentru serverul însuși',
  'workbench.serverAdmin.devices.cards.open.title': 'Deschideți {page}',
  'workbench.serverAdmin.devices.cards.open.lead': 'Pe dispozitiv, în',
  'workbench.serverAdmin.devices.cards.open.tail': 'din OpenHeaders, mergeți la:',
  'workbench.serverAdmin.devices.cards.address.title': 'Tastați adresa',
  'workbench.serverAdmin.devices.cards.address.unknown': 'Adresa acestui server',
  'workbench.serverAdmin.devices.cards.code.title': 'Tastați codul',
  'workbench.serverAdmin.devices.cards.paste.title': 'Lipiți tokenul',
  'workbench.serverAdmin.devices.token.title': 'Tokenul',
  'workbench.serverAdmin.devices.token.once': 'afișat o singură dată',
  'workbench.serverAdmin.devices.revokeSessionBody':
    'Utilizatorul este deconectat imediat. Se conectează din nou pentru a reveni.',
  'workbench.serverAdmin.devices.openClient': 'Client',
  'workbench.serverAdmin.devices.openToken': 'Token',
  'workbench.serverAdmin.devices.openSession': 'Sesiune',
  'workbench.serverAdmin.devices.factKind': 'Tip',
  'workbench.serverAdmin.devices.factBrowser': 'Browser',
  'workbench.serverAdmin.devices.factSystem': 'Sistem de operare',
  'workbench.serverAdmin.devices.factMachine': 'Numele computerului',
  'workbench.serverAdmin.devices.factAdded': 'Adăugat',
  'workbench.serverAdmin.devices.factSignedIn': 'Conectare',
  'workbench.serverAdmin.devices.factExpires': 'Expiră',
  'workbench.serverAdmin.devices.nothingSaid': 'Clientul său nu a spus ce este.',
} as const satisfies Catalog;
