export enum DiagnosticSeverity { Error = 0, Warning = 1, Information = 2, Hint = 3 }
export class Range {
  constructor(public startLine: number, public startCol: number, public endLine: number, public endCol: number) {}
}
export class Diagnostic {
  source?: string; code?: string;
  constructor(public range: Range, public message: string, public severity: DiagnosticSeverity) {}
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
};
export const commands = {
  registerCommand: () => ({ dispose() {} }),
};
