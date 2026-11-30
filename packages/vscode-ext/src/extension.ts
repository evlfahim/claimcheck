import * as vscode from 'vscode';
import {
  parseMarkdown,
  verifyClaims,
  loadBaseline,
  applyBaseline,
  type ClaimCheckResult,
} from '@claimcheck/core';

export interface ReportSummary {
  files: number;
  claims: number;
  verified: number;
  stale: number;
  unverifiable: number;
}

export function summarize(results: ClaimCheckResult[], files: number): ReportSummary {
  return {
    files,
    claims: results.length,
    verified: results.filter(r => r.status === 'verified').length,
    stale: results.filter(r => r.status === 'stale').length,
    unverifiable: results.filter(r => r.status === 'unverifiable').length,
  };
}

export function statusSeverity(status: ClaimCheckResult['status']): 'error' | 'information' | 'none' {
  if (status === 'stale') return 'error';
  if (status === 'unverifiable') return 'information';
  return 'none';
}

function workspaceRoot(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

function checkDocument(doc: vscode.TextDocument): ClaimCheckResult[] {
  const root = workspaceRoot() ?? vscode.workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath ?? doc.uri.fsPath;
  const rel = doc.uri.fsPath.startsWith(root) ? doc.uri.fsPath.slice(root.length + 1) : doc.uri.fsPath;
  const claims = parseMarkdown(doc.getText(), rel);
  const results = verifyClaims(claims, root);
  const baseline = loadBaseline(root);
  return applyBaseline(results, baseline);
}

function setDiagnostics(doc: vscode.TextDocument, results: ClaimCheckResult[], collection: vscode.DiagnosticCollection): void {
  const diagnostics: vscode.Diagnostic[] = [];
  for (const r of results) {
    const sev = statusSeverity(r.status);
    if (sev === 'none') continue;
    const line = Math.max(0, r.claim.line - 1);
    if (line >= doc.lineCount) continue;
    const lineText = doc.lineAt(line).text;
    const col = Math.min(Math.max(0, r.claim.column - 1), lineText.length);
    const range = new vscode.Range(line, col, line, Math.min(col + Math.max(1, r.claim.text.length), lineText.length));
    const severity = sev === 'error' ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Information;
    const d = new vscode.Diagnostic(range, `${r.status}: ${r.claim.text}${r.detail ? ` — ${r.detail}` : ''}`, severity);
    d.source = 'ClaimCheck';
    d.code = r.claim.kind;
    diagnostics.push(d);
  }
  collection.set(doc.uri, diagnostics);
}

class ClaimHoverProvider implements vscode.HoverProvider {
  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const root = workspaceRoot();
    if (!root) return undefined;
    const rel = document.uri.fsPath.startsWith(root) ? document.uri.fsPath.slice(root.length + 1) : document.uri.fsPath;
    const results = checkDocument(document);
    const line = position.line + 1;
    const col = position.character + 1;
    const match = results.find(r => r.claim.line === line && col >= r.claim.column && col <= r.claim.column + r.claim.text.length);
    if (!match) return undefined;
    const md = new vscode.MarkdownString();
    md.isTrusted = false;
    md.supportThemeIcons = true;
    const icon = match.status === 'verified' ? '$(check)' : match.status === 'stale' ? '$(error)' : '$(question)';
    md.appendMarkdown(`${icon} **${match.claim.kind}**: \`${match.claim.text}\`\n\n`);
    md.appendMarkdown(`Status: **${match.status}**`);
    if (match.detail) md.appendMarkdown(`\n\n${match.detail}`);
    md.appendMarkdown(`\n\n*${match.claim.file ?? rel}:${match.claim.line}:${match.claim.column}*`);
    return new vscode.Hover(md);
  }
}

class ReportProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'claimcheck.report';
  private view?: vscode.WebviewView;

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = { enableScripts: false };
    view.webview.html = this.html([], { files: 0, claims: 0, verified: 0, stale: 0, unverifiable: 0 });
  }

  update(results: ClaimCheckResult[], files: number): void {
    if (!this.view) return;
    this.view.webview.html = this.html(results, summarize(results, files));
  }

  private html(results: ClaimCheckResult[], summary: ReportSummary): string {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const rows = results.map(r => {
      const icon = r.status === 'verified' ? '✓' : r.status === 'stale' ? '✗' : '?';
      return `<tr><td>${icon}</td><td>${esc(r.claim.kind)}</td><td>${esc(r.claim.text)}</td><td>${esc(r.claim.file ?? '')}:${r.claim.line}</td><td>${esc(r.detail ?? '')}</td></tr>`;
    }).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 8px; font-size: 12px; }
      .cards { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
      .card { background: var(--vscode-editor-background); border: 1px solid var(--vscode-panel-border); border-radius: 6px; padding: 6px 8px; text-align: center; }
      .card b { display: block; font-size: 16px; }
      table { width: 100%; border-collapse: collapse; }
      td, th { border-bottom: 1px solid var(--vscode-panel-border); padding: 3px 4px; text-align: left; vertical-align: top; }
      th { color: var(--vscode-descriptionForeground); font-weight: 600; }
      .stale { color: var(--vscode-errorForeground); }
      .verified { color: var(--vscode-testing-iconPassed); }
    </style></head><body>
      <div class="cards">
        <div class="card"><b>${summary.claims}</b>claims</div>
        <div class="card"><b class="verified">${summary.verified}</b>verified</div>
        <div class="card"><b class="stale">${summary.stale}</b>stale</div>
        <div class="card"><b>${summary.unverifiable}</b>unverifiable</div>
      </div>
      <table><thead><tr><th></th><th>kind</th><th>claim</th><th>loc</th><th>detail</th></tr></thead><tbody>${rows}</tbody></table>
    </body></html>`;
  }
}

let collection: vscode.DiagnosticCollection | undefined;
let reportProvider: ReportProvider | undefined;

async function refreshReport(): Promise<void> {
  const root = workspaceRoot();
  if (!root || !reportProvider) return;
  const doc = vscode.window.activeTextEditor?.document;
  const files = doc ? [doc] : [];
  const all: ClaimCheckResult[] = [];
  for (const d of files) all.push(...checkDocument(d));
  reportProvider.update(all, files.length);
}

function checkActiveEditor(): void {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'markdown') return;
  const doc = editor.document;
  const results = checkDocument(doc);
  if (collection) setDiagnostics(doc, results, collection);
  void refreshReport();
}

export function activate(context: vscode.ExtensionContext): void {
  collection = vscode.languages.createDiagnosticCollection('claimcheck');
  context.subscriptions.push(collection);

  reportProvider = new ReportProvider();
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(ReportProvider.viewType, reportProvider)
  );

  context.subscriptions.push(
    vscode.languages.registerHoverProvider({ language: 'markdown' }, new ClaimHoverProvider()),
    vscode.commands.registerCommand('claimcheck.check', checkActiveEditor),
    vscode.commands.registerCommand('claimcheck.refreshReport', () => void refreshReport()),
    vscode.window.onDidChangeActiveTextEditor(checkActiveEditor),
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (doc.languageId === 'markdown') {
        const results = checkDocument(doc);
        if (collection) setDiagnostics(doc, results, collection);
        void refreshReport();
      }
    }),
    vscode.workspace.onDidChangeTextDocument(e => {
      if (e.document.languageId === 'markdown') {
        const results = checkDocument(e.document);
        if (collection) setDiagnostics(e.document, results, collection);
      }
    })
  );

  checkActiveEditor();
}

export function deactivate(): void {
  collection?.dispose();
  collection = undefined;
}
