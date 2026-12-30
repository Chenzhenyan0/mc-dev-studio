import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { json } from '@codemirror/lang-json'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const codeTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: '#d9e7df',
    fontSize: '12.5px',
    height: '100%'
  },
  '.cm-scroller': {
    fontFamily: '"Cascadia Code", "Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace',
    lineHeight: '1.68',
    overflow: 'auto'
  },
  '.cm-content': {
    padding: '12px 0 16px',
    caretColor: 'transparent'
  },
  '.cm-line': {
    padding: '0 16px 0 8px'
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#8292b1',
    paddingLeft: '6px',
    userSelect: 'none'
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 8px 0 4px',
    minWidth: '22px'
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: '#2e5548'
  },
  '.cm-cursor': { display: 'none' }
}, { dark: true })

const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: '#b9adff' },
  { tag: tags.string, color: '#8ae2cf' },
  { tag: tags.number, color: '#ffbf87' },
  { tag: [tags.bool, tags.null], color: '#96caff' },
  { tag: [tags.punctuation, tags.separator], color: '#9baecf' },
  { tag: tags.invalid, color: '#ff8f88' }
])

export default function JsonCode({ value, ariaLabel = 'JSON 代码预览' }: { value: string; ariaLabel?: string }) {
  const host = useRef<HTMLDivElement | null>(null)
  const view = useRef<EditorView | null>(null)

  useEffect(() => {
    if (!host.current) return
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        json(),
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.lineWrapping,
        codeTheme,
        syntaxHighlighting(highlight),
        EditorView.contentAttributes.of({ 'aria-label': ariaLabel, 'aria-readonly': 'true' })
      ]
    })
    const instance = new EditorView({ state, parent: host.current })
    view.current = instance
    return () => {
      view.current = null
      instance.destroy()
    }
    // Only changing the preview file resets the editor; edits update it in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ariaLabel])

  useEffect(() => {
    const instance = view.current
    if (!instance) return
    if (instance.state.doc.toString() !== value) {
      instance.dispatch({ changes: { from: 0, to: instance.state.doc.length, insert: value } })
    }
  }, [value])

  return <div className="json-code" ref={host} />
}
