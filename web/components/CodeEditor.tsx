'use client';

import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { EditorView } from '@codemirror/view';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { tokyoNight } from '@uiw/codemirror-theme-tokyo-night';

const LANGS: Record<string, () => any> = {
  python: () => python(),
  cpp: () => cpp(),
  c: () => cpp(),
  java: () => java(),
  javascript: () => javascript(),
};

export interface CodeEditorProps {
  value: string;
  onChange?: (v: string) => void;
  language?: string;
  readOnly?: boolean;
  height?: string;
  /** Called with the pasted text length when the student pastes into the editor. */
  onPaste?: (length: number) => void;
}

export default function CodeEditor({ value, onChange, language = 'python', readOnly, height = '100%', onPaste }: CodeEditorProps) {
  const extensions = useMemo(
    () => [
      (LANGS[language] ?? LANGS.python)(),
      EditorView.domEventHandlers({
        paste(e) {
          onPaste?.(e.clipboardData?.getData('text')?.length ?? 0);
          return false;
        },
      }),
      EditorView.theme({
        '&': { fontSize: '13.5px' },
        '.cm-content': { fontFamily: 'var(--font-mono), ui-monospace, monospace' },
        '.cm-gutters': { fontFamily: 'var(--font-mono), ui-monospace, monospace' },
      }),
    ],
    [language, onPaste],
  );
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      height={height}
      theme={tokyoNight}
      readOnly={readOnly}
      editable={!readOnly}
      extensions={extensions}
      basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: !readOnly, autocompletion: false, bracketMatching: true, closeBrackets: true, indentOnInput: true, tabSize: 4 }}
      style={{ height }}
    />
  );
}
