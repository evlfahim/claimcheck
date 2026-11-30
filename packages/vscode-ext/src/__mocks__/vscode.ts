export enum DiagnosticSeverity { Error = 0, Warning = 1, Information = 2, Hint = 3 }
export class Range {
  constructor(public startLine: number, public startCol: number, public endLine: number, public endCol: number) {}
}
export class Position {
  constructor(public line: number, public character: number) {}
}
export class Diagnostic {
  source?: string; code?: string;
  constructor(public range: Range, public message: string, public severity: DiagnosticSeverity) {}
}
export class MarkdownString {
  value = '';
  isTrusted?: boolean;
  supportThemeIcons?: boolean;
  appendMarkdown(s: string): this { this.value += s; return this; }
}
export class Hover {
  constructor(public contents: any, public range?: Range) {}
}
export const workspace = {
  workspaceFolders: undefined as any,
  getWorkspaceFolder: () => undefined,
  onDidChangeTextDocument: () => ({ dispose() {} }),
  onDidSaveTextDocument: () => ({ dispose() {} }),
};
export const window = {
  activeTextEditor: undefined as any,
  onDidChangeActiveTextEditor: () => ({ dispose() {} }),
  registerWebviewViewProvider: () => ({ dispose() {} }),
};
export const languages = {
  createDiagnosticCollection: () => ({ set() {}, dispose() {} }),
  registerHoverProvider: () => ({ dispose() {} }),
};
export const commands = {
  registerCommand: () => ({ dispose() {} }),
};
