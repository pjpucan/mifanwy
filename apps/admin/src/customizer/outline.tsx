import type { Block, BlockType, Section, SectionType } from "@openstall/commerce/sections"
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core"
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { type ReactNode, useState } from "react"
import { newBlock, newSection } from "./document.ts"

/** A list whose rows can be dragged by their handle, or moved with the keyboard. */
export function SortableList<T extends { id: string }>({ items, move, children }: { items: T[]; move: (from: number, to: number) => void; children: (item: T) => ReactNode }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const at = (id: unknown) => items.findIndex((x) => x.id === id)
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => over && active.id !== over.id && move(at(active.id), at(over.id))}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}><ul>{items.map(children)}</ul></SortableContext>
    </DndContext>
  )
}

/** The first words a seller typed in this section or block, to tell similar rows apart. */
function firstWords(part: Block | Section, type: BlockType | SectionType | undefined): string {
  const field = Object.entries(type?.fields ?? {}).find(([key, f]) => (f.type === "text" || f.type === "long_text") && part.settings[key])
  if (field) return String(part.settings[field[0]])
  if (!("blocks" in part)) return ""
  const inside = type && "blocks" in type ? type.blocks : undefined
  return part.blocks.map((b) => firstWords(b, inside?.find((t) => t.type === b.type))).find(Boolean) ?? ""
}

function Row({ part, type, active, select, children }: { part: Block | Section; type: BlockType | SectionType | undefined; active: boolean; select: () => void; children?: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: part.id })
  const note = firstWords(part, type)
  const label = type?.label ?? `${part.type} (removed)`
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={isDragging ? "relative z-10 rounded-md bg-white shadow-lg" : ""}>
      <div className={`flex items-center rounded-md ${active ? "bg-brand text-white" : "hover:bg-wash"}`}>
        <button {...attributes} {...listeners} aria-label={`Move ${label}`} title="Drag to move" className="cursor-grab touch-none self-stretch px-2 opacity-60 hover:opacity-100">
          <svg aria-hidden width="10" height="16" fill="currentColor">{[2, 8, 14].map((y) => [2, 8].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" />))}</svg>
        </button>
        <button aria-current={active} className="min-w-0 grow cursor-pointer py-2 pr-2 text-left" onClick={select}>
          <span className="block font-medium">{label}</span>
          {note && <span className={`block truncate text-sm ${active ? "text-white/80" : "text-soft"}`}>{note}</span>}
        </button>
      </div>
      {children}
    </li>
  )
}

function AddMenu<T extends { type: string; label: string }>({ label, types, add }: { label: string; types: T[]; add: (type: T) => void }) {
  const [open, setOpen] = useState(false)
  if (types.length === 0) return null
  const style = "cursor-pointer rounded-md px-3 py-2 text-left font-medium text-brand hover:bg-wash"
  if (types.length === 1) return <button className={style} onClick={() => add(types[0]!)}>Add {types[0]!.label.toLowerCase()}</button>
  return (
    <div>
      <button className={style} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : label}</button>
      {open && (
        <div className="mb-2 grid grid-cols-2 gap-1.5 px-1">
          {types.map((t) => <button key={t.type} className="btn-quiet px-2 py-1.5" onClick={() => { add(t); setOpen(false) }}>{t.label}</button>)}
        </div>
      )}
    </div>
  )
}

/** The blocks of one section, with a way to add the kinds that still fit. */
export function BlockList({ section, type, selected, select, move, add }: {
  section: Section; type: SectionType; selected: string | null
  select: (block: Block) => void; move: (from: number, to: number) => void; add: (block: Block) => void
}) {
  const count = (t: BlockType) => section.blocks.filter((b) => b.type === t.type).length
  const fitting = section.blocks.length >= (type.max_blocks ?? 50) ? [] : (type.blocks ?? []).filter((t) => !t.max || count(t) < t.max)
  return (
    <div className="ml-4 border-l border-line pl-1.5">
      <SortableList items={section.blocks} move={move}>{(block) => (
        <Row key={block.id} part={block} active={selected === block.id} select={() => select(block)}
          type={type.blocks?.find((t) => t.type === block.type)} />
      )}</SortableList>
      <AddMenu label="Add block" types={fitting} add={(t) => add(newBlock(t))} />
    </div>
  )
}

export function SectionList({ sections, types, selected, select, move, add, blocksOf }: {
  sections: Section[]; types: SectionType[]; selected: string | null
  select: (section: Section) => void; move: (from: number, to: number) => void; add: (section: Section) => void
  /** Drawn under the section that is open. */
  blocksOf: (section: Section) => ReactNode
}) {
  const [open, block] = selected?.split("/") ?? []
  return (
    <>
      <SortableList items={sections} move={move}>{(section) => (
        <Row key={section.id} part={section} active={open === section.id && !block} select={() => select(section)}
          type={types.find((t) => t.type === section.type)}>
          {open === section.id && blocksOf(section)}
        </Row>
      )}</SortableList>
      <AddMenu label="Add section" types={types} add={(t) => add(newSection(t))} />
    </>
  )
}
