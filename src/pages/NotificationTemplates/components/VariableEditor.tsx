import { forwardRef, useEffect, useImperativeHandle, useRef, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { VARIABLE_LABELS } from './constants'

const TOKEN = /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g
const ZERO_WIDTH = '\u200b'

export const VARIABLE_DRAG_TYPE = 'application/x-template-variable'

export const VARIABLE_CHIP_STYLE = 'display:inline-block;margin:0 2px;padding:0 8px;border-radius:6px;border:1px solid #d9b8df;background:#f6ecf8;color:#6f2278;font-size:13px;line-height:22px;user-select:none;cursor:grab;white-space:nowrap'

/** Biến đang được kéo (dataTransfer không đọc được giá trị trong lúc dragover). */
export const dragState = { name: '', source: null as HTMLElement | null }

function endDrag() {
  if (dragState.source) dragState.source.style.opacity = ''
  dragState.source = null
  dragState.name = ''
}

function createGhost(name: string) {
  const ghost = createChip(name)
  ghost.draggable = false
  delete ghost.dataset.var
  ghost.dataset.ghost = 'true'
  ghost.style.opacity = '0.6'
  ghost.style.borderStyle = 'dashed'
  return ghost
}

export interface VariableEditorHandle {
  insertVariable: (name: string) => void
}

interface VariableEditorProps {
  id?: string
  value?: string
  onChange?: (value: string) => void
  onFocus?: () => void
  multiline?: boolean
}

function createChip(name: string) {
  const chip = document.createElement('span')
  chip.contentEditable = 'false'
  chip.draggable = true
  chip.dataset.var = name
  chip.textContent = VARIABLE_LABELS[name] ?? name
  chip.style.cssText = VARIABLE_CHIP_STYLE
  return chip
}

function build(root: HTMLElement, value: string) {
  root.textContent = ''
  const pushText = (text: string) =>
    text.split('\n').forEach((part, index) => {
      if (index) root.appendChild(document.createElement('br'))
      if (part) root.appendChild(document.createTextNode(part))
    })
  let last = 0
  for (const match of value.matchAll(TOKEN)) {
    pushText(value.slice(last, match.index))
    root.appendChild(createChip(match[1]))
    last = (match.index ?? 0) + match[0].length
  }
  pushText(value.slice(last))
}

function serialize(node: Node): string {
  let out = ''
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.textContent ?? ''
    } else if (child instanceof HTMLElement) {
      if (child.dataset.ghost) return
      if (child.dataset.var) out += `{{${child.dataset.var}}}`
      else if (child.tagName === 'BR') out += '\n'
      else out += `${out && !out.endsWith('\n') ? '\n' : ''}${serialize(child)}`
    }
  })
  return out.replace(/\u00a0/g, ' ').replace(new RegExp(ZERO_WIDTH, 'g'), '')
}

const VariableEditor = forwardRef<VariableEditorHandle, VariableEditorProps>(function VariableEditor(
  { id, value, onChange, onFocus, multiline },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null)
  const lastValue = useRef<string | null>(null)
  const savedRange = useRef<Range | null>(null)
  const ghostRef = useRef<HTMLElement | null>(null)

  const removeGhost = () => {
    const root = rootRef.current
    if (!ghostRef.current) return
    ghostRef.current.remove()
    ghostRef.current = null
    if (root) {
      root.normalize()
      root.style.caretColor = ''
    }
  }

  useEffect(() => {
    const onDragEnd = () => {
      removeGhost()
      endDrag()
    }
    document.addEventListener('dragend', onDragEnd)
    return () => document.removeEventListener('dragend', onDragEnd)
  }, [])

  const onDragStart = (event: DragEvent<HTMLDivElement>) => {
    const chip = (event.target as HTMLElement).closest?.('[data-var]') as HTMLElement | null
    if (!chip || !rootRef.current?.contains(chip)) return
    dragState.name = chip.dataset.var ?? ''
    dragState.source = chip
    event.dataTransfer.setData(VARIABLE_DRAG_TYPE, dragState.name)
    event.dataTransfer.effectAllowed = 'copyMove'
    setTimeout(() => { chip.style.opacity = '0.4' }, 0)
  }

  useEffect(() => {
    const next = value ?? ''
    if (!rootRef.current || next === lastValue.current) return
    build(rootRef.current, next)
    lastValue.current = next
  }, [value])

  const emit = () => {
    if (!rootRef.current) return
    const next = serialize(rootRef.current)
    lastValue.current = next
    onChange?.(next)
  }

  const insertChip = (range: Range, name: string) => {
    const root = rootRef.current
    if (!root) return
    const chipEl = (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)?.closest('[data-var]')
    if (chipEl && root.contains(chipEl)) {
      range.setStartAfter(chipEl)
      range.collapse(true)
    }
    range.deleteContents()
    const chip = createChip(name)
    const tail = document.createTextNode(ZERO_WIDTH)
    range.insertNode(tail)
    range.insertNode(chip)
    const after = document.createRange()
    after.setStart(tail, tail.length)
    after.collapse(true)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(after)
    savedRange.current = after.cloneRange()
    emit()
  }

  const rangeInRoot = () => {
    const root = rootRef.current
    if (!root) return null
    const selection = window.getSelection()
    if (selection?.rangeCount && root.contains(selection.anchorNode)) return selection.getRangeAt(0)
    if (savedRange.current && root.contains(savedRange.current.startContainer)) return savedRange.current
    const end = document.createRange()
    end.selectNodeContents(root)
    end.collapse(false)
    return end
  }

  useImperativeHandle(ref, () => ({
    insertVariable: (name) => {
      const range = rangeInRoot()
      rootRef.current?.focus()
      if (range) insertChip(range, name)
    },
  }))

  const rememberSelection = () => {
    const selection = window.getSelection()
    if (selection?.rangeCount && rootRef.current?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange()
    }
  }

  const rangeFromPoint = (x: number, y: number) => {
    const root = rootRef.current
    if (!root) return null
    let range: Range | null = null
    if (document.caretRangeFromPoint) {
      range = document.caretRangeFromPoint(x, y)
    } else {
      const position = (document as Document & {
        caretPositionFromPoint?: (px: number, py: number) => { offsetNode: Node; offset: number } | null
      }).caretPositionFromPoint?.(x, y)
      if (position) {
        range = document.createRange()
        range.setStart(position.offsetNode, position.offset)
      }
    }
    if (!range || !root.contains(range.startContainer)) {
      range = document.createRange()
      range.selectNodeContents(root)
      range.collapse(false)
    }
    const node = range.startContainer
    const chipEl = (node instanceof Element ? node : node.parentElement)?.closest('[data-var]')
    if (chipEl && root.contains(chipEl)) {
      range.setStartAfter(chipEl)
      range.collapse(true)
    }
    return range
  }

  /** Chèn "chip mờ" tại vị trí đang kéo — chữ xung quanh dãn ra nhường chỗ. */
  const showGhost = (x: number, y: number) => {
    const root = rootRef.current
    if (!root || !dragState.name) return
    const range = rangeFromPoint(x, y)
    if (!range) return
    const ghost = ghostRef.current
    if (ghost && (range.startContainer === ghost || ghost.contains(range.startContainer))) return
    if (ghost && ghost.parentNode === range.startContainer) {
      const index = Array.prototype.indexOf.call(root.childNodes, ghost)
      if (range.startOffset === index || range.startOffset === index + 1) return
    }
    ghost?.remove()
    const next = ghost ?? createGhost(dragState.name)
    range.insertNode(next)
    ghostRef.current = next
    root.style.caretColor = 'transparent'
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const name = event.dataTransfer.getData(VARIABLE_DRAG_TYPE)
    const root = rootRef.current
    if (!name || !root) return
    event.preventDefault()
    let range: Range | null
    if (ghostRef.current) {
      range = document.createRange()
      range.setStartBefore(ghostRef.current)
      range.collapse(true)
      removeGhost()
    } else {
      range = rangeFromPoint(event.clientX, event.clientY)
    }
    const source = dragState.source
    const sourceRoot = source?.closest('[role="textbox"]')
    source?.remove()
    endDrag()
    if (sourceRoot && sourceRoot !== root) sourceRoot.dispatchEvent(new Event('input', { bubbles: true }))
    root.focus()
    if (range) insertChip(range, name)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (multiline) document.execCommand('insertLineBreak')
  }

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    const text = event.clipboardData.getData('text/plain')
    document.execCommand('insertText', false, multiline ? text : text.replace(/\s*\n\s*/g, ' '))
  }

  return (
    <>
      <div
        id={id}
        ref={rootRef}
        role="textbox"
        aria-multiline={multiline}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onFocus={onFocus}
        onBlur={rememberSelection}
        onKeyUp={rememberSelection}
        onMouseUp={rememberSelection}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onDragStart={onDragStart}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes(VARIABLE_DRAG_TYPE)) return
          event.preventDefault()
          showGhost(event.clientX, event.clientY)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) removeGhost()
        }}
        onDrop={onDrop}
        className="rounded-md border border-solid border-[#d9d9d9] bg-white px-[11px] py-1 outline-none transition-colors hover:border-[#9c4aa5] focus:border-[#6f2278] focus:shadow-[0_0_0_2px_rgba(111,34,120,0.12)]"
        style={{ minHeight: multiline ? 120 : 32, lineHeight: '26px', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
      />
    </>
  )
})

export default VariableEditor
