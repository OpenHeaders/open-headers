/**
 * Workbench editors — the API spec editor — Romanian. Mirrors
 * `catalogs/en/workbench-editors-spec.ts` key for key. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto `package` /
 * `import` / `service` / `message` / `enum`) and ride raw; `Files` is
 * app grouping and translates (Fișiere). The AsyncAPI Send/Receive
 * badges mirror the document's `action` enum and stay raw — a
 * different referent from the Send button mint Trimitere. `ROOT` badge
 * raw; `baseUrl` verbatim as a bare variable name (never compounded).
 * Field chips translate per the de/es parity lock (nume / descriere /
 * antete / parametri / corp) with `auth` riding raw as the code-ish
 * field id. specificație = spec; colecție = collection; Prezentare
 * generală = the Overview pane title (the outline). MINTS: streaming
 * modes Unar / Streaming pe server / Streaming pe client / Streaming
 * bidirecțional (streaming raw as the protocol loanword) —
 * editors-grpc ro reuses; fișier Root = Root file (Root raw);
 * Sincronizat = in sync; deviere = the drift (the specification
 * changed since the last update) / diferențe = the differences.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Specificația nu a fost găsită.',
  'workbench.editors.spec.deletedElsewhere': 'Această specificație a fost ștearsă într-o altă sesiune.',
  'workbench.editors.spec.saveFailed': 'Specificația nu a putut fi salvată.',
  'workbench.editors.spec.toolbar.goToSymbol': 'Către simbol',
  'workbench.editors.spec.convert.refused': 'Textul nu a putut fi convertit: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'Conversie în JSON?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Acest YAML conține {count} comentariu. JSON nu poate conține comentarii, așa că nu va fi păstrat. Anularea readuce YAML-ul.',
      few: 'Acest YAML conține {count} comentarii. JSON nu poate conține comentarii, așa că nu vor fi păstrate. Anularea readuce YAML-ul.',
      other:
        'Acest YAML conține {count} de comentarii. JSON nu poate conține comentarii, așa că nu vor fi păstrate. Anularea readuce YAML-ul.',
    }),
  'workbench.editors.spec.convert.confirmOk': 'Conversie',
  'workbench.editors.spec.upgrade.pick': 'Actualizare la {format}',
  'workbench.editors.spec.upgrade.refused': 'Textul nu a putut fi actualizat: {reason}',
  'workbench.editors.spec.upgrade.confirmTitle': 'Actualizare la {format}?',
  'workbench.editors.spec.upgrade.confirmLead': 'Întregul text este rescris ca {format}. Anularea îl readuce.',
  'workbench.editors.spec.upgrade.confirmLeft': 'Noul text nu are loc pentru:',
  'workbench.editors.spec.upgrade.confirmOk': 'Actualizare',
  'workbench.editors.spec.upgrade.left.socketSchemes': 'Scheme prin care nu se trimite nicio cerere: {schemes}',
  'workbench.editors.spec.upgrade.left.listFormat': 'Cum este scrisă o listă: {format} ({place})',
  'workbench.editors.spec.upgrade.left.emptyValue': 'O valoare goală permisă într-un câmp de formular ({place})',
  'workbench.editors.spec.upgrade.left.bodyName': 'Numele unui corp: „{name}” ({place})',
  'workbench.editors.spec.upgrade.left.contentTypes':
    'Tipuri de conținut listate fără nimic de purtat: {keyword} ({place})',
  'workbench.editors.spec.upgrade.left.unusedBody':
    'Un corp reutilizabil pe care nu îl folosește nicio operație ({place})',
  'workbench.editors.spec.upgrade.left.comments': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} comentariu',
      few: '{count} comentarii',
      other: '{count} de comentarii',
    }),
  'workbench.editors.spec.nameKept':
    'Fișierul păstrează numele {name}: această specificație are deja un fișier numit {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'Acest fișier conține YAML, așa că numele lui nu se poate termina în .json.',
  'workbench.editors.spec.outline.renameHoldsJson': 'Acest fișier conține JSON, așa că numele lui se termină în .json.',
  'workbench.editors.spec.validation.clean': 'Nicio problemă găsită',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} eroare', few: '{count} erori', other: '{count} de erori' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} avertisment',
      few: '{count} avertismente',
      other: '{count} de avertismente',
    }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} sugestie', few: '{count} sugestii', other: '{count} de sugestii' }),
  'workbench.editors.spec.problems.line': 'Linia {line}',
  'workbench.editors.spec.rules.builtIn': 'Reguli {format}, incluse',
  'workbench.editors.spec.rules.fromRulesFile':
    'Reguli {format}, din regulile de specificații ale acestui spațiu de lucru',
  'workbench.editors.spec.rules.rulesFileNotUsed':
    'Reguli {format}, incluse: regulile de specificații ale acestui spațiu de lucru nu au fost folosite',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'încă {count} constatare, nelistată',
      few: 'încă {count} constatări, nelistate',
      other: 'încă {count} de constatări, nelistate',
    }),
  'workbench.editors.spec.rules.elsewhere': 'Regulile {format} rulează în Chrome și Edge',
  'workbench.editors.spec.rules.gaveUp': 'Regulile nu s-au încheiat pe acest text',
  'workbench.editors.spec.rules.failed': 'Regulile nu au putut rula: {reason}',
  'workbench.editors.spec.rules.checking': 'Se verifică regulile…',
  'workbench.editors.spec.rules.again': 'Reîncercare',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'În acest editor',
  'workbench.editors.spec.lint.tab.command': 'Comandă',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Arată comanda',
  'workbench.editors.spec.lint.ci.provider': 'Furnizor',
  'workbench.editors.spec.lint.command.run': 'Rulează în terminal',
  'workbench.editors.spec.lint.command.noFolder': 'Acest spațiu de lucru nu are un dosar pe disc.',
  'workbench.editors.spec.lint.command.installBody':
    'Această linie este rulată de instrumentul de linie de comandă oh, care nu este încă instalat pe acest computer. Rulați aceasta în orice terminal pentru a-l instala, apoi apăsați din nou „Rulează în terminal”:',
  'workbench.editors.spec.lint.notCheckedHere':
    'Regulile {format} nu au verificat acest text aici; comanda {command} o face.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'Acest format nu are reguli: se verifică doar dacă textul poate fi analizat.',
  'workbench.editors.spec.lint.command.how':
    'Rulați din rădăcina folderului spațiului de lucru pentru a verifica fișierul salvat.',
  'workbench.editors.spec.lint.command.pathHeld':
    'Calea acestei specificații are caractere pe care un shell le citește în felul lui: tastați-o în loc de {placeholder}.',
  'workbench.editors.spec.rulesFile.empty': 'Acest spațiu de lucru nu are reguli de specificații proprii.',
  'workbench.editors.spec.rulesFile.none.title': 'Nicio regulă de specificații încă',
  'workbench.editors.spec.rulesFile.none.sentence':
    'Regulile după care sunt verificate specificațiile OpenAPI și AsyncAPI din acest spațiu de lucru. Fără reguli proprii, se aplică regulile incluse.',
  'workbench.editors.spec.rulesFile.start.builtIn.label': 'Începere de la regulile incluse',
  'workbench.editors.spec.rulesFile.start.builtIn.description': 'Ambele seturi incluse, nimic schimbat',
  'workbench.editors.spec.rulesFile.start.regrade.label': 'Dezactivarea unei reguli sau transformarea ei în eroare',
  'workbench.editors.spec.rulesFile.start.regrade.description': 'Cu câte un exemplu activat',
  'workbench.editors.spec.rulesFile.start.ownRule.label': 'Scrierea unei reguli proprii',
  'workbench.editors.spec.rulesFile.start.ownRule.description': 'Cu o regulă de exemplu activată',
  'workbench.editors.spec.rulesFile.start.preview': 'Textul de pornire',
  'workbench.editors.spec.rulesFile.says':
    'Fiecare specificație OpenAPI și AsyncAPI din acest spațiu de lucru este verificată după aceste reguli.',
  'workbench.editors.spec.rulesFile.info.title': 'Ce fac regulile de specificații',
  'workbench.editors.spec.rulesFile.info.summary':
    'Citite de comanda {command} și în timp ce tastați în Chrome și Edge.',
  'workbench.editors.spec.rulesFile.info.examples': 'Exemple',
  'workbench.editors.spec.rulesFile.info.off': 'dezactivează o regulă inclusă',
  'workbench.editors.spec.rulesFile.info.grade': 'transformă una în eroare',
  'workbench.editors.spec.rulesFile.info.ownRule': 'adaugă o regulă proprie',
  'workbench.editors.spec.rulesFile.reads': 'Regulile de specificații sunt valide',
  'workbench.editors.spec.rulesFile.elsewhere': 'Regulile de specificații sunt verificate în Chrome și Edge',
  'workbench.editors.spec.rulesFile.tooLong':
    'Regulile de specificații sunt prea lungi pentru a fi salvate: cel mult {max} de caractere.',
  'workbench.editors.spec.rulesFile.saveFailed': 'Regulile de specificații nu au putut fi salvate.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': 'Textul este mai mare decât pot fi regulile de specificații',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'Textul nu poate fi citit nici ca YAML, nici ca JSON',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'Acestea nu sunt reguli de specificații: textul nu conține nici cheia rules, nici cheia extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey': 'Cheia „{name}” nu poate sta aici în regulile de specificații',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': 'Setul „{name}” nu este un set inclus',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'Acesta nu este numele unui set inclus',
  'workbench.editors.spec.rulesFile.refusal.ruleName': 'Numele „{name}” nu poate fi al unei reguli',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'Niciun set extins de acest fișier nu conține o regulă numită „{name}”',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': 'Funcția „{name}” nu este una dintre funcțiile regulilor',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'Această regulă nu numește nicio funcție',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText':
    'Regulile de specificații nu pot conține marcajul {mark} într-un text',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath':
    'Aici cheia field este un nume, nu o cale care începe cu simbolul $',
  'workbench.editors.spec.rulesFile.refusal.given.other':
    'Această cale given nu poate fi scrisă în regulile de specificații',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'O cale given începe la rădăcina documentului, simbolul $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'Această cale given este mai lungă decât se permite',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'Această cale given are un pas care nu poate fi scris în regulile de specificații',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'Un nume între ghilimele din această cale given nu este închis sau conține o bară oblică inversă ori un sfârșit de linie',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'Un filtru din această cale given nu este închis sau urmează text după sfârșitul căii',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'Un filtru din această cale given apelează ceva, iar regulile de specificații nu au voie',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'Un filtru din această cale given ajunge la un membru altfel decât printr-un nume sau un index',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'Această cale given folosește un nume nepermis în regulile de specificații',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'Un filtru din această cale given conține un cuvânt sau un semn necunoscut regulilor de specificații',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'Filtrele din această cale given sunt imbricate prea adânc',
  'workbench.editors.spec.rulesFile.refusal.engine': 'Motorul de reguli a respins acest fișier',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'Regulile de specificații nu pot conține așa ceva',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Marcare ca fișier Root',
  'workbench.editors.spec.outline.groups.servers': 'Servers',
  'workbench.editors.spec.outline.groups.tags': 'Tags',
  'workbench.editors.spec.outline.groups.paths': 'Paths / Endpoints',
  'workbench.editors.spec.outline.groups.components': 'Components',
  'workbench.editors.spec.outline.groups.schemas': 'Schemas',
  'workbench.editors.spec.outline.groups.securitySchemes': 'Security Schemes',
  'workbench.editors.spec.outline.groups.security': 'Security',
  'workbench.editors.spec.outline.groups.package': 'Package',
  'workbench.editors.spec.outline.groups.imports': 'Imports',
  'workbench.editors.spec.outline.groups.services': 'Services',
  'workbench.editors.spec.outline.groups.messages': 'Messages',
  'workbench.editors.spec.outline.groups.enums': 'Enums',
  'workbench.editors.spec.outline.groups.channels': 'Channels',
  'workbench.editors.spec.outline.groups.operations': 'Operations',
  'workbench.editors.spec.outline.groups.query': 'Query',
  'workbench.editors.spec.outline.groups.mutation': 'Mutation',
  'workbench.editors.spec.outline.groups.subscription': 'Subscription',
  'workbench.editors.spec.outline.groups.types': 'Types',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Inputs',
  'workbench.editors.spec.outline.groups.scalars': 'Scalars',
  'workbench.editors.spec.outline.groups.directives': 'Directives',
  'workbench.editors.spec.outline.groups.serverVariables': 'Server Variables',
  'workbench.editors.spec.outline.groups.replies': 'Replies',
  'workbench.editors.spec.outline.groups.replyAddresses': 'Reply Addresses',
  'workbench.editors.spec.outline.groups.parameters': 'Parameters',
  'workbench.editors.spec.outline.groups.correlationIds': 'Correlation IDs',
  'workbench.editors.spec.outline.groups.operationTraits': 'Operation Traits',
  'workbench.editors.spec.outline.groups.messageTraits': 'Message Traits',
  'workbench.editors.spec.outline.groups.externalDocs': 'External Docs',
  'workbench.editors.spec.outline.groups.serverBindings': 'Server Bindings',
  'workbench.editors.spec.outline.groups.channelBindings': 'Channel Bindings',
  'workbench.editors.spec.outline.groups.operationBindings': 'Operation Bindings',
  'workbench.editors.spec.outline.groups.messageBindings': 'Message Bindings',
  'workbench.editors.spec.outline.groups.webhooks': 'Webhooks',
  'workbench.editors.spec.outline.groups.responses': 'Responses',
  'workbench.editors.spec.outline.groups.examples': 'Examples',
  'workbench.editors.spec.outline.groups.requestBodies': 'Request Bodies',
  'workbench.editors.spec.outline.groups.headers': 'Headers',
  'workbench.editors.spec.outline.groups.links': 'Links',
  'workbench.editors.spec.outline.groups.callbacks': 'Callbacks',
  'workbench.editors.spec.outline.groups.pathItems': 'Path Items',
  'workbench.editors.spec.outline.groups.mediaTypes': 'Media Types',
  'workbench.editors.spec.outline.groups.files': 'Fișiere',
  'workbench.editors.spec.outline.streaming.unary': 'Unar',
  'workbench.editors.spec.outline.streaming.server': 'Streaming pe server',
  'workbench.editors.spec.outline.streaming.client': 'Streaming pe client',
  'workbench.editors.spec.outline.streaming.bidi': 'Streaming bidirecțional',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Adăugare server',
  'workbench.editors.spec.outline.add.tag': 'Adăugare etichetă',
  'workbench.editors.spec.outline.add.path': 'Adăugare cale',
  'workbench.editors.spec.outline.add.operation': 'Adăugare operație',
  'workbench.editors.spec.outline.add.schema': 'Adăugare schemă',
  'workbench.editors.spec.outline.add.securityScheme': 'Adăugare schemă de securitate',
  'workbench.editors.spec.outline.add.securityRequirement': 'Adăugare cerință de securitate',
  'workbench.editors.spec.outline.add.channel': 'Adăugare canal',
  'workbench.editors.spec.outline.add.message': 'Adăugare mesaj',
  'workbench.editors.spec.outline.add.field': 'Adăugare câmp',
  'workbench.editors.spec.outline.add.type': 'Adăugare tip',
  'workbench.editors.spec.outline.add.interface': 'Adăugare interfață',
  'workbench.editors.spec.outline.add.union': 'Adăugare uniune',
  'workbench.editors.spec.outline.add.enum': 'Adăugare enum',
  'workbench.editors.spec.outline.add.input': 'Adăugare input',
  'workbench.editors.spec.outline.add.scalar': 'Adăugare scalar',
  'workbench.editors.spec.outline.add.directive': 'Adăugare directivă',
  'workbench.editors.spec.outline.add.service': 'Adăugare serviciu',
  'workbench.editors.spec.outline.add.rpc': 'Adăugare rpc',
  'workbench.editors.spec.outline.add.serverVariable': 'Adăugare variabilă de server',
  'workbench.editors.spec.outline.add.reply': 'Adăugare răspuns',
  'workbench.editors.spec.outline.add.replyAddress': 'Adăugare adresă de răspuns',
  'workbench.editors.spec.outline.add.parameter': 'Adăugare parametru',
  'workbench.editors.spec.outline.add.correlationId': 'Adăugare ID de corelare',
  'workbench.editors.spec.outline.add.operationTrait': 'Adăugare trait de operație',
  'workbench.editors.spec.outline.add.messageTrait': 'Adăugare trait de mesaj',
  'workbench.editors.spec.outline.add.externalDocs': 'Adăugare documentație externă',
  'workbench.editors.spec.outline.add.serverBinding': 'Adăugare binding de server',
  'workbench.editors.spec.outline.add.channelBinding': 'Adăugare binding de canal',
  'workbench.editors.spec.outline.add.operationBinding': 'Adăugare binding de operație',
  'workbench.editors.spec.outline.add.messageBinding': 'Adăugare binding de mesaj',
  'workbench.editors.spec.face.code': 'Cod',
  'workbench.editors.spec.face.visual': 'Vizual',
  'workbench.editors.spec.visual.unread': 'Vizual nu poate citi acest document.',
  'workbench.editors.spec.visual.behind':
    'Acest text nu poate fi analizat. Pagina este a ultimului text care a putut fi analizat.',
  'workbench.editors.spec.visual.add': 'Adăugare',
  'workbench.editors.spec.visual.showInCode': 'Arată în cod',
  'workbench.editors.spec.visual.rename': 'Redenumire',
  'workbench.editors.spec.visual.prompt': ({ fieldInSentence }) => `Adaugă ${fieldInSentence}`,
  'workbench.editors.spec.visual.delete': 'Ștergere',
  'workbench.editors.spec.visual.deleteTitle': 'Ștergeți {name}?',
  'workbench.editors.spec.visual.deleteUsedBy':
    'Referințele către această parte din {names} rămân așa cum sunt scrise.',
  'workbench.editors.spec.visual.removeMember': 'Eliminare {value}',
  'workbench.editors.spec.visual.another.header': 'Adăugare antet',
  'workbench.editors.spec.visual.another.contentType': 'Adăugare tip de conținut',
  'workbench.editors.spec.visual.another.parameter': 'Adăugare parametru',
  'workbench.editors.spec.visual.another.field': 'Adăugare câmp',
  'workbench.editors.spec.visual.another.existing': 'Folosire existent',
  'workbench.editors.spec.visual.schema.extract': 'Extragere în componentă',
  'workbench.editors.spec.visual.ways.document': 'A documentului',
  'workbench.editors.spec.visual.ways.own': 'Proprie',
  'workbench.editors.spec.visual.ways.none': 'Niciuna',
  'workbench.editors.spec.visual.groupBy': 'Grupează după:',
  'workbench.editors.spec.visual.groupBy.paths': 'Paths',
  'workbench.editors.spec.visual.groupBy.tags': 'Tags',
  'workbench.editors.spec.visual.untagged': 'Fără tag',
  'workbench.editors.spec.visual.info': 'Informații',
  'workbench.editors.spec.visual.server': 'Server {n}',
  'workbench.editors.spec.visual.reply': 'Cerere/Răspuns',
  'workbench.editors.spec.visual.more.kinds': 'Mai multe tipuri',
  'workbench.editors.spec.visual.more.kindsNote': 'nu sunt în acest text',
  'workbench.editors.spec.visual.more.fields': 'Mai multe câmpuri',
  'workbench.editors.spec.visual.more.fieldsNote': 'Ce mai poate spune această parte și nu spune încă.',
  'workbench.editors.spec.visual.lack.servers': 'Unde este de găsit aplicația: o gazdă și protocolul ei.',
  'workbench.editors.spec.visual.lack.tags': 'Un nume care grupează operații.',
  'workbench.editors.spec.visual.lack.asyncTags': 'Un nume care grupează părți ale documentului.',
  'workbench.editors.spec.visual.uses': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} utilizare',
      few: '{count} utilizări',
      other: '{count} de utilizări',
    }),
  'workbench.editors.spec.visual.lack.paths': 'O adresă la care merg apelurile, cu operațiile pe care le primește.',
  'workbench.editors.spec.visual.lack.security': 'Schemele pe care trebuie să le poarte orice apel.',
  'workbench.editors.spec.visual.lack.channels': 'O adresă pe care circulă mesajele.',
  'workbench.editors.spec.visual.lack.operations': 'Ce trimite sau primește aplicația pe un canal.',
  'workbench.editors.spec.visual.lack.components.schemas': 'O formă de date la care trimit payloadurile și antetele.',
  'workbench.editors.spec.visual.lack.components.messages':
    'Un mesaj scris o singură dată, pentru canalele care îl poartă.',
  'workbench.editors.spec.visual.lack.components.securitySchemes': 'Cum dovedește un client unui server cine este.',
  'workbench.editors.spec.visual.lack.components.servers': 'Un server scris o singură dată și folosit prin referință.',
  'workbench.editors.spec.visual.lack.components.serverVariables':
    'O parte a unei gazde care se schimbă, cu valorile ei permise.',
  'workbench.editors.spec.visual.lack.components.channels': 'Un canal scris o singură dată și folosit prin referință.',
  'workbench.editors.spec.visual.lack.components.operations':
    'O operație scrisă o singură dată și folosită prin referință.',
  'workbench.editors.spec.visual.lack.components.replies': 'Unde se întoarce un răspuns și cu ce mesaje.',
  'workbench.editors.spec.visual.lack.components.replyAddresses':
    'Unde se citește, într-un mesaj, adresa răspunsului său.',
  'workbench.editors.spec.visual.lack.components.parameters': 'O parte a adresei unui canal care se schimbă.',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    'Unde se citește, într-un mesaj, ID-ul care leagă un răspuns de întrebarea lui.',
  'workbench.editors.spec.visual.lack.components.operationTraits': 'Câmpuri pe care le împart mai multe operații.',
  'workbench.editors.spec.visual.lack.components.messageTraits': 'Câmpuri pe care le împart mai multe mesaje.',
  'workbench.editors.spec.visual.lack.components.tags': 'O etichetă cu descrierea ei, folosită după nume.',
  'workbench.editors.spec.visual.lack.components.externalDocs':
    'Un link către documentație ținută în afara documentului.',
  'workbench.editors.spec.visual.lack.components.serverBindings': 'Ce stabilește un server pentru protocolul său.',
  'workbench.editors.spec.visual.lack.components.channelBindings': 'Ce stabilește un canal pentru protocolul său.',
  'workbench.editors.spec.visual.lack.components.operationBindings': 'Ce stabilește o operație pentru protocolul ei.',
  'workbench.editors.spec.visual.lack.components.messageBindings': 'Ce stabilește un mesaj pentru protocolul său.',
  'workbench.editors.spec.preview.none.title': 'Nicio specificație de previzualizat',
  'workbench.editors.spec.preview.none.hint':
    'Deschideți o specificație și puneți cursorul într-o parte: aceasta se citește aici ca documentație.',
  'workbench.editors.spec.preview.unread.title': 'Acest text nu poate fi analizat',
  'workbench.editors.spec.preview.unread.hint': 'Nu există nicio parte de citit până când poate fi analizat.',
  'workbench.editors.spec.preview.button': 'Previzualizare',
  'workbench.editors.spec.preview.behind':
    'Acest text nu poate fi analizat. Fișa este a ultimului text care a putut fi analizat.',
  'workbench.editors.spec.preview.external':
    'O referință către alt fișier este numită așa cum este scrisă; nu este citită.',
  'workbench.editors.spec.preview.required': 'Obligatoriu',
  'workbench.editors.spec.preview.deprecated': 'Învechit',
  'workbench.editors.spec.preview.properties': 'Proprietăți',
  'workbench.editors.spec.preview.fact.termsOfService': 'Termeni de utilizare',
  'workbench.editors.spec.preview.fact.contact': 'Contact',
  'workbench.editors.spec.preview.fact.license': 'Licență',
  'workbench.editors.spec.preview.fact.externalDocs': 'Documentație',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.operationId': 'ID de operație',
  'workbench.editors.spec.preview.fact.defaultContentType': 'Tip de conținut',
  'workbench.editors.spec.preview.fact.contentType': 'Tip de conținut',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'Titlu',
  'workbench.editors.spec.preview.fact.summary': 'Rezumat',
  'workbench.editors.spec.preview.fact.host': 'Gazdă',
  'workbench.editors.spec.preview.fact.pathname': 'Cale',
  'workbench.editors.spec.preview.fact.protocol': 'Protocol',
  'workbench.editors.spec.preview.fact.protocolVersion': 'Versiunea protocolului',
  'workbench.editors.spec.preview.fact.address': 'Adresă',
  'workbench.editors.spec.preview.fact.action': 'Acțiune',
  'workbench.editors.spec.preview.fact.direction': 'Direcție',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': 'Nume',
  'workbench.editors.spec.preview.fact.description': 'Descriere',
  'workbench.editors.spec.preview.fact.location': 'Locație',
  'workbench.editors.spec.preview.fact.type': 'Tip',
  'workbench.editors.spec.preview.fact.scheme': 'Schemă',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Format Bearer',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'URL OpenID Connect',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': 'ID de corelare',
  'workbench.editors.spec.preview.fact.scopes': 'Domenii',
  'workbench.editors.spec.preview.fact.format': 'Format',
  'workbench.editors.spec.preview.fact.const': 'Constantă',
  'workbench.editors.spec.preview.fact.default': 'Implicit',
  'workbench.editors.spec.preview.fact.enum': 'Valori permise',
  'workbench.editors.spec.preview.fact.minimum': 'Minim',
  'workbench.editors.spec.preview.fact.maximum': 'Maxim',
  'workbench.editors.spec.preview.fact.minLength': 'Lungime minimă',
  'workbench.editors.spec.preview.fact.maxLength': 'Lungime maximă',
  'workbench.editors.spec.preview.fact.pattern': 'Tipar',
  'workbench.editors.spec.preview.fact.examples': 'Exemple',
  'workbench.editors.spec.preview.fact.deprecated': 'Învechit',
  'workbench.editors.spec.preview.fact.items': 'Elemente',
  'workbench.editors.spec.preview.fact.basePath': 'Cale de bază',
  'workbench.editors.spec.preview.fact.schemes': 'Scheme',
  'workbench.editors.spec.preview.fact.consumes': 'Tipuri de conținut ale cererii',
  'workbench.editors.spec.preview.fact.produces': 'Tipuri de conținut ale răspunsului',
  'workbench.editors.spec.preview.place.path': 'în cale',
  'workbench.editors.spec.preview.place.query': 'în interogare',
  'workbench.editors.spec.preview.place.cookie': 'într-un Cookie',
  'workbench.editors.spec.preview.place.other': 'în {place}',
  'workbench.editors.spec.preview.key.statusCode': 'Cod de stare',
  'workbench.editors.spec.preview.reading.json': 'JSON',
  'workbench.editors.spec.preview.reading.fields': 'Câmpuri',
  'workbench.editors.spec.preview.heading.parameters': 'Parametri',
  'workbench.editors.spec.preview.heading.responses': 'Răspunsuri',
  'workbench.editors.spec.preview.heading.schema': 'Schema',
  'workbench.editors.spec.preview.heading.variables': 'Variabile',
  'workbench.editors.spec.preview.heading.bindings': 'Bindings',
  'workbench.editors.spec.preview.heading.usedBy': 'Folosit de',
  'workbench.editors.spec.preview.usedByNone': 'Nimic nu face referire la aceasta.',
  'workbench.editors.spec.preview.ways.or': 'sau',
  'workbench.editors.spec.preview.ways.and': 'și',
  'workbench.editors.spec.preview.ways.noSignIn': 'Fără conectare',
  'workbench.editors.spec.preview.ways.none': 'Nu se cere conectare.',
  'workbench.editors.spec.preview.ways.fromDocument': 'Din secțiunea Security a documentului',
  'workbench.editors.spec.preview.heading.payload': 'Payload',
  'workbench.editors.spec.preview.heading.example': 'Exemplu',
  'workbench.editors.spec.preview.heading.data': 'Date',
  'workbench.editors.spec.preview.heading.asSent': 'Așa cum se trimite',
  'workbench.editors.spec.preview.heading.eachItem': 'Fiecare element',
  'workbench.editors.spec.preview.heading.queryString': 'Șir de interogare',
  'workbench.editors.spec.preview.typedEach': 'fiecare {type}',
  'workbench.editors.spec.preview.heading.reply': 'Răspuns',
  'workbench.editors.spec.preview.note.everyServer': 'Pe fiecare server al documentului.',
  'workbench.editors.spec.preview.note.everyMessage':
    'Nu este listat niciun mesaj, deci se aplică fiecare mesaj al canalului.',
  'workbench.editors.spec.preview.note.madeFromSchema': 'Generat din schemă.',
  'workbench.editors.spec.preview.note.sharedParameters':
    'Comuni tuturor operațiilor aceleiași căi sau aceluiași webhook.',
  'workbench.editors.spec.preview.note.definedByReference':
    'Definit printr-o referință — se editează pe componenta referită.',
  'workbench.editors.spec.generate.button': 'Generare colecție',
  'workbench.editors.spec.generate.collectionsButton': 'Colecții',
  'workbench.editors.spec.generate.popoverTitle': 'Colecții generate',
  'workbench.editors.spec.generate.modalTitle': 'GENERARE COLECȚIE',
  'workbench.editors.spec.generate.namePlaceholder': 'Nume colecție',
  'workbench.editors.spec.generate.nameRequired': 'Colecția are nevoie de un nume',
  'workbench.editors.spec.generate.dirtyHint':
    'Modificările nesalvate din editor nu sunt incluse — generarea folosește ultimul document salvat.',
  'workbench.editors.spec.generate.parseFailed': 'Această specificație nu se parsează',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} cerere', few: '{count} cereri', other: '{count} de cereri' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} folder', few: '{count} foldere', other: '{count} de foldere' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} variabilă de colecție',
      few: '{count} variabile de colecție',
      other: '{count} de variabile de colecție',
    }),
  'workbench.editors.spec.generate.action': 'Generare',
  'workbench.editors.spec.generate.success': '„{name}” a fost generată — {summary}',
  'workbench.editors.spec.generate.failed': 'Colecția nu a putut fi creată.',
  'workbench.editors.spec.generate.linkFailed':
    'Colecția a fost generată, dar înregistrarea legăturii cu specificația a eșuat — nu va apărea în această listă.',
  'workbench.editors.spec.generate.field.name': 'Nume',
  'workbench.editors.spec.generate.field.requestNames': 'Numele cererilor',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    'Rezumatul; unde o operație nu are, id-ul ei, apoi metoda și calea.',
  'workbench.editors.spec.generate.field.folders': 'Foldere',
  'workbench.editors.spec.generate.field.foldersHelp':
    'Un folder pentru fiecare tag, un folder pentru fiecare pas al căii sau niciunul.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Parametri opționali',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'Dezactivați în fiecare cerere sau activați.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Operații învechite',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Incluse și marcate sau lăsate deoparte.',
  'workbench.editors.spec.generate.field.authorizationHelp': 'Pe colecție și moștenită sau scrisă în fiecare cerere.',
  'workbench.editors.spec.generate.option.summary': 'Rezumat',
  'workbench.editors.spec.generate.option.path': 'Cale',
  'workbench.editors.spec.generate.option.paths': 'Paths',
  'workbench.editors.spec.generate.option.none': 'Niciunul',
  'workbench.editors.spec.generate.option.off': 'Dezactivați',
  'workbench.editors.spec.generate.option.on': 'Activați',
  'workbench.editors.spec.generate.option.included': 'Incluse',
  'workbench.editors.spec.generate.option.leftOut': 'Excluse',
  'workbench.editors.spec.generate.option.inherited': 'Moștenită',
  'workbench.editors.spec.generate.option.eachRequest': 'Fiecare cerere',
  'workbench.editors.spec.generate.more': 'Mai multe',
  'workbench.editors.spec.generate.treeCaption': 'Ce obțineți',
  'workbench.editors.spec.generateProto.blurb':
    'Generați o colecție din această specificație. Metodele serviciilor devin cereri gRPC cu mesajele lor exemplu precompletate, grupate într-un folder per serviciu. Colecția rămâne legată de această specificație.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cerere gRPC',
      few: '{count} cereri gRPC',
      other: '{count} de cereri gRPC',
    }),
  'workbench.editors.spec.generateProto.empty':
    'Documentul nu declară nicio metodă de serviciu din care să se genereze.',
  'workbench.editors.spec.generateProto.partial': 'Generată cu lacune — create: {created}, eșuate: {failed}.',
  'workbench.editors.spec.generateWs.blurb':
    'Generați o colecție din această specificație. Operațiile devin cereri WebSocket care țintesc serverul ws/wss al documentului sau cereri MQTT care țintesc serverul său mqtt, cu un mesaj exemplu precompletat din schema canalului. Colecția rămâne legată de această specificație.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cerere WebSocket',
      few: '{count} cereri WebSocket',
      other: '{count} de cereri WebSocket',
    }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cerere MQTT',
      few: '{count} cereri MQTT',
      other: '{count} de cereri MQTT',
    }),
  'workbench.editors.spec.generateWs.empty': 'Documentul nu declară nicio operație din care să se genereze.',
  'workbench.editors.spec.generateWs.noServer':
    'Documentul nu declară niciun server ws, wss sau mqtt la care să se conecteze.',
  'workbench.editors.spec.generateWs.partial': 'Generată cu lacune — create: {created}, eșuate: {failed}.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} operație lăsată deoparte',
      few: '{count} operații lăsate deoparte',
      other: '{count} de operații lăsate deoparte',
    })} (${operations}) — documentul nu are un astfel de canal.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Generați o colecție din această schemă. Câmpurile rădăcină Query și Mutation devin cereri GraphQL cu documentul și variabilele exemplu precompletate, grupate într-un folder per tip rădăcină când există ambele; câmpurile de abonament sunt lăsate deoparte. Colecția rămâne legată de această specificație.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} cerere GraphQL',
      few: '{count} cereri GraphQL',
      other: '{count} de cereri GraphQL',
    }),
  'workbench.editors.spec.generateGraphql.empty':
    'Schema nu declară niciun câmp Query sau Mutation din care să se genereze.',
  'workbench.editors.spec.generateGraphql.partial': 'Generată cu lacune — create: {created}, eșuate: {failed}.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Fiecare cerere generată țintește acest punct final; lăsați-l gol pentru a completa adresa URL mai târziu.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} câmp de abonament lăsat deoparte',
      few: '{count} câmpuri de abonament lăsate deoparte',
      other: '{count} de câmpuri de abonament lăsate deoparte',
    })} (${fields}) — abonamentele nu sunt acceptate.`,
  'workbench.editors.spec.generateGraphql.problem': 'Problemă de schemă: {message}',
  'workbench.editors.spec.update.button': 'Actualizare',
  'workbench.editors.spec.update.protoUnavailable':
    'Actualizarea dintr-o specificație Protobuf nu este încă disponibilă — generați o colecție nouă pentru a prelua modificările.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'Actualizarea dintr-o schemă GraphQL nu este încă disponibilă — generați o colecție nouă pentru a prelua modificările.',
  'workbench.editors.spec.update.inSyncBadge': 'Sincronizat cu documentul salvat',
  'workbench.editors.spec.update.driftedBadge': 'Specificația s-a schimbat de la ultima actualizare',
  'workbench.editors.spec.update.modalTitle': 'ACTUALIZARE COLECȚIE',
  'workbench.editors.spec.update.blurb':
    'Revizuiți diferențele dintre documentul salvat și „{name}”, apoi aplicați actualizările selectate. Rândurile nebifate rămân neatinse.',
  'workbench.editors.spec.update.dirtyHint':
    'Modificările nesalvate din editor nu sunt incluse — actualizarea folosește ultimul document salvat.',
  'workbench.editors.spec.update.parseFailed': 'Această specificație nu se parsează',
  'workbench.editors.spec.update.inSync':
    'Nicio diferență la nivel de cerere — aplicarea marchează colecția ca sincronizată cu documentul salvat.',
  'workbench.editors.spec.update.groupAdded': 'Adăugate ({count})',
  'workbench.editors.spec.update.groupChanged': 'Modificate ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Eliminate din specificație ({count})',
  'workbench.editors.spec.update.removeHint': 'Cererile nebifate rămân în colecție.',
  'workbench.editors.spec.update.groupCollection': 'Colecție',
  'workbench.editors.spec.update.variablesRow': 'Variabile de colecție',
  'workbench.editors.spec.update.authRow': 'Autentificarea colecției',
  'workbench.editors.spec.update.field.name': 'nume',
  'workbench.editors.spec.update.field.description': 'descriere',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'antete',
  'workbench.editors.spec.update.field.params': 'parametri',
  'workbench.editors.spec.update.field.pathParams': 'parametri de cale',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'corp',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Aplicare {count} actualizare',
      few: 'Aplicare {count} actualizări',
      other: 'Aplicare {count} de actualizări',
    }),
  'workbench.editors.spec.update.markInSync': 'Marcare ca sincronizat',
  'workbench.editors.spec.update.hashNote':
    'Aplicarea înregistrează această versiune a documentului pe legătura colecției, astfel încât legătura apare sincronizată chiar dacă unele rânduri au rămas nebifate.',
  'workbench.editors.spec.update.success': '„{name}” a fost actualizată — aplicate: {count}',
  'workbench.editors.spec.update.partial':
    'Aplicate: {applied}, eșuate: {failed} — colecția poate fi parțial actualizată.',
  'workbench.editors.spec.update.failed': 'Colecția nu a putut fi actualizată.',
} as const satisfies Catalog;
