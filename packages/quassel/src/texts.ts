export interface ChatTexts {
  working: string;
  toolRunning: string;
  toolStillRunning: string;
  toolElapsedSeconds: string;
  currentTool: string;
  thinkingChip: string;
  toolChip: string;
  stepGroupOne: string;
  stepGroupMany: string;
  stepError?: string;
  stepGroupErrorOne?: string;
  stepGroupErrorMany?: string;
  stepGroupCollapse: string;
  thinkingTitle: string;
  toolTitle: string;
  argumentsLabel: string;
  resultLabel: string;
  close: string;
  jumpToEnd: string;
  send: string;
  sendIntoRun: string;
  stop: string;
  microphone?: string;
  microphoneHint?: string;
  microphonePreparing?: string;
  microphoneRecording?: string;
  microphoneTranscribing?: string;
  placeholder: string;
  steeringPlaceholder: string;
  suggestionHint?: string;
  steered: string;
  detailModeTitle: string;
  detailModeOff: string;
  detailModeCurrent: string;
  detailModeIcons: string;
  detailModeChips: string;
  detailModeGrouped: string;
  detailModeCompact: string;
  detailModeFull: string;
  showAllMessages?: string;
  showLatestExchange?: string;
  showTimestamps: string;
  hideTimestamps: string;
  copyMessage: string;
  copyFormatted?: string;
  editMessage: string;
  retryMessage: string;
  copyCode: string;
  copied: string;
  systemWarning?: string;
  systemError?: string;
  actionApproved?: string;
  pendingAction: string;
  dismissAction: string;
  actionDismissed: string;
  actionFailed: string;
  actionEntry?: string;
  bar?: string;
  barExpand?: string;
  barCollapse?: string;
  barMore?: string;
  barMoreLabel?: string;
  clipboardUnavailable: string;
  transcript: string;
  attachments: string;
  attachFiles: string;
  attachFilesHint: string;
  removeAttachment: string;
  enlargeImage?: string;
  downloadAttachment?: string;
  attachmentPreparing: string;
  attachmentsPreparing: string;
  attachmentReadFailed: string;
  attachmentsWhileBusy: string;
  tooManyAttachments: string;
  attachmentsTooLarge: string;
  attachmentUnsupported: string;
  attachmentUnsupportedByModel: string;
  attachmentKindImage: string;
  attachmentKindVideo: string;
  attachmentKindPdf: string;
  notSent: string;
  notSentAttachments: string;
  insertUnsent: string;
  unread?: string;
  threadReplyOne?: string;
  threadReplyMany?: string;
  threadLastReply?: string;
  openThread?: string;
  addReaction?: string;
  reaction?: string;
  edited?: string;
}


export const fillText = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => name in values ? String(values[name]) : match);

export const englishTexts: Required<ChatTexts> = {
  working: "Working ...",
  toolRunning: "running ...",
  toolStillRunning: "Tool running ...",
  toolElapsedSeconds: "{seconds} s",
  currentTool: "Tool running",
  thinkingChip: "Thinking",
  toolChip: "Tool",
  stepGroupOne: "1 step",
  stepGroupMany: "{count} steps",
  stepError: "Error",
  stepGroupErrorOne: "1 error",
  stepGroupErrorMany: "{count} errors",
  stepGroupCollapse: "Collapse",
  thinkingTitle: "Thinking trace",
  toolTitle: "Tool call",
  argumentsLabel: "Arguments",
  resultLabel: "Result",
  close: "Close",
  jumpToEnd: "Jump to end",
  send: "Send",
  sendIntoRun: "Feed into the running turn",
  stop: "Stop work",
  microphone: "Speak",
  microphoneHint: "Hold to speak or click to start recording",
  microphonePreparing: "Connecting microphone ...",
  microphoneRecording: "Finish recording",
  microphoneTranscribing: "Transcribing ...",
  placeholder: "Write a message ...",
  steeringPlaceholder: "Interject ...",
  suggestionHint: "Suggestion: {suggestion} Use the Up and Down arrow keys to browse suggestions and Tab to insert.",
  steered: "Fed into the running turn",
  detailModeTitle: "Step detail level",
  detailModeOff: "answers only",
  detailModeCurrent: "current",
  detailModeIcons: "icons",
  detailModeChips: "compact",
  detailModeGrouped: "grouped",
  detailModeCompact: "single line",
  detailModeFull: "everything",
  showAllMessages: "Show intermediate replies",
  showLatestExchange: "Show latest reply between inputs",
  showTimestamps: "Show timestamps",
  hideTimestamps: "Hide timestamps",
  copyMessage: "Copy as Markdown",
  copyFormatted: "Copy with formatting",
  editMessage: "Edit message",
  retryMessage: "Request answer again",
  copyCode: "Copy code",
  copied: "Copied",
  systemWarning: "Warning",
  systemError: "Error",
  actionApproved: "approved",
  pendingAction: "waiting for input",
  dismissAction: "Dismiss",
  actionDismissed: "dismissed",
  actionFailed: "Action failed",
  actionEntry: "Action",
  bar: "Input bar",
  barExpand: "Expand",
  barCollapse: "Collapse",
  barMore: "+ {count}",
  barMoreLabel: "{count} more entries",
  clipboardUnavailable: "The clipboard is not available",
  transcript: "Chat history",
  attachments: "Attachments",
  attachFiles: "Attach files",
  attachFilesHint: "Attach files (up to {count} files, {size} in total)",
  removeAttachment: "Remove {name}",
  enlargeImage: "Enlarge {name}",
  downloadAttachment: "Download",
  attachmentPreparing: "Preparing ...",
  attachmentsPreparing: "Preparing attachments ...",
  attachmentReadFailed: "The file could not be read. Remove it and add it again.",
  attachmentsWhileBusy: "Wait until the input is ready again, then add the files again.",
  tooManyAttachments: "At most {count} attachments per message. Remove an attachment first.",
  attachmentsTooLarge: "Attachments may be at most {size} in total. Choose smaller files.",
  attachmentUnsupported: "This chat does not support {name} as {kind}. Remove the attachment.",
  attachmentUnsupportedByModel: "The model {model} does not support {name} as {kind}. Choose a suitable model or remove the attachment.",
  attachmentKindImage: "image",
  attachmentKindVideo: "video",
  attachmentKindPdf: "PDF",
  notSent: "Not sent:",
  notSentAttachments: "({count} attachments)",
  insertUnsent: "Insert unsent input",
  unread: "New",
  threadReplyOne: "1 reply",
  threadReplyMany: "{count} replies",
  threadLastReply: "last {time}",
  openThread: "Open thread: {count}",
  addReaction: "Add reaction",
  reaction: "{reaction}: {count}",
  edited: "edited",
};

export const germanTexts: Required<ChatTexts> = {
  working: "Arbeitet ...",
  toolRunning: "läuft ...",
  toolStillRunning: "Werkzeug läuft ...",
  toolElapsedSeconds: "{seconds} s",
  currentTool: "Werkzeug läuft",
  thinkingChip: "Denken",
  toolChip: "Werkzeug",
  stepGroupOne: "1 Schritt",
  stepGroupMany: "{count} Schritte",
  stepError: "Fehler",
  stepGroupErrorOne: "1 Fehler",
  stepGroupErrorMany: "{count} Fehler",
  stepGroupCollapse: "Einklappen",
  thinkingTitle: "Gedankengang",
  toolTitle: "Werkzeugaufruf",
  argumentsLabel: "Argumente",
  resultLabel: "Ergebnis",
  close: "Schließen",
  jumpToEnd: "Zum Ende springen",
  send: "Senden",
  sendIntoRun: "In die laufende Antwort einreihen",
  stop: "Bearbeitung stoppen",
  microphone: "Sprechen",
  microphoneHint: "Zum Sprechen halten oder zum Aufnehmen antippen",
  microphonePreparing: "Mikrofon wird verbunden ...",
  microphoneRecording: "Aufnahme beenden",
  microphoneTranscribing: "Wird transkribiert ...",
  placeholder: "Nachricht schreiben ...",
  steeringPlaceholder: "Nachsteuern ...",
  suggestionHint: "Vorschlag: {suggestion} Mit den Pfeiltasten nach oben und unten blättern und mit Tab einfügen.",
  steered: "In die laufende Antwort eingereiht",
  detailModeTitle: "Detailgrad der Schritte",
  detailModeOff: "nur Antworten",
  detailModeCurrent: "aktueller Schritt",
  detailModeIcons: "Symbole",
  detailModeChips: "kompakt",
  detailModeGrouped: "gruppiert",
  detailModeCompact: "einzeilig",
  detailModeFull: "alles",
  showAllMessages: "Zwischenantworten anzeigen",
  showLatestExchange: "Letzte Antwort zwischen den Eingaben anzeigen",
  showTimestamps: "Zeitstempel anzeigen",
  hideTimestamps: "Zeitstempel ausblenden",
  copyMessage: "Als Markdown kopieren",
  copyFormatted: "Mit Formatierung kopieren",
  editMessage: "Nachricht bearbeiten",
  retryMessage: "Antwort erneut anfordern",
  copyCode: "Code kopieren",
  copied: "Kopiert",
  systemWarning: "Warnung",
  systemError: "Fehler",
  actionApproved: "genehmigt",
  pendingAction: "wartet auf Eingabe",
  dismissAction: "Verwerfen",
  actionDismissed: "verworfen",
  actionFailed: "Aktion fehlgeschlagen",
  actionEntry: "Aktion",
  bar: "Eingabeleiste",
  barExpand: "Aufklappen",
  barCollapse: "Einklappen",
  barMore: "+ {count}",
  barMoreLabel: "{count} weitere Einträge",
  clipboardUnavailable: "Die Zwischenablage ist nicht verfügbar",
  transcript: "Chatverlauf",
  attachments: "Anhänge",
  attachFiles: "Dateien anhängen",
  attachFilesHint: "Dateien anhängen (bis zu {count} Dateien, insgesamt {size})",
  removeAttachment: "{name} entfernen",
  enlargeImage: "{name} vergrößern",
  downloadAttachment: "Herunterladen",
  attachmentPreparing: "Wird vorbereitet ...",
  attachmentsPreparing: "Anhänge werden vorbereitet ...",
  attachmentReadFailed: "Die Datei konnte nicht gelesen werden. Den Anhang entfernen und erneut hinzufügen.",
  attachmentsWhileBusy: "Warten, bis die Eingabe wieder bereit ist, dann die Dateien erneut hinzufügen.",
  tooManyAttachments: "Höchstens {count} Anhänge pro Nachricht. Zuerst einen Anhang entfernen.",
  attachmentsTooLarge: "Anhänge dürfen zusammen höchstens {size} groß sein. Kleinere Dateien auswählen.",
  attachmentUnsupported: "Dieser Chat unterstützt {name} nicht als {kind}. Den Anhang entfernen.",
  attachmentUnsupportedByModel: "Das Modell {model} unterstützt {name} nicht als {kind}. Ein passendes Modell auswählen oder den Anhang entfernen.",
  attachmentKindImage: "Bild",
  attachmentKindVideo: "Video",
  attachmentKindPdf: "PDF",
  notSent: "Nicht gesendet:",
  notSentAttachments: "({count} Anhänge)",
  insertUnsent: "Nicht gesendete Eingabe einfügen",
  unread: "Neu",
  threadReplyOne: "1 Antwort",
  threadReplyMany: "{count} Antworten",
  threadLastReply: "zuletzt {time}",
  openThread: "Thema öffnen: {count}",
  addReaction: "Reaktion hinzufügen",
  reaction: "{reaction}: {count}",
  edited: "bearbeitet",
};

export const defaultTexts = englishTexts;
