"use client";

import { useImperativeHandle, type ReactNode, type Ref } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ALIGNMENTS = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Centre", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
  { value: "justify", label: "Justify", icon: AlignJustify },
] as const;

/** Only formatting the PDF can print (backend utils/richTextPdf.ts) is switched on. */
const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
  }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];

/** Saved values are TipTap JSON; older ones are plain text, one paragraph per line. */
function parseValue(value: string): JSONContent {
  try {
    const parsed = JSON.parse(value);
    if (parsed?.type === "doc") return parsed;
  } catch {
    // Plain text
  }
  return {
    type: "doc",
    content: value.split(/\r?\n/).map((line) => ({
      type: "paragraph",
      ...(line && { content: [{ type: "text", text: line }] }),
    })),
  };
}

/** The words without formatting, for previews */
export function richTextToPlain(value: string): string {
  const read = (node: JSONContent): string =>
    node.text ?? (node.content ?? []).map(read).join(" ");
  return read(parseValue(value)).replace(/\s+/g, " ").trim();
}

export type RichTextEditorHandle = {
  /** Replace everything in the editor; the user can undo it */
  setValue: (value: string) => void;
};

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the text selected while the button is clicked
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded text-gray-700 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent [&_svg]:h-4 [&_svg]:w-4",
        active && "bg-gray-300 text-gray-950"
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px bg-gray-300" />;

function Toolbar({ editor, disabled }: { editor: Editor; disabled?: boolean }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      heading: [1, 2, 3].find((level) => editor.isActive("heading", { level })),
      align: ALIGNMENTS.find((a) => editor.isActive({ textAlign: a.value }))
        ?.value,
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
      canIndent: editor.can().sinkListItem("listItem"),
      canOutdent: editor.can().liftListItem("listItem"),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-0.5 border-b bg-gray-50 p-1.5"
    >
      <ToolbarButton
        label="Undo"
        disabled={disabled || !state.canUndo}
        onClick={() => chain().undo().run()}
      >
        <Undo2 />
      </ToolbarButton>
      <ToolbarButton
        label="Redo"
        disabled={disabled || !state.canRedo}
        onClick={() => chain().redo().run()}
      >
        <Redo2 />
      </ToolbarButton>
      <Divider />
      <select
        aria-label="Text style"
        className="h-8 rounded border bg-white px-2 text-sm"
        disabled={disabled}
        value={state.heading ?? 0}
        onChange={(e) => {
          const level = Number(e.target.value);
          if (level === 1 || level === 2 || level === 3) {
            chain().setHeading({ level }).run();
          } else {
            chain().setParagraph().run();
          }
        }}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <Divider />
      <ToolbarButton
        label="Bold"
        active={state.bold}
        disabled={disabled}
        onClick={() => chain().toggleBold().run()}
      >
        <Bold />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        active={state.italic}
        disabled={disabled}
        onClick={() => chain().toggleItalic().run()}
      >
        <Italic />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        active={state.underline}
        disabled={disabled}
        onClick={() => chain().toggleUnderline().run()}
      >
        <Underline />
      </ToolbarButton>
      <ToolbarButton
        label="Strikethrough"
        active={state.strike}
        disabled={disabled}
        onClick={() => chain().toggleStrike().run()}
      >
        <Strikethrough />
      </ToolbarButton>
      <Divider />
      {ALIGNMENTS.map(({ value, label, icon: Icon }) => (
        <ToolbarButton
          key={value}
          label={label}
          active={state.align === value}
          disabled={disabled}
          onClick={() => chain().setTextAlign(value).run()}
        >
          <Icon />
        </ToolbarButton>
      ))}
      <Divider />
      <ToolbarButton
        label="Bullet list"
        active={state.bulletList}
        disabled={disabled}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        active={state.orderedList}
        disabled={disabled}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered />
      </ToolbarButton>
      <ToolbarButton
        label="Decrease list level"
        disabled={disabled || !state.canOutdent}
        onClick={() => chain().liftListItem("listItem").run()}
      >
        <IndentDecrease />
      </ToolbarButton>
      <ToolbarButton
        label="Increase list level"
        disabled={disabled || !state.canIndent}
        onClick={() => chain().sinkListItem("listItem").run()}
      >
        <IndentIncrease />
      </ToolbarButton>
      <Divider />
      <ToolbarButton
        label="Clear formatting"
        disabled={disabled}
        onClick={() => chain().unsetAllMarks().clearNodes().run()}
      >
        <RemoveFormatting />
      </ToolbarButton>
    </div>
  );
}

interface RichTextEditorProps {
  ref?: Ref<RichTextEditorHandle>;
  /** Read once, when the editor mounts */
  initialValue: string;
  /** Called with TipTap JSON, or "" when empty */
  onChange: (value: string) => void;
  /** Accessible name */
  label: string;
  disabled?: boolean;
  /** Starting height, e.g. "h-56" */
  heightClass?: string;
}

export function RichTextEditor({
  ref,
  initialValue,
  onChange,
  label,
  disabled,
  heightClass = "h-96",
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions,
    content: parseValue(initialValue),
    immediatelyRender: false, // Next.js renders on the server first
    editable: !disabled,
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        role: "textbox",
        class:
          "min-h-full px-6 py-5 text-sm leading-relaxed outline-none [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_p]:my-1.5 [&_h1]:my-2 [&_h2]:my-2 [&_h3]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol_ol]:list-[lower-alpha] [&_ol_ol_ol]:list-[lower-roman]",
      },
    },
    onUpdate: ({ editor }) =>
      onChange(editor.isEmpty ? "" : JSON.stringify(editor.getJSON())),
  });

  useImperativeHandle(
    ref,
    () => ({
      setValue: (value) => {
        editor
          ?.chain()
          // Its own undo step, not merged with whatever was typed just before
          .command(({ tr }) => {
            closeHistory(tr);
            return true;
          })
          .setContent(parseValue(value), { emitUpdate: true })
          .focus("start")
          .run();
      },
    }),
    [editor]
  );

  return (
    <div className="overflow-hidden rounded-md border bg-white focus-within:ring-2 focus-within:ring-gray-400">
      {editor && <Toolbar editor={editor} disabled={disabled} />}
      {/* Drag the bottom edge to make it taller */}
      <EditorContent
        editor={editor}
        className={cn("min-h-40 resize-y overflow-y-auto", heightClass)}
      />
    </div>
  );
}
