/**
 * Workbench editors — the API spec editor — German. Mirrors
 * `catalogs/en/workbench-editors-spec.ts` key for key. Outline group
 * labels mirror the document's own keywords (`paths:`, `components:`,
 * `schemas:`, AsyncAPI `channels:`/`operations:`, proto
 * `package`/`import`/`service`/`message`/`enum`) and ride raw; `Files`
 * is app grouping and translates (`Dateien`). The AsyncAPI
 * Send/Receive badges mirror the document's `action` enum and stay
 * raw — a different referent from the Send button mint `Senden`.
 * MINTS: outline (document tree) = die Gliederung (Übersicht =
 * Overview pane title); path = der Pfad (the `Paths` group stays
 * raw); Root raw (`ROOT` badge, die Root-Datei — universal German
 * dev vocabulary); das Tag raw in prose; streaming modes = `Unär` /
 * `Server-Streaming` / `Client-Streaming` / `Bidirektionales
 * Streaming` (editors-grpc MUST reuse); `baseUrl` verbatim as a bare
 * variable name (never compounded). Field chips keep German noun
 * caps (Name / Beschreibung / Header / Parameter / Body); `auth`
 * rides raw as the code-ish field id.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const workbenchEditorsSpec = {
  // ── Spec editor (API specification documents) ─────────────────────
  'workbench.editors.spec.notFound': 'Spezifikation nicht gefunden.',
  'workbench.editors.spec.deletedElsewhere': 'Diese Spezifikation wurde in einer anderen Sitzung gelöscht.',
  'workbench.editors.spec.saveFailed': 'Spezifikation konnte nicht gespeichert werden.',
  'workbench.editors.spec.toolbar.goToSymbol': 'Zum Symbol',
  'workbench.editors.spec.convert.refused': 'Text konnte nicht konvertiert werden: {reason}',
  'workbench.editors.spec.convert.confirmTitle': 'In JSON konvertieren?',
  'workbench.editors.spec.convert.confirmBody': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: 'Dieses YAML enthält {count} Kommentar. JSON kann keine Kommentare enthalten, er bleibt daher nicht erhalten. Rückgängig stellt das YAML wieder her.',
      other:
        'Dieses YAML enthält {count} Kommentare. JSON kann keine Kommentare enthalten, sie bleiben daher nicht erhalten. Rückgängig stellt das YAML wieder her.',
    }),
  'workbench.editors.spec.convert.confirmOk': 'Konvertieren',
  'workbench.editors.spec.upgrade.pick': 'Auf {format} aktualisieren',
  'workbench.editors.spec.upgrade.refused': 'Text konnte nicht aktualisiert werden: {reason}',
  'workbench.editors.spec.upgrade.confirmTitle': 'Auf {format} aktualisieren?',
  'workbench.editors.spec.upgrade.confirmLead':
    'Der gesamte Text wird als {format} neu geschrieben. Rückgängig stellt ihn wieder her.',
  'workbench.editors.spec.upgrade.confirmLeft': 'Der neue Text hat keinen Platz für:',
  'workbench.editors.spec.upgrade.confirmOk': 'Aktualisieren',
  'workbench.editors.spec.upgrade.left.socketSchemes': 'Schemata, über die keine Anfrage gesendet wird: {schemes}',
  'workbench.editors.spec.upgrade.left.listFormat': 'Wie eine Liste geschrieben wird: {format} ({place})',
  'workbench.editors.spec.upgrade.left.emptyValue': 'Ein leerer Wert, der in einem Formularfeld erlaubt ist ({place})',
  'workbench.editors.spec.upgrade.left.bodyName': 'Der Name eines Bodys: „{name}“ ({place})',
  'workbench.editors.spec.upgrade.left.contentTypes':
    'Aufgelistete Inhaltstypen ohne etwas, das sie tragen: {keyword} ({place})',
  'workbench.editors.spec.upgrade.left.unusedBody': 'Ein wiederverwendbarer Body, den keine Operation nutzt ({place})',
  'workbench.editors.spec.upgrade.left.comments': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Kommentar',
      other: '{count} Kommentare',
    }),
  'workbench.editors.spec.nameKept':
    'Die Datei behält den Namen {name}: Diese Spezifikation hat bereits eine Datei namens {taken}.',
  'workbench.editors.spec.outline.renameHoldsYaml':
    'Diese Datei enthält YAML, ihr Name kann daher nicht auf .json enden.',
  'workbench.editors.spec.outline.renameHoldsJson': 'Diese Datei enthält JSON, ihr Name endet daher auf .json.',
  'workbench.editors.spec.validation.clean': 'Keine Probleme gefunden',
  'workbench.editors.spec.validation.errors': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Fehler', other: '{count} Fehler' }),
  'workbench.editors.spec.validation.warnings': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Warnung', other: '{count} Warnungen' }),
  'workbench.editors.spec.validation.hints': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Hinweis', other: '{count} Hinweise' }),
  'workbench.editors.spec.problems.line': 'Zeile {line}',
  'workbench.editors.spec.rules.builtIn': '{format}-Regeln, integriert',
  'workbench.editors.spec.rules.fromRulesFile': '{format}-Regeln, aus den Spezifikationsregeln dieses Arbeitsbereichs',
  'workbench.editors.spec.rules.rulesFileNotUsed':
    '{format}-Regeln, integriert: Die Spezifikationsregeln dieses Arbeitsbereichs wurden nicht verwendet',
  'workbench.editors.spec.rules.leftOut': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} weiterer Befund nicht aufgeführt',
      other: '{count} weitere Befunde nicht aufgeführt',
    }),
  'workbench.editors.spec.rules.elsewhere': 'Die {format}-Regeln laufen in Chrome und Edge',
  'workbench.editors.spec.rules.gaveUp': 'Die Regeln wurden mit diesem Text nicht fertig',
  'workbench.editors.spec.rules.failed': 'Die Regeln konnten nicht ausgeführt werden: {reason}',
  'workbench.editors.spec.rules.checking': 'Regeln werden geprüft…',
  'workbench.editors.spec.rules.again': 'Erneut versuchen',
  'workbench.editors.spec.lint.button': 'Lint',
  'workbench.editors.spec.lint.tab.here': 'In diesem Editor',
  'workbench.editors.spec.lint.tab.command': 'Befehl',
  'workbench.editors.spec.lint.tab.ci': 'CI',
  'workbench.editors.spec.lint.showCommand': 'Befehl anzeigen',
  'workbench.editors.spec.lint.ci.provider': 'Anbieter',
  'workbench.editors.spec.lint.command.run': 'Im Terminal ausführen',
  'workbench.editors.spec.lint.command.noFolder': 'Dieser Workspace hat keinen Ordner auf der Festplatte.',
  'workbench.editors.spec.lint.command.installBody':
    'Diese Zeile wird vom Kommandozeilen-Tool oh ausgeführt, das auf diesem Rechner noch nicht ' +
    'installiert ist. Zum Installieren in einem beliebigen Terminal ausführen, danach erneut ' +
    '„Im Terminal ausführen“ drücken:',
  'workbench.editors.spec.lint.notCheckedHere':
    'Die {format}-Regeln haben diesen Text hier nicht geprüft; der Befehl {command} tut es.',
  'workbench.editors.spec.lint.formatHasNoRules':
    'Dieses Format hat keine Regeln: Geprüft wird nur, ob sich der Text parsen lässt.',
  'workbench.editors.spec.lint.command.how':
    'Im Stammverzeichnis des Arbeitsbereichsordners ausführen, um die gespeicherte Datei zu prüfen.',
  'workbench.editors.spec.lint.command.pathHeld':
    'Der Pfad dieser Spezifikation enthält Zeichen, die eine Shell auf ihre eigene Weise liest: ihn anstelle von {placeholder} eintippen.',
  'workbench.editors.spec.rulesFile.empty': 'Dieser Arbeitsbereich hat keine eigenen Spezifikationsregeln.',
  'workbench.editors.spec.rulesFile.none.title': 'Noch keine Spezifikationsregeln',
  'workbench.editors.spec.rulesFile.none.sentence':
    'Die Regeln, gegen die die OpenAPI- und AsyncAPI-Spezifikationen dieses Arbeitsbereichs geprüft werden. Ohne eigene gelten die integrierten Regeln.',
  'workbench.editors.spec.rulesFile.start.builtIn.label': 'Mit den integrierten Regeln beginnen',
  'workbench.editors.spec.rulesFile.start.builtIn.description': 'Beide integrierten Regelsätze, nichts geändert',
  'workbench.editors.spec.rulesFile.start.regrade.label': 'Eine Regel abschalten oder zum Fehler machen',
  'workbench.editors.spec.rulesFile.start.regrade.description': 'Mit je einem eingeschalteten Beispiel',
  'workbench.editors.spec.rulesFile.start.ownRule.label': 'Eine eigene Regel schreiben',
  'workbench.editors.spec.rulesFile.start.ownRule.description': 'Mit einer eingeschalteten Beispielregel',
  'workbench.editors.spec.rulesFile.start.preview': 'So beginnt der Text',
  'workbench.editors.spec.rulesFile.says':
    'Jede OpenAPI- und AsyncAPI-Spezifikation in diesem Arbeitsbereich wird gegen diese Regeln geprüft.',
  'workbench.editors.spec.rulesFile.info.title': 'Was Spezifikationsregeln tun',
  'workbench.editors.spec.rulesFile.info.summary': 'Gelesen vom Befehl {command} und beim Tippen in Chrome und Edge.',
  'workbench.editors.spec.rulesFile.info.examples': 'Beispiele',
  'workbench.editors.spec.rulesFile.info.off': 'schaltet eine integrierte Regel ab',
  'workbench.editors.spec.rulesFile.info.grade': 'macht eine zum Fehler',
  'workbench.editors.spec.rulesFile.info.ownRule': 'fügt eine eigene Regel hinzu',
  'workbench.editors.spec.rulesFile.reads': 'Die Spezifikationsregeln sind gültig',
  'workbench.editors.spec.rulesFile.elsewhere': 'Spezifikationsregeln werden in Chrome und Edge geprüft',
  'workbench.editors.spec.rulesFile.tooLong':
    'Die Spezifikationsregeln sind zu lang zum Speichern: höchstens {max} Zeichen.',
  'workbench.editors.spec.rulesFile.saveFailed': 'Spezifikationsregeln konnten nicht gespeichert werden.',
  'workbench.editors.spec.rulesFile.refusal.tooLarge': 'Der Text ist größer, als Spezifikationsregeln sein dürfen',
  'workbench.editors.spec.rulesFile.refusal.unreadable': 'Der Text lässt sich weder als YAML noch als JSON lesen',
  'workbench.editors.spec.rulesFile.refusal.notARulesFile':
    'Das sind keine Spezifikationsregeln: Der Text enthält weder rules noch extends',
  'workbench.editors.spec.rulesFile.refusal.unknownKey':
    '„{name}“ ist hier kein Schlüssel, den Spezifikationsregeln enthalten dürfen',
  'workbench.editors.spec.rulesFile.refusal.unknownSet': '„{name}“ ist kein integrierter Regelsatz',
  'workbench.editors.spec.rulesFile.refusal.unknownSetUnnamed': 'Das ist nicht der Name eines integrierten Regelsatzes',
  'workbench.editors.spec.rulesFile.refusal.ruleName': '„{name}“ ist kein Name, den eine Regel haben darf',
  'workbench.editors.spec.rulesFile.refusal.unknownRule':
    'Kein Regelsatz, den diese Datei erweitert, enthält eine Regel namens „{name}“',
  'workbench.editors.spec.rulesFile.refusal.unknownFunction': '„{name}“ ist keine der Funktionen der Regeln',
  'workbench.editors.spec.rulesFile.refusal.unknownFunctionUnnamed': 'Diese Regel nennt keine Funktion',
  'workbench.editors.spec.rulesFile.refusal.evaluatedText':
    'Spezifikationsregeln dürfen {mark} in keinem Text enthalten',
  'workbench.editors.spec.rulesFile.refusal.fieldAsPath': 'field ist hier ein Name, kein Pfad, der mit $ beginnt',
  'workbench.editors.spec.rulesFile.refusal.given.other': 'Dieses given dürfen Spezifikationsregeln so nicht schreiben',
  'workbench.editors.spec.rulesFile.refusal.given.noRoot': 'Ein given beginnt an der Wurzel des Dokuments, $',
  'workbench.editors.spec.rulesFile.refusal.given.tooLong': 'Dieses given ist länger, als ein given sein darf',
  'workbench.editors.spec.rulesFile.refusal.given.unknownStep':
    'Dieses given geht einen Schritt, den Spezifikationsregeln nicht schreiben dürfen',
  'workbench.editors.spec.rulesFile.refusal.given.openName':
    'Ein Name in Anführungszeichen in diesem given ist nicht geschlossen oder enthält einen Backslash oder einen Zeilenumbruch',
  'workbench.editors.spec.rulesFile.refusal.given.unclosed':
    'Ein Filter in diesem given ist nicht geschlossen, oder nach dem Ende des Pfads folgt Text',
  'workbench.editors.spec.rulesFile.refusal.given.call':
    'Ein Filter in diesem given ruft etwas auf, was Spezifikationsregeln nicht dürfen',
  'workbench.editors.spec.rulesFile.refusal.given.computedMember':
    'Ein Filter in diesem given greift auf ein Element anders als über einen Namen oder einen Index zu',
  'workbench.editors.spec.rulesFile.refusal.given.refusedName':
    'Dieses given verwendet einen Namen, den Spezifikationsregeln nicht verwenden dürfen',
  'workbench.editors.spec.rulesFile.refusal.given.unknownWord':
    'Ein Filter in diesem given enthält ein Wort oder ein Zeichen, das Spezifikationsregeln nicht kennen',
  'workbench.editors.spec.rulesFile.refusal.given.tooDeep': 'Die Filter in diesem given sind zu tief verschachtelt',
  'workbench.editors.spec.rulesFile.refusal.engine': 'Die Regel-Engine hat diese Datei abgelehnt',
  'workbench.editors.spec.rulesFile.refusal.unnamed': 'Das dürfen Spezifikationsregeln nicht enthalten',
  'workbench.editors.spec.outline.rootBadge': 'ROOT',
  'workbench.editors.spec.outline.makeRoot': 'Als Root-Datei markieren',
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
  'workbench.editors.spec.outline.groups.types': 'Typen',
  'workbench.editors.spec.outline.groups.interfaces': 'Interfaces',
  'workbench.editors.spec.outline.groups.unions': 'Unions',
  'workbench.editors.spec.outline.groups.inputs': 'Eingaben',
  'workbench.editors.spec.outline.groups.scalars': 'Skalare',
  'workbench.editors.spec.outline.groups.directives': 'Direktiven',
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
  'workbench.editors.spec.outline.groups.files': 'Dateien',
  'workbench.editors.spec.outline.streaming.unary': 'Unär',
  'workbench.editors.spec.outline.streaming.server': 'Server-Streaming',
  'workbench.editors.spec.outline.streaming.client': 'Client-Streaming',
  'workbench.editors.spec.outline.streaming.bidi': 'Bidirektionales Streaming',
  'workbench.editors.spec.outline.action.send': 'Send',
  'workbench.editors.spec.outline.action.receive': 'Receive',
  'workbench.editors.spec.outline.add.server': 'Server hinzufügen',
  'workbench.editors.spec.outline.add.tag': 'Tag hinzufügen',
  'workbench.editors.spec.outline.add.path': 'Pfad hinzufügen',
  'workbench.editors.spec.outline.add.operation': 'Operation hinzufügen',
  'workbench.editors.spec.outline.add.schema': 'Schema hinzufügen',
  'workbench.editors.spec.outline.add.securityScheme': 'Sicherheitsschema hinzufügen',
  'workbench.editors.spec.outline.add.securityRequirement': 'Sicherheitsanforderung hinzufügen',
  'workbench.editors.spec.outline.add.channel': 'Kanal hinzufügen',
  'workbench.editors.spec.outline.add.message': 'Nachricht hinzufügen',
  'workbench.editors.spec.outline.add.field': 'Feld hinzufügen',
  'workbench.editors.spec.outline.add.type': 'Typ hinzufügen',
  'workbench.editors.spec.outline.add.interface': 'Interface hinzufügen',
  'workbench.editors.spec.outline.add.union': 'Union hinzufügen',
  'workbench.editors.spec.outline.add.enum': 'Enum hinzufügen',
  'workbench.editors.spec.outline.add.input': 'Input hinzufügen',
  'workbench.editors.spec.outline.add.scalar': 'Skalar hinzufügen',
  'workbench.editors.spec.outline.add.directive': 'Direktive hinzufügen',
  'workbench.editors.spec.outline.add.service': 'Service hinzufügen',
  'workbench.editors.spec.outline.add.rpc': 'RPC hinzufügen',
  'workbench.editors.spec.outline.add.serverVariable': 'Servervariable hinzufügen',
  'workbench.editors.spec.outline.add.reply': 'Antwort hinzufügen',
  'workbench.editors.spec.outline.add.replyAddress': 'Antwortadresse hinzufügen',
  'workbench.editors.spec.outline.add.parameter': 'Parameter hinzufügen',
  'workbench.editors.spec.outline.add.correlationId': 'Korrelations-ID hinzufügen',
  'workbench.editors.spec.outline.add.operationTrait': 'Operation-Trait hinzufügen',
  'workbench.editors.spec.outline.add.messageTrait': 'Nachrichten-Trait hinzufügen',
  'workbench.editors.spec.outline.add.externalDocs': 'Externe Dokumentation hinzufügen',
  'workbench.editors.spec.outline.add.serverBinding': 'Server-Binding hinzufügen',
  'workbench.editors.spec.outline.add.channelBinding': 'Kanal-Binding hinzufügen',
  'workbench.editors.spec.outline.add.operationBinding': 'Operation-Binding hinzufügen',
  'workbench.editors.spec.outline.add.messageBinding': 'Nachrichten-Binding hinzufügen',
  'workbench.editors.spec.face.code': 'Code',
  'workbench.editors.spec.face.visual': 'Visuell',
  'workbench.editors.spec.visual.unread': 'Visuell kann dieses Dokument nicht lesen.',
  'workbench.editors.spec.visual.behind':
    'Dieser Text lässt sich nicht parsen. Die Seite zeigt den letzten Text, der sich parsen ließ.',
  'workbench.editors.spec.visual.add': 'Hinzufügen',
  'workbench.editors.spec.visual.showInCode': 'Im Code zeigen',
  'workbench.editors.spec.visual.rename': 'Umbenennen',
  'workbench.editors.spec.visual.prompt': ({ field }) => `${field} hinzufügen`,
  'workbench.editors.spec.visual.delete': 'Löschen',
  'workbench.editors.spec.visual.deleteTitle': '{name} löschen?',
  'workbench.editors.spec.visual.deleteUsedBy': 'Die Verweise darauf in {names} bleiben, wie sie geschrieben sind.',
  'workbench.editors.spec.visual.removeMember': '{value} entfernen',
  'workbench.editors.spec.visual.another.header': 'Header hinzufügen',
  'workbench.editors.spec.visual.another.contentType': 'Inhaltstyp hinzufügen',
  'workbench.editors.spec.visual.another.parameter': 'Parameter hinzufügen',
  'workbench.editors.spec.visual.another.field': 'Feld hinzufügen',
  'workbench.editors.spec.visual.another.existing': 'Vorhandenen verwenden',
  'workbench.editors.spec.visual.schema.extract': 'Als Komponente auslagern',
  'workbench.editors.spec.visual.ways.document': 'Des Dokuments',
  'workbench.editors.spec.visual.ways.own': 'Eigene',
  'workbench.editors.spec.visual.ways.none': 'Keine',
  'workbench.editors.spec.visual.groupBy': 'Gruppieren nach:',
  'workbench.editors.spec.visual.groupBy.paths': 'Paths',
  'workbench.editors.spec.visual.groupBy.tags': 'Tags',
  'workbench.editors.spec.visual.untagged': 'Ohne Tag',
  'workbench.editors.spec.visual.info': 'Info',
  'workbench.editors.spec.visual.server': 'Server {n}',
  'workbench.editors.spec.visual.reply': 'Anfrage/Antwort',
  'workbench.editors.spec.visual.more.kinds': 'Weitere Arten',
  'workbench.editors.spec.visual.more.kindsNote': 'nicht in diesem Text',
  'workbench.editors.spec.visual.more.fields': 'Weitere Felder',
  'workbench.editors.spec.visual.more.fieldsNote': 'Was dieser Teil noch sagen kann und bisher nicht sagt.',
  'workbench.editors.spec.visual.lack.servers': 'Wo die Anwendung erreichbar ist: ein Host und sein Protokoll.',
  'workbench.editors.spec.visual.lack.tags': 'Ein Name, der Operationen gruppiert.',
  'workbench.editors.spec.visual.lack.asyncTags': 'Ein Name, der Teile des Dokuments gruppiert.',
  'workbench.editors.spec.visual.uses': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Verwendung', other: '{count} Verwendungen' }),
  'workbench.editors.spec.visual.lack.paths':
    'Eine Adresse, an die Aufrufe gehen, mit den Operationen, die sie annimmt.',
  'workbench.editors.spec.visual.lack.security': 'Die Schemata, die jeder Aufruf mitführen muss.',
  'workbench.editors.spec.visual.lack.channels': 'Eine Adresse, über die Nachrichten laufen.',
  'workbench.editors.spec.visual.lack.operations': 'Was die Anwendung auf einem Kanal sendet oder empfängt.',
  'workbench.editors.spec.visual.lack.components.schemas': 'Eine Datenform, auf die Payloads und Header verweisen.',
  'workbench.editors.spec.visual.lack.components.messages':
    'Eine Nachricht, einmal geschrieben, für die Kanäle, die sie tragen.',
  'workbench.editors.spec.visual.lack.components.securitySchemes': 'Wie ein Client einem Server beweist, wer er ist.',
  'workbench.editors.spec.visual.lack.components.servers': 'Ein Server, einmal geschrieben und per Verweis genutzt.',
  'workbench.editors.spec.visual.lack.components.serverVariables':
    'Ein Teil eines Hosts, der sich ändert, mit seinen erlaubten Werten.',
  'workbench.editors.spec.visual.lack.components.channels': 'Ein Kanal, einmal geschrieben und per Verweis genutzt.',
  'workbench.editors.spec.visual.lack.components.operations':
    'Eine Operation, einmal geschrieben und per Verweis genutzt.',
  'workbench.editors.spec.visual.lack.components.replies':
    'Wohin eine Antwort zurückkommt und mit welchen Nachrichten.',
  'workbench.editors.spec.visual.lack.components.replyAddresses':
    'Wo in einer Nachricht die Adresse ihrer Antwort gelesen wird.',
  'workbench.editors.spec.visual.lack.components.parameters': 'Ein Teil einer Kanaladresse, der sich ändert.',
  'workbench.editors.spec.visual.lack.components.correlationIds':
    'Wo in einer Nachricht die ID gelesen wird, die eine Antwort mit ihrer Frage verbindet.',
  'workbench.editors.spec.visual.lack.components.operationTraits': 'Felder, die mehrere Operationen teilen.',
  'workbench.editors.spec.visual.lack.components.messageTraits': 'Felder, die mehrere Nachrichten teilen.',
  'workbench.editors.spec.visual.lack.components.tags': 'Ein Tag mit seiner Beschreibung, über den Namen genutzt.',
  'workbench.editors.spec.visual.lack.components.externalDocs': 'Ein Link zu Dokumentation außerhalb des Dokuments.',
  'workbench.editors.spec.visual.lack.components.serverBindings': 'Was ein Server für sein Protokoll festlegt.',
  'workbench.editors.spec.visual.lack.components.channelBindings': 'Was ein Kanal für sein Protokoll festlegt.',
  'workbench.editors.spec.visual.lack.components.operationBindings': 'Was eine Operation für ihr Protokoll festlegt.',
  'workbench.editors.spec.visual.lack.components.messageBindings': 'Was eine Nachricht für ihr Protokoll festlegt.',
  'workbench.editors.spec.preview.none.title': 'Keine Spezifikation für die Vorschau',
  'workbench.editors.spec.preview.none.hint':
    'Eine Spezifikation öffnen und den Cursor in einen Teil setzen: Er wird hier als Dokumentation gelesen.',
  'workbench.editors.spec.preview.unread.title': 'Dieser Text lässt sich nicht parsen',
  'workbench.editors.spec.preview.unread.hint': 'Es gibt keinen Teil zu lesen, bis er sich parsen lässt.',
  'workbench.editors.spec.preview.button': 'Vorschau',
  'workbench.editors.spec.preview.behind':
    'Dieser Text lässt sich nicht parsen. Die Karte zeigt den letzten Text, der sich parsen ließ.',
  'workbench.editors.spec.preview.external':
    'Ein Verweis auf eine andere Datei wird wie geschrieben genannt; er wird nicht gelesen.',
  'workbench.editors.spec.preview.required': 'Erforderlich',
  'workbench.editors.spec.preview.deprecated': 'Veraltet',
  'workbench.editors.spec.preview.properties': 'Eigenschaften',
  'workbench.editors.spec.preview.fact.termsOfService': 'Nutzungsbedingungen',
  'workbench.editors.spec.preview.fact.contact': 'Kontakt',
  'workbench.editors.spec.preview.fact.license': 'Lizenz',
  'workbench.editors.spec.preview.fact.externalDocs': 'Dokumentation',
  'workbench.editors.spec.preview.fact.id': 'ID',
  'workbench.editors.spec.preview.fact.operationId': 'Operations-ID',
  'workbench.editors.spec.preview.fact.defaultContentType': 'Inhaltstyp',
  'workbench.editors.spec.preview.fact.contentType': 'Inhaltstyp',
  'workbench.editors.spec.preview.fact.tags': 'Tags',
  'workbench.editors.spec.preview.fact.title': 'Titel',
  'workbench.editors.spec.preview.fact.summary': 'Zusammenfassung',
  'workbench.editors.spec.preview.fact.host': 'Host',
  'workbench.editors.spec.preview.fact.pathname': 'Pfad',
  'workbench.editors.spec.preview.fact.protocol': 'Protokoll',
  'workbench.editors.spec.preview.fact.protocolVersion': 'Protokollversion',
  'workbench.editors.spec.preview.fact.address': 'Adresse',
  'workbench.editors.spec.preview.fact.action': 'Aktion',
  'workbench.editors.spec.preview.fact.direction': 'Richtung',
  'workbench.editors.spec.preview.fact.channel': 'Channel',
  'workbench.editors.spec.preview.fact.messages': 'Messages',
  'workbench.editors.spec.preview.fact.name': 'Name',
  'workbench.editors.spec.preview.fact.description': 'Beschreibung',
  'workbench.editors.spec.preview.fact.location': 'Ort',
  'workbench.editors.spec.preview.fact.type': 'Typ',
  'workbench.editors.spec.preview.fact.scheme': 'Schema',
  'workbench.editors.spec.preview.fact.bearerFormat': 'Bearer-Format',
  'workbench.editors.spec.preview.fact.openIdConnectUrl': 'OpenID-Connect-URL',
  'workbench.editors.spec.preview.fact.url': 'URL',
  'workbench.editors.spec.preview.fact.correlationId': 'Korrelations-ID',
  'workbench.editors.spec.preview.fact.scopes': 'Scopes',
  'workbench.editors.spec.preview.fact.format': 'Format',
  'workbench.editors.spec.preview.fact.const': 'Konstante',
  'workbench.editors.spec.preview.fact.default': 'Standard',
  'workbench.editors.spec.preview.fact.enum': 'Erlaubte Werte',
  'workbench.editors.spec.preview.fact.minimum': 'Minimum',
  'workbench.editors.spec.preview.fact.maximum': 'Maximum',
  'workbench.editors.spec.preview.fact.minLength': 'Mindestlänge',
  'workbench.editors.spec.preview.fact.maxLength': 'Höchstlänge',
  'workbench.editors.spec.preview.fact.pattern': 'Muster',
  'workbench.editors.spec.preview.fact.examples': 'Beispiele',
  'workbench.editors.spec.preview.fact.deprecated': 'Veraltet',
  'workbench.editors.spec.preview.fact.items': 'Elemente',
  'workbench.editors.spec.preview.fact.basePath': 'Basispfad',
  'workbench.editors.spec.preview.fact.schemes': 'Schemata',
  'workbench.editors.spec.preview.fact.consumes': 'Inhaltstypen der Anfrage',
  'workbench.editors.spec.preview.fact.produces': 'Inhaltstypen der Antwort',
  'workbench.editors.spec.preview.place.path': 'im Pfad',
  'workbench.editors.spec.preview.place.query': 'in der Query',
  'workbench.editors.spec.preview.place.cookie': 'im Cookie',
  'workbench.editors.spec.preview.place.other': 'in {place}',
  'workbench.editors.spec.preview.key.statusCode': 'Statuscode',
  'workbench.editors.spec.preview.reading.json': 'JSON',
  'workbench.editors.spec.preview.reading.fields': 'Felder',
  'workbench.editors.spec.preview.heading.parameters': 'Parameter',
  'workbench.editors.spec.preview.heading.responses': 'Antworten',
  'workbench.editors.spec.preview.heading.schema': 'Schema',
  'workbench.editors.spec.preview.heading.variables': 'Variablen',
  'workbench.editors.spec.preview.heading.bindings': 'Bindings',
  'workbench.editors.spec.preview.heading.usedBy': 'Verwendet von',
  'workbench.editors.spec.preview.usedByNone': 'Nichts verweist darauf.',
  'workbench.editors.spec.preview.ways.or': 'oder',
  'workbench.editors.spec.preview.ways.and': 'und',
  'workbench.editors.spec.preview.ways.noSignIn': 'Keine Anmeldung',
  'workbench.editors.spec.preview.ways.none': 'Es wird keine Anmeldung verlangt.',
  'workbench.editors.spec.preview.ways.fromDocument': 'Aus dem Abschnitt Security des Dokuments',
  'workbench.editors.spec.preview.heading.payload': 'Payload',
  'workbench.editors.spec.preview.heading.example': 'Beispiel',
  'workbench.editors.spec.preview.heading.data': 'Daten',
  'workbench.editors.spec.preview.heading.asSent': 'Wie gesendet',
  'workbench.editors.spec.preview.heading.eachItem': 'Jedes Element',
  'workbench.editors.spec.preview.heading.queryString': 'Query-String',
  'workbench.editors.spec.preview.typedEach': 'je {type}',
  'workbench.editors.spec.preview.heading.reply': 'Antwort',
  'workbench.editors.spec.preview.note.everyServer': 'Auf jedem Server des Dokuments.',
  'workbench.editors.spec.preview.note.everyMessage':
    'Keine Nachricht ist aufgeführt, daher gilt jede Nachricht des Kanals.',
  'workbench.editors.spec.preview.note.madeFromSchema': 'Aus dem Schema erzeugt.',
  'workbench.editors.spec.preview.note.sharedParameters': 'Gilt für jede Operation desselben Pfads oder Webhooks.',
  'workbench.editors.spec.preview.note.definedByReference':
    'Durch eine Referenz definiert — auf der referenzierten Komponente zu bearbeiten.',
  'workbench.editors.spec.generate.button': 'Sammlung generieren',
  'workbench.editors.spec.generate.collectionsButton': 'Sammlungen',
  'workbench.editors.spec.generate.popoverTitle': 'Generierte Sammlungen',
  'workbench.editors.spec.generate.modalTitle': 'SAMMLUNG GENERIEREN',
  'workbench.editors.spec.generate.namePlaceholder': 'Name der Sammlung',
  'workbench.editors.spec.generate.nameRequired': 'Die Sammlung braucht einen Namen',
  'workbench.editors.spec.generate.dirtyHint':
    'Ungespeicherte Änderungen im Editor werden nicht einbezogen — die Generierung verwendet das zuletzt ' +
    'gespeicherte Dokument.',
  'workbench.editors.spec.generate.parseFailed': 'Diese Spezifikation lässt sich nicht parsen',
  'workbench.editors.spec.generate.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Anfrage', other: '{count} Anfragen' }),
  'workbench.editors.spec.generate.foldersCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Ordner', other: '{count} Ordner' }),
  'workbench.editors.spec.generate.variablesCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} Sammlungsvariable', other: '{count} Sammlungsvariablen' }),
  'workbench.editors.spec.generate.action': 'Generieren',
  'workbench.editors.spec.generate.success': '„{name}“ generiert — {summary}',
  'workbench.editors.spec.generate.failed': 'Sammlung konnte nicht erstellt werden.',
  'workbench.editors.spec.generate.linkFailed':
    'Die Sammlung wurde generiert, aber ihre Verknüpfung mit der Spezifikation konnte nicht gespeichert ' +
    'werden — sie erscheint nicht in dieser Liste.',
  'workbench.editors.spec.generate.field.name': 'Name',
  'workbench.editors.spec.generate.field.requestNames': 'Anfragenamen',
  'workbench.editors.spec.generate.field.requestNamesHelp':
    'Die Zusammenfassung; hat eine Operation keine, ihre ID, dann Methode und Pfad.',
  'workbench.editors.spec.generate.field.folders': 'Ordner',
  'workbench.editors.spec.generate.field.foldersHelp':
    'Ein Ordner pro Tag, ein Ordner für jeden Schritt des Pfads oder keine.',
  'workbench.editors.spec.generate.field.optionalParameters': 'Optionale Parameter',
  'workbench.editors.spec.generate.field.optionalParametersHelp': 'In jeder Anfrage ausgeschaltet oder eingeschaltet.',
  'workbench.editors.spec.generate.field.deprecatedOperations': 'Veraltete Operationen',
  'workbench.editors.spec.generate.field.deprecatedOperationsHelp': 'Einbezogen und markiert oder weggelassen.',
  'workbench.editors.spec.generate.field.authorizationHelp':
    'An der Sammlung und geerbt oder in jede Anfrage geschrieben.',
  'workbench.editors.spec.generate.option.summary': 'Zusammenfassung',
  'workbench.editors.spec.generate.option.path': 'Pfad',
  'workbench.editors.spec.generate.option.paths': 'Paths',
  'workbench.editors.spec.generate.option.none': 'Keine',
  'workbench.editors.spec.generate.option.off': 'Aus',
  'workbench.editors.spec.generate.option.on': 'An',
  'workbench.editors.spec.generate.option.included': 'Einbezogen',
  'workbench.editors.spec.generate.option.leftOut': 'Weggelassen',
  'workbench.editors.spec.generate.option.inherited': 'Geerbt',
  'workbench.editors.spec.generate.option.eachRequest': 'Jede Anfrage',
  'workbench.editors.spec.generate.more': 'Mehr',
  'workbench.editors.spec.generate.treeCaption': 'Das erhältst du',
  'workbench.editors.spec.generateProto.blurb':
    'Generiere eine Sammlung aus dieser Spezifikation. Service-Methoden werden zu gRPC-Anfragen mit ' +
    'vorausgefüllten Beispielnachrichten, gruppiert in einem Ordner pro Service. Die Sammlung bleibt mit ' +
    'dieser Spezifikation verknüpft.',
  'workbench.editors.spec.generateProto.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} gRPC-Anfrage', other: '{count} gRPC-Anfragen' }),
  'workbench.editors.spec.generateProto.empty':
    'Das Dokument deklariert keine Service-Methoden, aus denen generiert werden könnte.',
  'workbench.editors.spec.generateProto.partial': 'Mit Lücken generiert — {created} erstellt, {failed} fehlgeschlagen.',
  'workbench.editors.spec.generateWs.blurb':
    'Generiere eine Sammlung aus dieser Spezifikation. Operationen werden zu WebSocket-Anfragen an den ' +
    'ws/wss-Server des Dokuments oder zu MQTT-Anfragen an dessen mqtt-Server, mit einer aus dem Schema des ' +
    'Kanals vorausgefüllten Beispielnachricht. Die Sammlung bleibt mit dieser Spezifikation verknüpft.',
  'workbench.editors.spec.generateWs.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} WebSocket-Anfrage', other: '{count} WebSocket-Anfragen' }),
  'workbench.editors.spec.generateWs.mqttRequestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} MQTT-Anfrage', other: '{count} MQTT-Anfragen' }),
  'workbench.editors.spec.generateWs.empty':
    'Das Dokument deklariert keine Operationen, aus denen generiert werden könnte.',
  'workbench.editors.spec.generateWs.noServer':
    'Das Dokument deklariert keinen ws-, wss- oder mqtt-Server für die Verbindung.',
  'workbench.editors.spec.generateWs.partial': 'Mit Lücken generiert — {created} erstellt, {failed} fehlgeschlagen.',
  'workbench.editors.spec.generateWs.skippedUnknownChannel': ({ count, operations }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} Operation ausgelassen',
      other: '{count} Operationen ausgelassen',
    })} (${operations}) — das Dokument enthält keinen solchen Kanal.`,
  'workbench.editors.spec.generateGraphql.blurb':
    'Generiere eine Sammlung aus diesem Schema. Die Wurzelfelder von Query und Mutation werden zu GraphQL-Anfragen ' +
    'mit vorausgefülltem Dokument und Beispielvariablen, je Wurzeltyp in einem Ordner gruppiert, wenn beide ' +
    'vorhanden sind; Subscription-Felder bleiben außen vor. Die Sammlung bleibt mit dieser Spezifikation verknüpft.',
  'workbench.editors.spec.generateGraphql.requestsCount': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} GraphQL-Anfrage', other: '{count} GraphQL-Anfragen' }),
  'workbench.editors.spec.generateGraphql.empty':
    'Das Schema deklariert keine Query- oder Mutation-Felder, aus denen generiert werden könnte.',
  'workbench.editors.spec.generateGraphql.partial':
    'Mit Lücken generiert — {created} erstellt, {failed} fehlgeschlagen.',
  'workbench.editors.spec.generateGraphql.urlPlaceholder': 'https://api.openheaders.com/graphql',
  'workbench.editors.spec.generateGraphql.urlHint':
    'Jede generierte Anfrage zielt auf diesen Endpunkt; leer lassen, um die URL später einzutragen.',
  'workbench.editors.spec.generateGraphql.subscriptionsSkipped': ({ count, fields }, locale) =>
    `${plural(locale, Number(count), {
      one: '{count} Subscription-Feld ausgelassen',
      other: '{count} Subscription-Felder ausgelassen',
    })} (${fields}) — Subscriptions werden nicht unterstützt.`,
  'workbench.editors.spec.generateGraphql.problem': 'Schemaproblem: {message}',
  'workbench.editors.spec.update.button': 'Aktualisieren',
  'workbench.editors.spec.update.protoUnavailable':
    'Aktualisieren aus einer Protobuf-Spezifikation ist noch nicht verfügbar — generiere eine frische ' +
    'Sammlung, um Änderungen zu übernehmen.',
  'workbench.editors.spec.update.graphqlUnavailable':
    'Aktualisieren aus einem GraphQL-Schema ist noch nicht verfügbar — generiere eine frische Sammlung, um ' +
    'Änderungen zu übernehmen.',
  'workbench.editors.spec.update.inSyncBadge': 'Synchron mit dem gespeicherten Dokument',
  'workbench.editors.spec.update.driftedBadge': 'Die Spezifikation hat sich seit der letzten Aktualisierung geändert',
  'workbench.editors.spec.update.modalTitle': 'SAMMLUNG AKTUALISIEREN',
  'workbench.editors.spec.update.blurb':
    'Prüfe die Unterschiede zwischen dem gespeicherten Dokument und „{name}“ und wende die ausgewählten ' +
    'Aktualisierungen an. Nicht angehakte Zeilen bleiben unberührt.',
  'workbench.editors.spec.update.dirtyHint':
    'Ungespeicherte Änderungen im Editor werden nicht einbezogen — die Aktualisierung verwendet das zuletzt ' +
    'gespeicherte Dokument.',
  'workbench.editors.spec.update.parseFailed': 'Diese Spezifikation lässt sich nicht parsen',
  'workbench.editors.spec.update.inSync':
    'Keine Unterschiede auf Anfrageebene — Anwenden markiert die Sammlung als synchron mit dem gespeicherten ' +
    'Dokument.',
  'workbench.editors.spec.update.groupAdded': 'Hinzugefügt ({count})',
  'workbench.editors.spec.update.groupChanged': 'Geändert ({count})',
  'workbench.editors.spec.update.groupRemoved': 'Aus der Spezifikation entfernt ({count})',
  'workbench.editors.spec.update.removeHint': 'Nicht angehakte Anfragen bleiben in der Sammlung.',
  'workbench.editors.spec.update.groupCollection': 'Sammlung',
  'workbench.editors.spec.update.variablesRow': 'Sammlungsvariablen',
  'workbench.editors.spec.update.authRow': 'Autorisierung der Sammlung',
  'workbench.editors.spec.update.field.name': 'Name',
  'workbench.editors.spec.update.field.description': 'Beschreibung',
  'workbench.editors.spec.update.field.url': 'URL',
  'workbench.editors.spec.update.field.headers': 'Header',
  'workbench.editors.spec.update.field.params': 'Parameter',
  'workbench.editors.spec.update.field.pathParams': 'Pfadparameter',
  'workbench.editors.spec.update.field.auth': 'auth',
  'workbench.editors.spec.update.field.body': 'Body',
  'workbench.editors.spec.update.action': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} Aktualisierung anwenden',
      other: '{count} Aktualisierungen anwenden',
    }),
  'workbench.editors.spec.update.markInSync': 'Als synchron markieren',
  'workbench.editors.spec.update.hashNote':
    'Anwenden hinterlegt diese Dokumentversion an der Verknüpfung der Sammlung, sodass die Verknüpfung als ' +
    'synchron gilt, auch wenn Zeilen nicht angehakt waren.',
  'workbench.editors.spec.update.success': '„{name}“ aktualisiert — {count} angewendet',
  'workbench.editors.spec.update.partial':
    '{applied} angewendet, {failed} fehlgeschlagen — die Sammlung ist möglicherweise nur teilweise aktualisiert.',
  'workbench.editors.spec.update.failed': 'Sammlung konnte nicht aktualisiert werden.',
} as const satisfies Catalog;
